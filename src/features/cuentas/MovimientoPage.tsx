import { zodResolver } from '@hookform/resolvers/zod'
import { Save } from 'lucide-react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { FieldError } from '@/components/FieldError'
import { PageHeader } from '@/components/PageHeader'
import { Segmented } from '@/components/Segmented'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { usePerfil } from '@/features/auth/hooks'
import {
  cuentaPorDefecto,
  useCuentas,
  useDuenos,
  useRegistrarMovimiento,
  useTransferir,
} from '@/features/cuentas/queries'
import { SelectorCuenta } from '@/features/cuentas/SelectorCuenta'
import {
  movimientoSchema,
  type MovimientoInput,
  type MovimientoOutput,
} from '@/features/cuentas/schemas'
import { hoySD } from '@/lib/fechas'

type Clase = MovimientoInput['clase']

const CLASES: Clase[] = ['entrada', 'salida', 'mover']

/**
 * FR-092 a FR-094: dinero que entra o sale sin ser venta ni gasto, retiros y
 * aportes de los dueños (BR-015) y mover entre cuentas.
 */
export function MovimientoPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const perfil = usePerfil().data
  const cuentas = useCuentas().data
  const duenos = useDuenos().data ?? []
  const registrar = useRegistrarMovimiento()
  const transferir = useTransferir()
  const inicial = params.get('clase')
  const claseInicial: Clase = CLASES.includes(inicial as Clase) ? (inicial as Clase) : 'entrada'

  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<MovimientoInput, unknown, MovimientoOutput>({
    resolver: zodResolver(movimientoSchema),
    defaultValues: {
      clase: claseInicial,
      deDueno: false,
      cuentaId: '',
      destinoId: '',
      monto: '',
      fecha: hoySD(),
      descripcion: '',
      duenoId: '',
    },
  })
  const [clase, deDueno] = useWatch({ control, name: ['clase', 'deDueno'] })
  const ocupado = registrar.isPending || transferir.isPending

  const onSubmit = (v: MovimientoOutput) => {
    // Sin elegir, la cuenta de efectivo (la misma que marca el selector).
    const cuentaId = v.cuentaId || cuentaPorDefecto(cuentas)?.id
    if (!cuentaId) return setError('cuentaId', { message: 'Elige la cuenta.' })
    const volver = { onSuccess: () => navigate('/cuentas') }
    const descripcion = v.descripcion || null

    if (v.clase === 'mover') {
      if (v.destinoId === cuentaId) {
        return setError('destinoId', { message: 'Elige dos cuentas distintas.' })
      }
      return transferir.mutate(
        { origen: cuentaId, destino: v.destinoId, monto: v.monto, fecha: v.fecha, descripcion },
        volver,
      )
    }
    registrar.mutate(
      {
        cuentaId,
        tipo:
          v.clase === 'entrada'
            ? v.deDueno
              ? 'aporte'
              : 'entrada'
            : v.deDueno
              ? 'retiro'
              : 'salida',
        monto: v.monto,
        fecha: v.fecha,
        descripcion,
        duenoId: v.deDueno ? v.duenoId || perfil?.id || null : null,
      },
      volver,
    )
  }

  return (
    <section className="flex flex-col gap-4">
      <PageHeader titulo="Mover dinero" atras />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-5">
        <Controller
          control={control}
          name="clase"
          render={({ field }) => (
            <Segmented
              label="Qué vas a registrar"
              value={field.value}
              onChange={field.onChange}
              options={[
                { value: 'entrada', label: 'Entrada' },
                { value: 'salida', label: 'Salida' },
                { value: 'mover', label: 'Mover' },
              ]}
            />
          )}
        />

        {clase !== 'mover' && (
          <div className="flex flex-col gap-2">
            <Controller
              control={control}
              name="deDueno"
              render={({ field }) => (
                <Segmented
                  label={clase === 'entrada' ? 'Tipo de entrada' : 'Tipo de salida'}
                  value={field.value ? 'dueno' : 'otra'}
                  onChange={(v) => field.onChange(v === 'dueno')}
                  options={
                    clase === 'entrada'
                      ? [
                          { value: 'otra', label: 'Otra entrada' },
                          { value: 'dueno', label: 'Aporte de dueño' },
                        ]
                      : [
                          { value: 'otra', label: 'Otra salida' },
                          { value: 'dueno', label: 'Retiro de dueño' },
                        ]
                  }
                />
              )}
            />
            <p className="text-sm text-muted-foreground">
              {clase === 'entrada' ? (
                deDueno ? (
                  'Dinero que un dueño pone en el negocio. No cuenta como venta.'
                ) : (
                  'Dinero que entra y no es una venta: un préstamo, una devolución… Los cobros de pedidos se registran en el pedido.'
                )
              ) : deDueno ? (
                'Dinero que un dueño saca para él. No es gasto: no baja la ganancia.'
              ) : (
                <>
                  Dinero que sale y no es un gasto del negocio. Si es gas, empaques o algo del
                  negocio,{' '}
                  <Link to="/gastos/nuevo" className="font-medium underline">
                    regístralo como gasto
                  </Link>{' '}
                  para que baje la ganancia.
                </>
              )}
            </p>
          </div>
        )}

        {clase !== 'mover' && deDueno && duenos.length > 1 && (
          <Controller
            control={control}
            name="duenoId"
            render={({ field }) => (
              <Segmented
                label="Qué dueño"
                value={field.value || perfil?.id || ''}
                onChange={field.onChange}
                options={duenos.map((d) => ({ value: d.id, label: d.nombre }))}
                className={duenos.length > 3 ? 'grid-flow-row grid-cols-2' : undefined}
              />
            )}
          />
        )}

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">
            {clase === 'entrada' ? 'A qué cuenta entra' : 'De qué cuenta sale'}
          </span>
          <Controller
            control={control}
            name="cuentaId"
            render={({ field }) => (
              <SelectorCuenta
                label={clase === 'entrada' ? 'A qué cuenta entra' : 'De qué cuenta sale'}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
          <FieldError id="mov-cuenta-error" message={errors.cuentaId?.message} />
        </div>

        {clase === 'mover' && (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">A qué cuenta va</span>
            <Controller
              control={control}
              name="destinoId"
              render={({ field }) => (
                <SelectorCuenta
                  label="A qué cuenta va"
                  value={field.value}
                  onChange={field.onChange}
                  sinDefecto
                />
              )}
            />
            <FieldError id="mov-destino-error" message={errors.destinoId?.message} />
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor="mov-monto">Monto (RD$)</Label>
            <Input
              id="mov-monto"
              inputMode="decimal"
              className="tabular"
              aria-invalid={!!errors.monto}
              aria-describedby={errors.monto ? 'mov-monto-error' : undefined}
              {...register('monto')}
            />
            <FieldError id="mov-monto-error" message={errors.monto?.message} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="mov-fecha">Fecha</Label>
            <Input id="mov-fecha" type="date" {...register('fecha')} />
            <FieldError id="mov-fecha-error" message={errors.fecha?.message} />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="mov-descripcion">Nota (opcional)</Label>
          <Input
            id="mov-descripcion"
            autoComplete="off"
            placeholder={clase === 'mover' ? 'Ej.: depósito del efectivo' : 'Ej.: préstamo de Juan'}
            aria-invalid={!!errors.descripcion}
            aria-describedby={errors.descripcion ? 'mov-descripcion-error' : undefined}
            {...register('descripcion')}
          />
          <FieldError id="mov-descripcion-error" message={errors.descripcion?.message} />
        </div>

        <Button type="submit" size="lg" disabled={ocupado}>
          <Save aria-hidden />
          {ocupado ? 'Guardando…' : clase === 'mover' ? 'Mover dinero' : 'Guardar'}
        </Button>
      </form>
    </section>
  )
}
