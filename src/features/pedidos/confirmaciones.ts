import type { Confirmacion } from '@/components/useConfirmar'
import { resumenLineas, type Pedido } from '@/features/pedidos/tipos'
import { formatDinero } from '@/lib/dinero'

type PedidoConfirmable = Pick<Pedido, 'cliente_nombre' | 'lineas' | 'total' | 'saldo'>
type Texto = Omit<Confirmacion, 'onConfirmar'>

/** Ventana antes de marcar listo (docs/ui-ux.md §1.6). */
export function textoListo(pedido: PedidoConfirmable): Texto {
  return {
    titulo: `¿Marcar listo el pedido de ${pedido.cliente_nombre}?`,
    detalle: [resumenLineas(pedido.lineas), `Total: ${formatDinero(pedido.total)}.`],
    boton: 'Marcar listo',
  }
}

/** Ventana antes de entregar, con lo que se cobra o lo que queda debiendo. */
export function textoEntrega(
  pedido: PedidoConfirmable,
  {
    cobro = null,
    hechoAlMomento = false,
  }: { cobro?: { monto: number; cuenta: string } | null; hechoAlMomento?: boolean } = {},
): Texto {
  const pago = cobro
    ? `Se cobran ${formatDinero(cobro.monto)} en ${cobro.cuenta}.`
    : pedido.saldo > 0
      ? `Queda debiendo ${formatDinero(pedido.saldo)} (fiado).`
      : 'Ya está pagado.'
  return {
    titulo: `¿Entregar el pedido de ${pedido.cliente_nombre}?`,
    detalle: [
      resumenLineas(pedido.lineas),
      pago,
      ...(hechoAlMomento
        ? ['Hecho al momento: la producción y la entrega se registran juntas.']
        : []),
    ],
    boton: cobro ? 'Entregar y cobrar' : 'Entregar',
  }
}

/** Ventana antes de registrar un pago del pedido. */
export function textoPago(pedido: PedidoConfirmable, monto: number, cuenta: string): Texto {
  const queda = Math.round((pedido.saldo - monto) * 100) / 100
  return {
    titulo: `¿Cobrar ${formatDinero(monto)} en ${cuenta}?`,
    detalle: [
      `Pedido de ${pedido.cliente_nombre}.`,
      queda > 0 ? `Después queda debiendo ${formatDinero(queda)}.` : 'Con esto queda pagado.',
    ],
    boton: 'Cobrar',
  }
}
