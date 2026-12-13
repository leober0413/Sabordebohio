import { zodResolver } from '@hookform/resolvers/zod'
import { Flame, Save } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm, useWatch, type Control } from 'react-hook-form'

import { FieldError } from '@/components/FieldError'
import { Segmented } from '@/components/Segmented'
import { Stepper } from '@/components/Stepper'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { aConfigPrecios, type ListasPrecios, type Producto } from '@/features/ajustes/queries'
import { ClienteSelector } from '@/features/clientes/ClienteSelector'
import type { DatosPedido } from '@/features/pedidos/queries'
import { pedidoSchema, totalUnidades, type PedidoFormValues } from '@/features/pedidos/schemas'
import { formatDinero } from '@/lib/dinero'
import { enDocenas } from '@/lib/docenas'
import { hoySD, sumarDias } from '@/lib/fechas'
import {
  cotizarPedido,
  GRUPOS,
  UNIDADES_GRUPO,
  type Grupo,
  type ResultadoPedido,
} from '@/lib/precio'

interface Props {
  productos: Producto[]
  listas: ListasPrecios
  valoresIniciales?: Partial<PedidoFormValues>
  textoGuardar: string
  guardando: boolean
  /** Muestra la sección de pago (solo al crear; al editar los pagos van en el detalle). */
  conPago?: boolean
  onGuardar: (datos: DatosPedido) => void
}

/** Formulario de pedido (FR-020, FR-021, FR-024). Meta: < 30 s (NFR-U-001). */
export function PedidoForm({
  productos,
  listas,
  valoresIniciales,
  textoGuardar,
  guardando,
  conPago = false,
  onGuardar,
}: Props) {
  const hoy = hoySD()
  const manana = sumarDias(hoy, 1)
  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<PedidoFormValues>({
    resolver: zodResolver(pedidoSchema),
    defaultValues: {
      clienteId: '',
      cantidades: {},
      fritas: {},
      fechaEntrega: hoy,
      horaEntrega: '',
      tipoEntrega: 'recoge',
      costoEnvio: '',
      notas: '',
      pagoModo: 'pendiente',
      pagoMetodo: 'efectivo',
      pagoMonto: '',
      ...valoresIniciales,
    },
  })

  const [cantidades, fritas, fechaEntrega, tipoEntrega, costoEnvio, pagoModo] = useWatch({
    control,
    name: ['cantidades', 'fritas', 'fechaEntrega', 'tipoEntrega', 'costoEnvio', 'pagoModo'],
  })
  const sabores = productos.filter((p) => p.tipo === 'catibia')
  const hojuelas = productos.filter((p) => p.tipo === 'hojuela')
  const [verFritas, setVerFritas] = useState(totalUnidades(valoresIniciales?.fritas ?? {}) > 0)

  // Unidades por grupo de precio (BR-013).
  const porGrupo: Record<Grupo, number> = {
    cruda: sumar(sabores, cantidades),
    frita: sumar(sabores, fritas),
    hojuela: sumar(hojuelas, cantidades),
  }
  const unidades = porGrupo.cruda + porGrupo.frita + porGrupo.hojuela
  const envio =
    tipoEntrega === 'delivery' && /^\d+(\.\d{1,2})?$/.test(costoEnvio.trim())
      ? Number(costoEnvio)
      : 0
  const precio =
    unidades > 0
      ? cotizarPedido(porGrupo, {
          cruda: aConfigPrecios(listas.cruda),
          frita: aConfigPrecios(listas.frita),
          hojuela: aConfigPrecios(listas.hojuela),
        })
      : null

  const opcionFecha = fechaEntrega === hoy ? 'hoy' : fechaEntrega === manana ? 'manana' : 'otra'

  const onSubmit = (v: PedidoFormValues) =>
    onGuardar({
      clienteId: v.clienteId,
      lineas: [...aLineas(v.cantidades, false), ...aLineas(v.fritas, true)],
      fechaEntrega: v.fechaEntrega,
      horaEntrega: v.horaEntrega || null,
      tipoEntrega: v.tipoEntrega,
      costoEnvio: v.tipoEntrega === 'delivery' && v.costoEnvio ? Number(v.costoEnvio) : 0,
      notas: v.notas.trim() || null,
      pago:
        conPago && v.pagoModo !== 'pendiente'
          ? { metodo: v.pagoMetodo, monto: v.pagoModo === 'parcial' ? Number(v.pagoMonto) : null }
          : null,
    })

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6 pb-28">
      <section className="flex flex-col gap-2" aria-labelledby="titulo-cliente">
        <h2 id="titulo-cliente" className="text-lg font-semibold">
          Cliente
        </h2>
        <Controller
          control={control}
          name="clienteId"
          render={({ field }) => (
            <ClienteSelector
              value={field.value}
              onChange={field.onChange}
              error={errors.clienteId?.message}
            />
          )}
        />
      </section>

      <section className="flex flex-col gap-2" aria-labelledby="titulo-catibias">
        <h2 id="titulo-catibias" className="text-lg font-semibold">
          Catibías
        </h2>
        <ListaCantidades control={control} campo="cantidades" productos={sabores} />
        <FieldError
          id="cantidades-error"
          message={(errors.cantidades as { message?: string } | undefined)?.message}
        />
      </section>

      {sabores.length > 0 && (
        <section className="flex flex-col gap-2" aria-labelledby="titulo-fritas">
          {verFritas ? (
            <>
              <h2 id="titulo-fritas" className="text-lg font-semibold">
                Fritas
              </h2>
              <ListaCantidades
                control={control}
                campo="fritas"
                productos={sabores}
                sufijo="frita"
              />
            </>
          ) : (
            <Button
              id="titulo-fritas"
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setVerFritas(true)}
            >
              <Flame aria-hidden />
              Agregar fritas
            </Button>
          )}
        </section>
      )}

      {hojuelas.length > 0 && (
        <section className="flex flex-col gap-2" aria-labelledby="titulo-hojuelas">
          <h2 id="titulo-hojuelas" className="text-lg font-semibold">
            Hojuelas
          </h2>
          <ListaCantidades control={control} campo="cantidades" productos={hojuelas} paso={6} />
          <p className="text-xs text-muted-foreground">Se venden por media docena o docenas.</p>
        </section>
      )}

      <section className="flex flex-col gap-3" aria-labelledby="titulo-entrega">
        <h2 id="titulo-entrega" className="text-lg font-semibold">
          Entrega
        </h2>
        <Segmented
          label="Día de entrega"
          value={opcionFecha}
          onChange={(o) => {
            if (o === 'hoy') setValue('fechaEntrega', hoy)
            else if (o === 'manana') setValue('fechaEntrega', manana)
            else setValue('fechaEntrega', sumarDias(hoy, 2))
          }}
          options={[
            { value: 'hoy', label: 'Hoy' },
            { value: 'manana', label: 'Mañana' },
            { value: 'otra', label: 'Otro día' },
          ]}
        />
        <div className="grid grid-cols-2 gap-3">
          {opcionFecha === 'otra' && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="fechaEntrega">Fecha</Label>
              <Input id="fechaEntrega" type="date" {...register('fechaEntrega')} />
              <FieldError id="fecha-error" message={errors.fechaEntrega?.message} />
            </div>
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="horaEntrega">Hora (opcional)</Label>
            <Input id="horaEntrega" type="time" step={900} {...register('horaEntrega')} />
          </div>
        </div>
        <Controller
          control={control}
          name="tipoEntrega"
          render={({ field }) => (
            <Segmented
              label="Tipo de entrega"
              value={field.value}
              onChange={field.onChange}
              options={[
                { value: 'recoge', label: 'Recoge' },
                { value: 'delivery', label: 'Delivery' },
              ]}
            />
          )}
        />
        {tipoEntrega === 'delivery' && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="costoEnvio">Costo de envío (RD$)</Label>
            <Input
              id="costoEnvio"
              inputMode="decimal"
              placeholder="0"
              className="tabular"
              aria-invalid={!!errors.costoEnvio}
              aria-describedby={errors.costoEnvio ? 'envio-error' : undefined}
              {...register('costoEnvio')}
            />
            <FieldError id="envio-error" message={errors.costoEnvio?.message} />
          </div>
        )}
        <div className="flex flex-col gap-2">
          <Label htmlFor="notas">Notas (opcional)</Label>
          <Input
            id="notas"
            autoComplete="off"
            placeholder="Ej.: sin picante"
            {...register('notas')}
          />
          <FieldError id="notas-error" message={errors.notas?.message} />
        </div>
      </section>

      {conPago && (
        <section className="flex flex-col gap-3" aria-labelledby="titulo-pago">
          <h2 id="titulo-pago" className="text-lg font-semibold">
            Pago
          </h2>
          <Controller
            control={control}
            name="pagoModo"
            render={({ field }) => (
              <Segmented
                label="Estado del pago"
                value={field.value}
                onChange={field.onChange}
                options={[
                  { value: 'pendiente', label: 'Por cobrar' },
                  { value: 'completo', label: 'Pagado' },
                  { value: 'parcial', label: 'Parcial' },
                ]}
              />
            )}
          />
          {pagoModo !== 'pendiente' && (
            <Controller
              control={control}
              name="pagoMetodo"
              render={({ field }) => (
                <Segmented
                  label="Método de pago"
                  value={field.value}
                  onChange={field.onChange}
                  options={[
                    { value: 'efectivo', label: 'Efectivo' },
                    { value: 'transferencia', label: 'Transferencia' },
                  ]}
                />
              )}
            />
          )}
          {pagoModo === 'parcial' && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="pagoMonto">Cuánto pagó (RD$)</Label>
              <Input
                id="pagoMonto"
                inputMode="decimal"
                className="tabular"
                aria-invalid={!!errors.pagoMonto}
                aria-describedby={errors.pagoMonto ? 'pago-monto-error' : undefined}
                {...register('pagoMonto')}
              />
              <FieldError id="pago-monto-error" message={errors.pagoMonto?.message} />
            </div>
          )}
        </section>
      )}

      {/* Total y guardar, fijos abajo al alcance del pulgar (docs/ui-ux.md §1.2). */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:left-60">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1" aria-live="polite">
            <p className="text-xl font-bold tabular">
              {precio?.ok ? formatDinero(precio.subtotal + envio) : formatDinero(0)}
            </p>
            <p className="line-clamp-3 text-xs text-muted-foreground">
              {precio === null ? 'Sin catibías' : detallePrecio(precio)}
              {envio > 0 ? ` · envío ${formatDinero(envio)}` : ''}
            </p>
          </div>
          <Button type="submit" size="lg" disabled={precio === null || guardando || !precio.ok}>
            <Save aria-hidden />
            {guardando ? 'Guardando…' : textoGuardar}
          </Button>
        </div>
      </div>
    </form>
  )
}

type Cantidades = Record<string, number | undefined>

function sumar(productos: Producto[], cantidades: Cantidades): number {
  return productos.reduce((a, p) => a + Math.max(0, cantidades[p.id] ?? 0), 0)
}

function aLineas(cantidades: Cantidades, frita: boolean) {
  return Object.entries(cantidades)
    .filter((e): e is [string, number] => !!e[1] && e[1] > 0)
    .map(([producto_id, cantidad]) => ({ producto_id, cantidad, frita }))
}

const PREFIJO: Record<Grupo, string> = { cruda: '', frita: 'Fritas · ', hojuela: 'Hojuelas · ' }

/**
 * Debajo del total: con un solo grupo, la tarifa y el precio por unidad
 * ("Precio de docena · 8 × RD$45.83"); con varios, cuánto suma cada uno.
 */
function detallePrecio(precio: ResultadoPedido): string {
  if (!precio.ok) return precio.error
  const [unico] = precio.grupos
  if (precio.grupos.length === 1 && unico?.resultado.ok) {
    const r = unico.resultado
    const tarifa = r.tarifa === 'docena' ? 'Precio de docena' : 'Precio suelta'
    const texto = `${PREFIJO[unico.grupo]}${tarifa} · ${unico.unidades} × ${formatDinero(r.precioUnitario)}`
    return r.ahorro > 0 ? `${texto} · ahorra ${formatDinero(r.ahorro)}` : texto
  }
  return GRUPOS.flatMap((g) => {
    const x = precio.grupos.find((y) => y.grupo === g)
    return x?.resultado.ok
      ? [
          `${x.unidades} ${g === 'cruda' ? 'crudas' : UNIDADES_GRUPO[g]} ${formatDinero(x.resultado.subtotal)}`,
        ]
      : []
  }).join(' · ')
}

function ListaCantidades({
  control,
  campo,
  productos,
  sufijo,
  paso = 1,
}: {
  control: Control<PedidoFormValues>
  campo: 'cantidades' | 'fritas'
  productos: Producto[]
  /** "frita": distingue los nombres para lectores de pantalla ("Pollo frita"). */
  sufijo?: string
  paso?: number
}) {
  const valores = useWatch({ control, name: campo })
  return (
    <ul className="flex flex-col divide-y rounded-xl border bg-card">
      {productos.map((p) => {
        const nombre = sufijo ? `${p.nombre} ${sufijo}` : p.nombre
        return (
          <li key={p.id} className="flex items-center justify-between gap-2 px-3 py-2">
            <div className="min-w-0">
              <p className="font-medium">{p.nombre}</p>
              <p className="text-xs text-muted-foreground tabular">
                {enDocenas(valores[p.id] ?? 0)}
              </p>
            </div>
            <Controller
              control={control}
              name={`${campo}.${p.id}`}
              defaultValue={0}
              render={({ field }) => (
                <Stepper
                  value={field.value ?? 0}
                  onChange={field.onChange}
                  label={nombre}
                  paso={paso}
                  conDocena
                />
              )}
            />
          </li>
        )
      })}
    </ul>
  )
}
