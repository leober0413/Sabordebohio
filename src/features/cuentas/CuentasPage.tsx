import { zodResolver } from '@hookform/resolvers/zod'
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronRight,
  Plus,
  TriangleAlert,
} from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Link } from 'react-router'

import { CargandoLista, ErrorCarga } from '@/components/Cargando'
import { FieldError } from '@/components/FieldError'
import { PageHeader } from '@/components/PageHeader'
import { Segmented } from '@/components/Segmented'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ICONO_CUENTA } from '@/features/cuentas/iconos'
import { useCrearCuenta, useCuentas, type Cuenta } from '@/features/cuentas/queries'
import { RegistroMovimientos } from '@/features/cuentas/RegistroMovimientos'
import { cuentaSchema, type CuentaInput } from '@/features/cuentas/schemas'
import { formatDinero } from '@/lib/dinero'
import { formatFechaCorta } from '@/lib/fechas'
import { cn } from '@/lib/utils'

/** FR-090: cuánto hay en cada cuenta y las acciones para mover dinero. */
export function CuentasPage() {
  const cuentas = useCuentas()
  const [agregando, setAgregando] = useState(false)

  const activas = cuentas.data?.filter((c) => c.activo) ?? []
  const inactivas = cuentas.data?.filter((c) => !c.activo) ?? []
  const conSaldo = activas.filter((c) => c.saldo !== null)
  const total = conSaldo.reduce((t, c) => t + (c.saldo ?? 0), 0)
  const faltan = activas.length - conSaldo.length

  return (
    <section className="flex flex-col gap-4">
      <PageHeader titulo="Cuentas" />

      <nav aria-label="Mover dinero" className="grid grid-cols-3 gap-2">
        <Accion to="/cuentas/movimiento?clase=entrada" Icono={ArrowDownLeft} texto="Entrada" />
        <Accion to="/cuentas/movimiento?clase=salida" Icono={ArrowUpRight} texto="Salida" />
        <Accion to="/cuentas/movimiento?clase=mover" Icono={ArrowLeftRight} texto="Mover" />
      </nav>

      {cuentas.isPending ? (
        <CargandoLista filas={3} />
      ) : cuentas.isError ? (
        <ErrorCarga que="las cuentas" />
      ) : (
        <>
          <Card>
            <CardContent className="flex flex-col gap-1">
              <p className="text-sm text-muted-foreground">Total disponible</p>
              <p className={cn('text-3xl font-bold tabular', total < 0 && 'text-destructive')}>
                {formatDinero(total)}
              </p>
              {faltan > 0 && (
                <p className="text-sm text-muted-foreground">
                  {faltan === activas.length
                    ? 'Pon el saldo inicial de cada cuenta para empezar: toca la cuenta y escribe cuánto hay hoy.'
                    : `Sin contar ${faltan === 1 ? 'una cuenta' : `${faltan} cuentas`} que no tiene${faltan === 1 ? '' : 'n'} saldo inicial.`}
                </p>
              )}
            </CardContent>
          </Card>

          <ul aria-label="Cuentas" className="flex flex-col gap-2">
            {activas.map((c) => (
              <FilaCuenta key={c.id} cuenta={c} />
            ))}
          </ul>

          {agregando ? (
            <NuevaCuenta
              orden={(cuentas.data?.length ?? 0) + 1}
              onListo={() => setAgregando(false)}
            />
          ) : (
            <Button variant="outline" className="self-start" onClick={() => setAgregando(true)}>
              <Plus aria-hidden />
              Agregar cuenta
            </Button>
          )}

          {inactivas.length > 0 && (
            <section aria-labelledby="titulo-inactivas" className="flex flex-col gap-2">
              <h2 id="titulo-inactivas" className="text-sm font-medium text-muted-foreground">
                Desactivadas
              </h2>
              <ul className="flex flex-col gap-2 opacity-80">
                {inactivas.map((c) => (
                  <FilaCuenta key={c.id} cuenta={c} />
                ))}
              </ul>
            </section>
          )}

          <RegistroMovimientos />
        </>
      )}
    </section>
  )
}

function Accion({ to, Icono, texto }: { to: string; Icono: typeof Plus; texto: string }) {
  return (
    <Link
      to={to}
      className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border bg-card px-2 py-2 text-sm font-medium hover:bg-accent"
    >
      <Icono className="size-5" aria-hidden />
      {texto}
    </Link>
  )
}

function FilaCuenta({ cuenta: c }: { cuenta: Cuenta }) {
  const Icono = ICONO_CUENTA[c.tipo]
  const negativo = c.saldo !== null && c.saldo < 0
  return (
    <li>
      <Link
        to={`/cuentas/${c.id}`}
        className="flex min-h-16 items-center gap-3 rounded-xl border bg-card px-4 py-3 hover:bg-accent"
      >
        <Icono className="size-6 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{c.nombre}</span>
          <span className="block text-sm text-muted-foreground">
            {c.saldo === null
              ? 'Falta el saldo inicial'
              : negativo
                ? 'En negativo: revisa y cuadra'
                : `Desde el ${formatFechaCorta(c.inicio ?? '')}`}
          </span>
        </span>
        {c.saldo === null ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-warning px-2 py-0.5 text-xs font-semibold text-warning-foreground">
            <TriangleAlert className="size-3.5" aria-hidden />
            Configurar
          </span>
        ) : (
          <span className={cn('text-lg font-semibold tabular', negativo && 'text-destructive')}>
            {formatDinero(c.saldo)}
          </span>
        )}
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  )
}

function NuevaCuenta({ orden, onListo }: { orden: number; onListo: () => void }) {
  const crear = useCrearCuenta()
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CuentaInput>({
    resolver: zodResolver(cuentaSchema),
    defaultValues: { nombre: '', tipo: 'banco' },
  })

  return (
    <Card>
      <CardContent>
        <form
          noValidate
          className="flex flex-col gap-3"
          onSubmit={handleSubmit((v) =>
            crear.mutate({ nombre: v.nombre.trim(), tipo: v.tipo, orden }, { onSuccess: onListo }),
          )}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="cuenta-nombre">Nombre de la cuenta</Label>
            <Input
              id="cuenta-nombre"
              autoComplete="off"
              placeholder="Ej.: BHD"
              aria-invalid={!!errors.nombre}
              aria-describedby={errors.nombre ? 'cuenta-nombre-error' : undefined}
              autoFocus
              {...register('nombre')}
            />
            <FieldError id="cuenta-nombre-error" message={errors.nombre?.message} />
          </div>
          <Controller
            control={control}
            name="tipo"
            render={({ field }) => (
              <Segmented
                label="Tipo de cuenta"
                value={field.value}
                onChange={field.onChange}
                options={[
                  { value: 'banco', label: 'Banco' },
                  { value: 'efectivo', label: 'Efectivo' },
                ]}
              />
            )}
          />
          <div className="flex gap-2">
            <Button type="button" variant="ghost" className="flex-1" onClick={onListo}>
              Cancelar
            </Button>
            <Button type="submit" className="flex-1" disabled={crear.isPending}>
              Crear cuenta
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
