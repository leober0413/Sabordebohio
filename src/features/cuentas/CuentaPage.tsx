import { zodResolver } from '@hookform/resolvers/zod'
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Pencil,
  Receipt,
  Scale,
  ShoppingBag,
  UserRound,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useParams } from 'react-router'

import { CargandoLista, ErrorCarga } from '@/components/Cargando'
import { FieldError } from '@/components/FieldError'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ICONO_CUENTA } from '@/features/cuentas/iconos'
import {
  ETIQUETA_MOVIMIENTO,
  useActualizarCuenta,
  useAnularMovimiento,
  useCuadrar,
  useCuenta,
  useMovimientosCuenta,
  type Cuenta,
  type MovimientoCuenta,
  type OrigenMovimiento,
} from '@/features/cuentas/queries'
import {
  cuadreSchema,
  cuentaSchema,
  saldoInicialSchema,
  type CuadreInput,
  type CuadreOutput,
  type CuentaInput,
  type SaldoInicialInput,
  type SaldoInicialOutput,
} from '@/features/cuentas/schemas'
import { formatDinero } from '@/lib/dinero'
import { formatFechaCorta, formatFechaRelativa, hoySD } from '@/lib/fechas'
import { cn } from '@/lib/utils'

const ICONO_MOVIMIENTO: Record<OrigenMovimiento, typeof Wallet> = {
  cobro: ShoppingBag,
  abono: Wallet,
  gasto: Receipt,
  entrada: ArrowDownLeft,
  salida: ArrowUpRight,
  transferencia: ArrowLeftRight,
  ajuste: Scale,
  retiro: UserRound,
  aporte: UserRound,
}

/** Lo que se registra en Cuentas y se puede anular aquí; cobros y gastos, en su pantalla. */
const MANUALES: OrigenMovimiento[] = [
  'entrada',
  'salida',
  'transferencia',
  'ajuste',
  'retiro',
  'aporte',
]

type Panel = 'ninguno' | 'cuadrar' | 'editar'

/** FR-091, FR-095: saldo de una cuenta, su cuadre y sus movimientos. */
export function CuentaPage() {
  const { id = '' } = useParams()
  const cuenta = useCuenta(id)
  const [panel, setPanel] = useState<Panel>('ninguno')

  if (cuenta.isPending) return <CargandoLista filas={4} />
  if (cuenta.isError) return <ErrorCarga que="la cuenta" />
  const c = cuenta.data
  if (!c) {
    return (
      <section className="flex flex-col gap-4">
        <PageHeader titulo="Cuenta" atras />
        <p className="text-muted-foreground">Esa cuenta no existe.</p>
      </section>
    )
  }
  const Icono = ICONO_CUENTA[c.tipo]

  return (
    <section className="flex flex-col gap-4">
      <PageHeader titulo={c.nombre} atras />

      {c.saldo === null ? (
        <SaldoInicial cuenta={c} />
      ) : (
        <Card>
          <CardContent className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <Icono className="size-8 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-muted-foreground">Saldo</p>
                <p className={cn('text-3xl font-bold tabular', c.saldo < 0 && 'text-destructive')}>
                  {formatDinero(c.saldo)}
                </p>
              </div>
            </div>
            {c.saldo < 0 && (
              <p role="alert" className="text-sm text-destructive">
                El saldo está en negativo: falta registrar algo o hay que cuadrar.
              </p>
            )}
            <dl className="grid grid-cols-3 gap-2 text-center text-sm">
              <Dato
                titulo={`Inicial (${formatFechaCorta(c.inicio ?? '')})`}
                valor={c.saldo_inicial}
              />
              <Dato titulo="Entró" valor={c.entradas} />
              <Dato titulo="Salió" valor={c.salidas} />
            </dl>
            {c.activo && (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant={panel === 'cuadrar' ? 'default' : 'secondary'}
                  onClick={() => setPanel(panel === 'cuadrar' ? 'ninguno' : 'cuadrar')}
                >
                  <Scale aria-hidden />
                  Cuadrar
                </Button>
                <Button
                  variant={panel === 'editar' ? 'default' : 'secondary'}
                  onClick={() => setPanel(panel === 'editar' ? 'ninguno' : 'editar')}
                >
                  <Pencil aria-hidden />
                  Editar
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {panel === 'cuadrar' && c.saldo !== null && (
        <Cuadrar cuenta={c} onListo={() => setPanel('ninguno')} />
      )}
      {(panel === 'editar' || !c.activo) && (
        <Editar cuenta={c} onListo={() => setPanel('ninguno')} />
      )}

      <Movimientos cuenta={c} />
    </section>
  )
}

function Dato({ titulo, valor }: { titulo: string; valor: number }) {
  return (
    <div className="rounded-lg bg-muted px-2 py-2">
      <dt className="text-xs text-muted-foreground">{titulo}</dt>
      <dd className="font-semibold tabular">{formatDinero(valor)}</dd>
    </div>
  )
}

/** FR-091: el punto de partida. Lo de antes de esa fecha ya está en el saldo. */
function SaldoInicial({ cuenta, onListo }: { cuenta: Cuenta; onListo?: () => void }) {
  const actualizar = useActualizarCuenta()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SaldoInicialInput, unknown, SaldoInicialOutput>({
    resolver: zodResolver(saldoInicialSchema),
    defaultValues: {
      saldo: cuenta.inicio ? String(cuenta.saldo_inicial) : '',
      fecha: cuenta.inicio ?? hoySD(),
    },
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>Saldo inicial</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={handleSubmit((v) =>
            actualizar.mutate(
              { id: cuenta.id, cambios: { saldo_inicial: v.saldo, inicio: v.fecha } },
              { onSuccess: () => onListo?.() },
            ),
          )}
        >
          <p className="text-sm text-muted-foreground">
            Escribe cuánto había en {cuenta.nombre} al empezar el día. Desde esa fecha, la app suma
            los cobros y resta los gastos de esta cuenta. Si luego no cuadra, usa "Cuadrar".
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="saldo-inicial">Había (RD$)</Label>
              <Input
                id="saldo-inicial"
                inputMode="decimal"
                className="tabular"
                aria-invalid={!!errors.saldo}
                aria-describedby={errors.saldo ? 'saldo-inicial-error' : undefined}
                {...register('saldo')}
              />
              <FieldError id="saldo-inicial-error" message={errors.saldo?.message} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="saldo-fecha">Al empezar el día</Label>
              <Input id="saldo-fecha" type="date" {...register('fecha')} />
              <FieldError id="saldo-fecha-error" message={errors.fecha?.message} />
            </div>
          </div>
          <Button type="submit" size="lg" disabled={actualizar.isPending}>
            Guardar saldo inicial
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

/** FR-095: "¿cuánto hay de verdad?" y la app registra la diferencia. */
function Cuadrar({ cuenta, onListo }: { cuenta: Cuenta; onListo: () => void }) {
  const cuadrar = useCuadrar()
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CuadreInput, unknown, CuadreOutput>({
    resolver: zodResolver(cuadreSchema),
    defaultValues: { saldo: '' },
  })
  const escrito = useWatch({ control, name: 'saldo' })
  const real = /^\d+(\.\d{1,2})?$/.test(escrito.trim()) ? Number(escrito) : null
  const diferencia = real === null ? null : Math.round((real - (cuenta.saldo ?? 0)) * 100) / 100

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cuadrar {cuenta.nombre}</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          className="flex flex-col gap-3"
          onSubmit={handleSubmit((v) =>
            cuadrar.mutate({ cuentaId: cuenta.id, saldoReal: v.saldo }, { onSuccess: onListo }),
          )}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="cuadre-saldo">¿Cuánto hay de verdad? (RD$)</Label>
            <Input
              id="cuadre-saldo"
              inputMode="decimal"
              className="tabular"
              autoFocus
              aria-invalid={!!errors.saldo}
              aria-describedby={errors.saldo ? 'cuadre-error' : 'cuadre-diferencia'}
              {...register('saldo')}
            />
            <FieldError id="cuadre-error" message={errors.saldo?.message} />
          </div>
          <p id="cuadre-diferencia" className="text-sm tabular" aria-live="polite">
            {diferencia === null
              ? `La app dice ${formatDinero(cuenta.saldo ?? 0)}.`
              : diferencia === 0
                ? 'Cuadra exacto.'
                : diferencia > 0
                  ? `Sobran ${formatDinero(diferencia)}: se registra un ajuste de entrada.`
                  : `Faltan ${formatDinero(-diferencia)}: se registra un ajuste de salida.`}
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" className="flex-1" onClick={onListo}>
              Cancelar
            </Button>
            <Button type="submit" className="flex-1" disabled={cuadrar.isPending}>
              Cuadrar
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

/** Nombre, saldo inicial y desactivar o reactivar. */
function Editar({ cuenta, onListo }: { cuenta: Cuenta; onListo: () => void }) {
  const actualizar = useActualizarCuenta()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CuentaInput>({
    resolver: zodResolver(cuentaSchema),
    defaultValues: { nombre: cuenta.nombre, tipo: cuenta.tipo },
  })

  return (
    <>
      {cuenta.activo && (
        <Card>
          <CardContent>
            <form
              noValidate
              className="flex flex-col gap-3"
              onSubmit={handleSubmit((v) =>
                actualizar.mutate(
                  { id: cuenta.id, cambios: { nombre: v.nombre.trim() } },
                  { onSuccess: onListo },
                ),
              )}
            >
              <div className="flex flex-col gap-2">
                <Label htmlFor="editar-nombre">Nombre</Label>
                <div className="flex gap-2">
                  <Input
                    id="editar-nombre"
                    autoComplete="off"
                    aria-invalid={!!errors.nombre}
                    aria-describedby={errors.nombre ? 'editar-nombre-error' : undefined}
                    {...register('nombre')}
                  />
                  <Button type="submit" disabled={actualizar.isPending}>
                    Guardar
                  </Button>
                </div>
                <FieldError id="editar-nombre-error" message={errors.nombre?.message} />
              </div>
            </form>
          </CardContent>
        </Card>
      )}
      {cuenta.activo && cuenta.inicio && <SaldoInicial cuenta={cuenta} onListo={onListo} />}
      <Button
        variant={cuenta.activo ? 'outline' : 'default'}
        className={cn(cuenta.activo && 'text-destructive hover:text-destructive')}
        disabled={actualizar.isPending}
        onClick={() =>
          actualizar.mutate(
            { id: cuenta.id, cambios: { activo: !cuenta.activo } },
            { onSuccess: onListo },
          )
        }
      >
        {cuenta.activo ? 'Desactivar cuenta' : 'Reactivar cuenta'}
      </Button>
      {cuenta.activo && (
        <p className="text-xs text-muted-foreground">
          Una cuenta desactivada no aparece al cobrar ni al registrar gastos. Su historial se
          conserva.
        </p>
      )}
    </>
  )
}

function Movimientos({ cuenta }: { cuenta: Cuenta }) {
  const movimientos = useMovimientosCuenta(cuenta)
  const anular = useAnularMovimiento()

  return (
    <section aria-labelledby="titulo-movimientos" className="flex flex-col gap-2">
      <h2 id="titulo-movimientos" className="text-lg font-semibold">
        Movimientos
      </h2>
      {movimientos.isPending ? (
        <CargandoLista filas={3} />
      ) : movimientos.isError ? (
        <ErrorCarga que="los movimientos" />
      ) : movimientos.data.length === 0 ? (
        <p className="text-muted-foreground">
          Todavía no hay movimientos. Los cobros, los gastos y lo que registres con Entrada, Salida
          o Mover aparecen aquí.
        </p>
      ) : (
        <ul aria-label="Movimientos" className="flex flex-col divide-y rounded-xl border bg-card">
          {movimientos.data.map((m) => (
            <FilaMovimiento
              key={`${m.origen}-${m.id}`}
              m={m}
              onAnular={
                MANUALES.includes(m.origen) && !m.anulado_en && cuenta.activo
                  ? () => anular.mutate(m.id)
                  : undefined
              }
              ocupado={anular.isPending}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

function enlace(m: MovimientoCuenta): string | null {
  if (m.origen === 'cobro' && m.pedido_id) return `/pedidos/${m.pedido_id}`
  if (m.origen === 'abono' && m.cliente_id) return `/clientes/${m.cliente_id}`
  if (m.origen === 'gasto') return '/gastos'
  return null
}

function FilaMovimiento({
  m,
  onAnular,
  ocupado,
}: {
  m: MovimientoCuenta
  onAnular?: () => void
  ocupado: boolean
}) {
  const Icono = ICONO_MOVIMIENTO[m.origen]
  const entra = m.monto > 0
  const destino = enlace(m)
  const titulo = (
    <>
      <span className="block font-medium">
        {ETIQUETA_MOVIMIENTO[m.origen]}
        {m.detalle && <span className="font-normal text-muted-foreground"> · {m.detalle}</span>}
      </span>
      <span className="block text-xs text-muted-foreground">
        {formatFechaRelativa(m.fecha)}
        {m.anulado_en && ' · anulado'}
      </span>
    </>
  )

  return (
    <li
      className={cn('flex items-center gap-3 px-4 py-2', m.anulado_en && 'text-muted-foreground')}
    >
      <Icono className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      {destino ? (
        <Link to={destino} className="min-w-0 flex-1 hover:underline">
          {titulo}
        </Link>
      ) : (
        <span className="min-w-0 flex-1">{titulo}</span>
      )}
      <span
        className={cn(
          'font-semibold tabular',
          entra ? 'text-success' : 'text-destructive',
          m.anulado_en && 'text-muted-foreground line-through',
        )}
      >
        <span className="sr-only">{entra ? 'Entró ' : 'Salió '}</span>
        {entra ? '+' : '−'}
        {formatDinero(Math.abs(m.monto))}
      </span>
      {onAnular && (
        <Button
          variant="ghost"
          size="sm"
          className="min-h-11 text-destructive hover:text-destructive"
          disabled={ocupado}
          onClick={onAnular}
        >
          Anular
        </Button>
      )}
    </li>
  )
}
