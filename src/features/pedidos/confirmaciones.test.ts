import { describe, expect, it } from 'vitest'

import { textoEntrega, textoListo, textoPago } from '@/features/pedidos/confirmaciones'
import type { Pedido } from '@/features/pedidos/tipos'

const pedido = {
  cliente_nombre: 'Ana',
  lineas: [{ cantidad: 6, nombre: 'Pollo', frita: false }],
  total: 275,
  saldo: 175,
} as unknown as Pick<Pedido, 'cliente_nombre' | 'lineas' | 'total' | 'saldo'>

describe('textos de confirmación (docs/ui-ux.md §1.6)', () => {
  it('marcar listo dice de quién es y el total', () => {
    const t = textoListo(pedido)
    expect(t.titulo).toBe('¿Marcar listo el pedido de Ana?')
    expect(t.detalle).toContain('Total: RD$275.00.')
    expect(t.boton).toBe('Marcar listo')
  })

  it('entregar sin cobro avisa que queda fiado', () => {
    const t = textoEntrega(pedido)
    expect(t.detalle).toContain('Queda debiendo RD$175.00 (fiado).')
    expect(t.boton).toBe('Entregar')
  })

  it('entregar y cobrar dice cuánto y en qué cuenta', () => {
    const t = textoEntrega(pedido, {
      cobro: { monto: 175, cuenta: 'Banreservas' },
      hechoAlMomento: true,
    })
    expect(t.detalle).toContain('Se cobran RD$175.00 en Banreservas.')
    expect(t.detalle.at(-1)).toMatch(/^Hecho al momento/)
    expect(t.boton).toBe('Entregar y cobrar')
  })

  it('un pago parcial dice cuánto queda debiendo', () => {
    expect(textoPago(pedido, 100, 'Efectivo').detalle).toContain('Después queda debiendo RD$75.00.')
    expect(textoPago(pedido, 175, 'Popular').titulo).toBe('¿Cobrar RD$175.00 en Popular?')
    expect(textoPago(pedido, 175, 'Popular').detalle).toContain('Con esto queda pagado.')
  })
})
