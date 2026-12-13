import type { StockProducto } from '@/features/inventario/queries'
import type { LineaPedido, Pedido } from '@/features/pedidos/tipos'

function sumaLineas(pedidos: Pedido[], incluir: (l: LineaPedido) => boolean): number {
  return pedidos.reduce(
    (a, p) => a + p.lineas.reduce((b, l) => b + (incluir(l) ? l.cantidad : 0), 0),
    0,
  )
}

/**
 * Cálculos del inicio (FR-034) sobre los pedidos pendientes y listos: lo que
 * falta entregar. Las catibías de un pedido listo siguen contando en el stock
 * hasta que se entrega (BR-005), así que también cuentan como requeridas.
 */

export interface ProduccionSabor {
  id: string
  nombre: string
  /** Catibías en pedidos por entregar. */
  requeridas: number
  /** Stock actual (nunca negativo para estos cálculos). */
  enStock: number
  /** Lo que falta producir para cubrir los pedidos. */
  faltan: number
  /** Stock que queda libre después de cubrir los pedidos. */
  sobran: number
  /** 0–1: qué parte de lo requerido ya está hecha; null sin pedidos. */
  cubierto: number | null
}

export function produccionPorSabor(pedidos: Pedido[], stock: StockProducto[]): ProduccionSabor[] {
  const requeridas = new Map<string, number>()
  for (const p of pedidos)
    for (const l of p.lineas)
      requeridas.set(l.producto_id, (requeridas.get(l.producto_id) ?? 0) + l.cantidad)

  return stock
    .filter((s) => s.activo || requeridas.has(s.id))
    .map((s) => {
      const r = requeridas.get(s.id) ?? 0
      const enStock = Math.max(0, s.stock)
      return {
        id: s.id,
        nombre: s.nombre,
        requeridas: r,
        enStock,
        faltan: Math.max(0, r - enStock),
        sobran: Math.max(0, enStock - r),
        cubierto: r > 0 ? Math.min(enStock, r) / r : null,
      }
    })
}

export interface PendienteCliente {
  clienteId: string
  nombre: string
  /** Catibías por sabor (producto_id → cantidad). */
  cantidades: Record<string, number>
  unidades: number
  total: number
  saldo: number
  pedidos: number
  /** La entrega más cercana (YYYY-MM-DD). */
  proximaEntrega: string
}

/** Lo pendiente de cada cliente, en orden alfabético como la tabla dinámica del Excel. */
export function pendientesPorCliente(pedidos: Pedido[]): PendienteCliente[] {
  const porCliente = new Map<string, PendienteCliente>()
  for (const p of pedidos) {
    let c = porCliente.get(p.cliente_id)
    if (!c) {
      c = {
        clienteId: p.cliente_id,
        nombre: p.cliente_nombre,
        cantidades: {},
        unidades: 0,
        total: 0,
        saldo: 0,
        pedidos: 0,
        proximaEntrega: p.fecha_entrega,
      }
      porCliente.set(p.cliente_id, c)
    }
    for (const l of p.lineas)
      c.cantidades[l.producto_id] = (c.cantidades[l.producto_id] ?? 0) + l.cantidad
    c.unidades += p.unidades
    c.total += p.total
    c.saldo += p.saldo
    c.pedidos += 1
    if (p.fecha_entrega < c.proximaEntrega) c.proximaEntrega = p.fecha_entrega
  }
  return [...porCliente.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
}

export interface Indicadores {
  pedidos: number
  /** Catibías (crudas y fritas) por entregar. */
  unidades: number
  /** Hojuelas por entregar: no son catibías y se cuentan aparte. */
  hojuelas: number
  faltan: number
  porCobrar: number
}

export function indicadores(pedidos: Pedido[], produccion: ProduccionSabor[]): Indicadores {
  return {
    pedidos: pedidos.length,
    unidades: sumaLineas(pedidos, (l) => l.tipo !== 'hojuela'),
    hojuelas: sumaLineas(pedidos, (l) => l.tipo === 'hojuela'),
    faltan: produccion.reduce((a, s) => a + s.faltan, 0),
    porCobrar: pedidos.reduce((a, p) => a + p.saldo, 0),
  }
}
