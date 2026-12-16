import type { Grupo, Tarifa } from '@/lib/precio'
import type { Database } from '@/types/database'

type Vista = Database['public']['Views']['v_pedidos']['Row']
type Enums = Database['public']['Enums']

export type EstadoPedido = Enums['estado_pedido']
export type TipoEntrega = Enums['tipo_entrega']
export type EstadoPago = Enums['estado_pago']
export type MetodoPago = Enums['metodo_pago']
export type TipoProducto = Enums['tipo_producto']

export interface LineaPedido {
  producto_id: string
  nombre: string
  cantidad: number
  /** Catibía frita: se cobra con la lista de fritas y sale del stock de su sabor (BR-013). */
  frita: boolean
  tipo: TipoProducto
}

/** Lo que se cobró por cada grupo del pedido (pedidos.precios, BR-001). */
export interface PrecioAplicado {
  grupo: Grupo
  unidades: number
  tarifa: Tarifa
  precio_suelta: number | null
  precio_docena: number
  redondeo: number
  subtotal: number
}

/** Columnas de v_pedidos que sí pueden venir vacías. */
type Opcionales =
  | 'hora_entrega'
  | 'notas'
  | 'entregado_en'
  | 'cliente_telefono'
  | 'precio_suelta_aplicado'
  // Tarifa de las crudas: vacía si el pedido no lleva crudas.
  | 'tarifa'
  | 'precio_docena_aplicado'
  | 'redondeo_aplicado'

/**
 * Fila de v_pedidos. Los tipos generados marcan todas las columnas de una
 * vista como opcionales; aquí se dejan opcionales solo las que lo son.
 */
export type Pedido = {
  [K in Exclude<keyof Vista, Opcionales | 'lineas' | 'precios'>]-?: NonNullable<Vista[K]>
} & Pick<Vista, Opcionales> & { lineas: LineaPedido[]; precios: PrecioAplicado[] }

export function aPedido(fila: Vista): Pedido {
  return fila as unknown as Pedido
}

export const ETIQUETA_ESTADO: Record<EstadoPedido, string> = {
  pendiente: 'Pendiente',
  listo: 'Listo',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
}

export const ETIQUETA_PAGO: Record<EstadoPago, string> = {
  pagado: 'Pagado',
  parcial: 'Parcial',
  pendiente: 'Por cobrar',
}

export const ETIQUETA_METODO: Record<MetodoPago, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
}

/** Pago que acompaña a crear o entregar: monto null = todo el saldo (FR-041). */
// `type` y no `interface`: así es asignable a Json en las llamadas RPC.
// Con `cuenta_id`, el dinero va a esa cuenta y el método sale de ella (FR-090).
export type PagoRapido = {
  metodo: MetodoPago
  monto: number | null
  cuenta_id?: string
}

/** "Pollo" o "Pollo frita". */
export function nombreLinea(l: Pick<LineaPedido, 'nombre' | 'frita'>): string {
  return l.frita ? `${l.nombre} frita` : l.nombre
}

/** "4 Pollo · 2 Queso · 6 Pollo frita · 6 Hojuelas" */
export function resumenLineas(lineas: LineaPedido[]): string {
  return lineas.map((l) => `${l.cantidad} ${nombreLinea(l)}`).join(' · ')
}

export const NOMBRE_GRUPO: Record<Grupo, string> = {
  cruda: 'Crudas',
  frita: 'Fritas',
  hojuela: 'Hojuelas',
}

/** "Crudas: docena · Fritas: suelta" para el detalle y la exportación. */
export function resumenTarifas(precios: PrecioAplicado[]): string {
  return precios
    .map((p) => `${NOMBRE_GRUPO[p.grupo]}: ${p.tarifa === 'docena' ? 'docena' : 'suelta'}`)
    .join(' · ')
}

/** Pendientes y listos por hora; los que no tienen hora van al final (FR-030). */
export function ordenarPorHora(pedidos: Pedido[]): Pedido[] {
  return [...pedidos].sort((a, b) => {
    if (a.fecha_entrega !== b.fecha_entrega) return a.fecha_entrega < b.fecha_entrega ? -1 : 1
    if (a.hora_entrega === b.hora_entrega) return a.creado_en < b.creado_en ? -1 : 1
    if (a.hora_entrega === null) return 1
    if (b.hora_entrega === null) return -1
    return a.hora_entrega < b.hora_entrega ? -1 : 1
  })
}

/** FR-032: catibías a preparar por sabor en los pedidos pendientes; las fritas aparte. */
export function aPreparar(pedidos: Pedido[]): Array<{ nombre: string; cantidad: number }> {
  const totales = new Map<string, number>()
  for (const p of pedidos) {
    if (p.estado !== 'pendiente') continue
    for (const l of p.lineas) {
      const nombre = nombreLinea(l)
      totales.set(nombre, (totales.get(nombre) ?? 0) + l.cantidad)
    }
  }
  return [...totales].map(([nombre, cantidad]) => ({ nombre, cantidad }))
}

/** Cambios de estado que ofrece la app desde cada estado. */
export const SIGUIENTE_ACCION: Partial<
  Record<EstadoPedido, { estado: EstadoPedido; etiqueta: string }>
> = {
  pendiente: { estado: 'listo', etiqueta: 'Listo' },
  listo: { estado: 'entregado', etiqueta: 'Entregar' },
}
