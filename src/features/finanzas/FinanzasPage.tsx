import { Link } from 'react-router'

import { CargandoLista, ErrorCarga } from '@/components/Cargando'
import { PageHeader } from '@/components/PageHeader'
import { SelectorPeriodo } from '@/components/SelectorPeriodo'
import { usePeriodo } from '@/components/usePeriodo'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ExportarCard } from '@/features/exportar/ExportarCard'
import { useResumen, type Resumen, type Ventas } from '@/features/finanzas/queries'
import { formatDinero } from '@/lib/dinero'
import type { Periodo } from '@/lib/periodos'
import { cn } from '@/lib/utils'

const DEL_PERIODO: Record<Periodo, string> = {
  dia: 'del día',
  semana: 'de la semana',
  mes: 'del mes',
}

/** FR-070 a FR-072, FR-074, BR-010. Los números los calcula el servidor. */
export function FinanzasPage() {
  // Por defecto el mes: así lo miran los dueños (FR-074).
  const { periodo, rango } = usePeriodo('mes')
  const resumen = useResumen(rango.desde, rango.hasta)

  return (
    <section className="flex flex-col gap-4">
      <PageHeader titulo="Finanzas" />
      <SelectorPeriodo porDefecto="mes" />
      {resumen.isPending ? (
        <CargandoLista filas={4} />
      ) : resumen.isError ? (
        <ErrorCarga que="el resumen" />
      ) : (
        <>
          <VentasCard v={resumen.data.ventas} periodo={periodo} />
          <Detalle r={resumen.data} />
        </>
      )}
      <ExportarCard rango={rango} />
    </section>
  )
}

const pedidosTexto = (n: number) => `${n} ${n === 1 ? 'pedido' : 'pedidos'}`

/**
 * FR-074, BR-016: lo vendido en pedidos con entrega en el período, ya
 * entregados o por entregar, y cuánto falta por cobrar de cada parte.
 */
function VentasCard({ v, periodo }: { v: Ventas; periodo: Periodo }) {
  const pctEntregado = v.total > 0 ? Math.round((v.entregado / v.total) * 100) : 0
  return (
    <Card aria-labelledby="titulo-ventas">
      <CardHeader>
        <CardTitle id="titulo-ventas">Ventas {DEL_PERIODO[periodo]}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div>
          <p className="text-3xl font-bold tabular">{formatDinero(v.total)}</p>
          <p className="text-sm text-muted-foreground">
            {pedidosTexto(v.pedidos)} con entrega en este período, entregados y por entregar
          </p>
        </div>

        {v.total > 0 && (
          <div
            role="meter"
            aria-label="Parte ya entregada"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pctEntregado}
            aria-valuetext={`${pctEntregado}% entregado`}
            className="h-3 overflow-hidden rounded-full bg-muted"
          >
            <div className="h-full rounded-full bg-success" style={{ width: `${pctEntregado}%` }} />
          </div>
        )}

        <dl className="grid grid-cols-2 gap-3">
          <Parte
            titulo="Entregado"
            valor={v.entregado}
            nota={`${pedidosTexto(v.entregado_pedidos)} · deben ${formatDinero(v.entregado_por_cobrar)}`}
          />
          <Parte
            titulo="Por entregar"
            valor={v.por_entregar}
            nota={`${pedidosTexto(v.por_entregar_pedidos)} · deben ${formatDinero(v.por_entregar_por_cobrar)}`}
          />
          <Parte titulo="Ya pagado" valor={v.pagado} nota="Incluye adelantos" />
          <Parte
            titulo="Falta por cobrar"
            valor={v.por_cobrar}
            nota="De estos pedidos"
            destacar={v.por_cobrar > 0}
          />
        </dl>
        <p className="text-xs text-muted-foreground">
          Cada pedido cuenta en el período de su fecha de entrega, aunque se haya tomado antes. Los
          cancelados no cuentan. "Vendido" (abajo) solo suma lo ya entregado, por el día en que se
          entregó.
        </p>
      </CardContent>
    </Card>
  )
}

function Parte({
  titulo,
  valor,
  nota,
  destacar = false,
}: {
  titulo: string
  valor: number
  nota: string
  destacar?: boolean
}) {
  return (
    <div className="rounded-lg bg-muted px-3 py-2">
      <dt className="text-xs text-muted-foreground">{titulo}</dt>
      <dd className={cn('text-lg font-semibold tabular', destacar && 'text-destructive')}>
        {formatDinero(valor)}
      </dd>
      <dd className="text-xs text-muted-foreground">{nota}</dd>
    </div>
  )
}

function Detalle({ r }: { r: Resumen }) {
  return (
    <>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Tarjeta
          titulo="Vendido"
          valor={r.vendido}
          nota={`${r.pedidos_entregados} ${r.pedidos_entregados === 1 ? 'pedido entregado' : 'pedidos entregados'}`}
        />
        <Tarjeta titulo="Cobrado" valor={r.cobrado} nota="Pagos recibidos" />
        <Tarjeta
          titulo="Por cobrar"
          valor={r.por_cobrar}
          nota="Fiado hoy"
          destacar={r.por_cobrar > 0 ? 'mal' : undefined}
        />
        <Tarjeta titulo="Gastos" valor={r.gastos} nota="Incluye compras" />
        <Tarjeta
          titulo="Ganancia aprox."
          valor={r.ganancia_aprox}
          nota="Vendido − gastos"
          destacar={r.ganancia_aprox >= 0 ? 'bien' : 'mal'}
          className="col-span-2 lg:col-span-1"
        />
      </dl>
      <p className="text-xs text-muted-foreground">
        La ganancia es aproximada: resta todos los gastos del período, no lo que se usó de verdad en
        las catibías vendidas.
      </p>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Cobrado por método</CardTitle>
          </CardHeader>
          <CardContent>
            <Filas
              etiqueta="Cobrado por método"
              filas={[
                { nombre: 'Efectivo', valor: formatDinero(r.cobrado_efectivo) },
                { nombre: 'Transferencia', valor: formatDinero(r.cobrado_transferencia) },
              ]}
            />
            <p className="mt-2 text-xs text-muted-foreground">
              El efectivo es lo que debería haber en caja.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Unidades vendidas</CardTitle>
          </CardHeader>
          <CardContent>
            {r.unidades_por_sabor.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No se entregaron pedidos en este período.
              </p>
            ) : (
              <Filas
                etiqueta="Unidades vendidas por producto"
                filas={[
                  ...r.unidades_por_sabor.map((u) => ({
                    nombre: u.frita ? `${u.nombre} frita` : u.nombre,
                    valor: String(u.cantidad),
                  })),
                  {
                    nombre: 'Total',
                    valor: String(r.unidades_por_sabor.reduce((a, u) => a + u.cantidad, 0)),
                    total: true,
                  },
                ]}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Gastos por categoría</CardTitle>
            <Link to="/gastos" className="text-sm text-primary underline-offset-4 hover:underline">
              Ver gastos
            </Link>
          </CardHeader>
          <CardContent>
            {r.gastos_por_categoria.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin gastos en este período.</p>
            ) : (
              <Filas
                etiqueta="Gastos por categoría"
                filas={r.gastos_por_categoria.map((g) => ({
                  nombre: g.categoria,
                  valor: formatDinero(g.monto),
                }))}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}

function Tarjeta({
  titulo,
  valor,
  nota,
  destacar,
  className,
}: {
  titulo: string
  valor: number
  nota: string
  destacar?: 'bien' | 'mal'
  className?: string
}) {
  return (
    <div className={cn('rounded-xl border bg-card p-4', className)}>
      <dt className="text-sm text-muted-foreground">{titulo}</dt>
      <dd
        className={cn(
          'text-2xl font-bold whitespace-nowrap tabular lg:text-xl xl:text-2xl',
          destacar === 'bien' && 'text-success',
          destacar === 'mal' && 'text-destructive',
        )}
      >
        {formatDinero(valor)}
      </dd>
      <dd className="text-xs text-muted-foreground">{nota}</dd>
    </div>
  )
}

function Filas({
  etiqueta,
  filas,
}: {
  etiqueta: string
  filas: Array<{ nombre: string; valor: string; total?: boolean }>
}) {
  return (
    <ul aria-label={etiqueta} className="flex flex-col divide-y">
      {filas.map((f) => (
        <li
          key={f.nombre}
          className={cn('flex justify-between py-1.5', f.total && 'font-semibold')}
        >
          <span>{f.nombre}</span>
          <span className="tabular">{f.valor}</span>
        </li>
      ))}
    </ul>
  )
}
