import { CircleCheck } from 'lucide-react'
import { Link } from 'react-router'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { Indicadores, PendienteCliente, ProduccionSabor } from '@/features/inicio/resumen'
import { formatDinero } from '@/lib/dinero'
import { enDocenas } from '@/lib/docenas'
import { formatFechaCorta } from '@/lib/fechas'
import { cn } from '@/lib/utils'

/** FR-034: los números de un vistazo sobre lo que falta entregar. */
export function IndicadoresInicio({ datos }: { datos: Indicadores }) {
  return (
    <dl aria-label="Resumen de lo pendiente" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Indicador
        titulo="Pedidos pendientes"
        valor={String(datos.pedidos)}
        nota={
          datos.listos === 0
            ? 'Sin contar los listos'
            : datos.listos === 1
              ? 'Y 1 listo sin entregar'
              : `Y ${datos.listos} listos sin entregar`
        }
      />
      <Indicador
        titulo="Catibías pendientes"
        valor={String(datos.unidades)}
        nota={
          datos.hojuelas > 0
            ? `Y ${datos.hojuelas} hojuelas`
            : (enDocenas(datos.unidades) ?? 'En esos pedidos')
        }
      />
      <Indicador
        titulo="Faltan por producir"
        valor={String(datos.faltan)}
        nota={datos.faltan === 0 ? 'El stock cubre los pendientes' : 'Restando el stock libre'}
        destacar={datos.faltan > 0}
      />
      <Indicador
        titulo="Por cobrar"
        valor={formatDinero(datos.porCobrar)}
        nota="Pendientes y listos"
      />
    </dl>
  )
}

function Indicador({
  titulo,
  valor,
  nota,
  destacar = false,
}: {
  titulo: string
  valor: string
  nota: string
  destacar?: boolean
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <dt className="text-sm text-muted-foreground">{titulo}</dt>
      <dd
        className={cn(
          'text-xl font-bold whitespace-nowrap tabular sm:text-2xl',
          destacar && 'text-destructive',
        )}
      >
        {valor}
      </dd>
      <dd className="text-xs text-muted-foreground">{nota}</dd>
    </div>
  )
}

/**
 * FR-034: por sabor, lo requerido en pedidos frente a lo hecho (en stock), como
 * la hoja "Requeridas · Hechas · Faltan · %" del Excel de los dueños. Una lista
 * de medidores: nombre, barra y cifras en cada fila (la cifra es el dato; la
 * barra solo ayuda a verlo).
 */
export function ProduccionCard({ sabores }: { sabores: ProduccionSabor[] }) {
  const conPedidos = sabores.filter((s) => s.requeridas > 0)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Producción</CardTitle>
        <CardDescription>
          Catibías de los pedidos pendientes y cuántas ya hay en stock, sin contar las apartadas
          para pedidos listos.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {conPedidos.length === 0 ? (
          <p className="text-sm text-muted-foreground">No hay pedidos pendientes por producir.</p>
        ) : (
          <ul aria-label="Producción por sabor" className="flex flex-col gap-4">
            {conPedidos.map((s) => (
              <FilaProduccion key={s.id} sabor={s} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function FilaProduccion({ sabor: s }: { sabor: ProduccionSabor }) {
  const pct = Math.round((s.cubierto ?? 0) * 100)
  const hechas = s.requeridas - s.faltan
  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium">{s.nombre}</span>
        {s.faltan === 0 ? (
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-success">
            <CircleCheck className="size-4" aria-hidden />
            Cubierto
          </span>
        ) : (
          <span className="text-sm font-semibold tabular">Faltan {s.faltan}</span>
        )}
      </div>
      <div
        role="meter"
        aria-label={`${s.nombre}: hechas`}
        aria-valuemin={0}
        aria-valuemax={s.requeridas}
        aria-valuenow={hechas}
        aria-valuetext={`${hechas} de ${s.requeridas} (${pct}%)`}
        title={`${hechas} de ${s.requeridas} hechas (${pct}%)`}
        className="h-2 overflow-hidden rounded-full bg-primary/15"
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-xs text-muted-foreground tabular">
        Requeridas {s.requeridas} · Hechas {hechas} · {pct}%
        {s.sobran > 0 && ` · sobran ${s.sobran} en stock`}
        {s.apartadas > 0 && ` · ${s.apartadas} apartadas en listos`}
      </p>
    </li>
  )
}

/**
 * FR-034: lo pendiente de cada cliente por sabor, con unidades y total, como
 * la tabla dinámica del Excel. Cada fila lleva a la ficha del cliente.
 */
export function ClientesPendientesCard({
  clientes,
  sabores,
}: {
  clientes: PendienteCliente[]
  sabores: ProduccionSabor[]
}) {
  // Por cliente sigue mostrando todo lo que falta entregar (pendientes y listos).
  const columnas = sabores.filter((s) => clientes.some((c) => (c.cantidades[s.id] ?? 0) > 0))
  const suma = (f: (c: PendienteCliente) => number) => clientes.reduce((a, c) => a + f(c), 0)
  const num = 'px-2 py-2 text-right tabular'

  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle>Por cliente</CardTitle>
        <CardDescription>Lo que falta entregarle a cada uno.</CardDescription>
      </CardHeader>
      <CardContent className="px-0 sm:px-5">
        {clientes.length === 0 ? (
          <p className="px-5 text-sm text-muted-foreground sm:px-0">No hay pedidos por entregar.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Pendiente por cliente</caption>
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b">
                  <th scope="col" className="py-2 pr-2 pl-5 text-left font-medium sm:pl-0">
                    Cliente
                  </th>
                  {columnas.map((s) => (
                    <th key={s.id} scope="col" className={cn(num, 'font-medium')}>
                      {s.nombre}
                    </th>
                  ))}
                  <th scope="col" className={cn(num, 'hidden font-medium sm:table-cell')}>
                    Unid.
                  </th>
                  <th scope="col" className={cn(num, 'pr-5 font-medium sm:pr-2')}>
                    Total
                  </th>
                  <th scope="col" className={cn(num, 'hidden pr-0 font-medium sm:table-cell')}>
                    Por cobrar
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {clientes.map((c) => (
                  <tr key={c.clienteId}>
                    <th scope="row" className="py-2 pr-2 pl-5 text-left font-normal sm:pl-0">
                      <Link
                        to={`/clientes/${c.clienteId}`}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {c.nombre}
                      </Link>
                      <span className="block text-xs text-muted-foreground">
                        {formatFechaCorta(c.proximaEntrega)}
                        {c.pedidos > 1 && ` · ${c.pedidos} pedidos`}
                      </span>
                    </th>
                    {columnas.map((s) => (
                      <td key={s.id} className={num}>
                        {c.cantidades[s.id] || <span className="text-muted-foreground">–</span>}
                      </td>
                    ))}
                    <td className={cn(num, 'hidden sm:table-cell')}>{c.unidades}</td>
                    <td className={cn(num, 'pr-5 sm:pr-2')}>{formatDinero(c.total)}</td>
                    <td className={cn(num, 'hidden pr-0 sm:table-cell')}>
                      {formatDinero(c.saldo)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 font-semibold">
                <tr>
                  <th scope="row" className="py-2 pr-2 pl-5 text-left sm:pl-0">
                    Total
                  </th>
                  {columnas.map((s) => (
                    <td key={s.id} className={num}>
                      {s.requeridas}
                    </td>
                  ))}
                  <td className={cn(num, 'hidden sm:table-cell')}>{suma((c) => c.unidades)}</td>
                  <td className={cn(num, 'pr-5 sm:pr-2')}>{formatDinero(suma((c) => c.total))}</td>
                  <td className={cn(num, 'hidden pr-0 sm:table-cell')}>
                    {formatDinero(suma((c) => c.saldo))}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
