import { describe, expect, it } from 'vitest'

import {
  aPreparar,
  ordenarPorHora,
  resumenLineas,
  type LineaPedido,
  type Pedido,
} from '@/features/pedidos/tipos'

const linea = (nombre: string, cantidad: number, frita = false): LineaPedido => ({
  producto_id: nombre,
  nombre,
  cantidad,
  frita,
  tipo: nombre === 'Hojuelas' ? 'hojuela' : 'catibia',
})

function pedido(parcial: Partial<Pedido>): Pedido {
  return {
    id: crypto.randomUUID(),
    fecha_entrega: '2026-10-06',
    hora_entrega: null,
    estado: 'pendiente',
    creado_en: '2026-10-06T10:00:00Z',
    lineas: [],
    ...parcial,
  } as Pedido
}

describe('pedidos', () => {
  it('resume las líneas', () => {
    expect(
      resumenLineas([
        linea('Pollo', 4),
        linea('Queso', 2),
        linea('Pollo', 6, true),
        linea('Hojuelas', 12),
      ]),
    ).toBe('4 Pollo · 2 Queso · 6 Pollo frita · 12 Hojuelas')
  })

  it('ordena por fecha y hora, sin hora al final (FR-030)', () => {
    const sinHora = pedido({ id: 'sin' })
    const tarde = pedido({ id: 'tarde', hora_entrega: '16:00:00' })
    const temprano = pedido({ id: 'temprano', hora_entrega: '09:00:00' })
    const ayer = pedido({ id: 'ayer', fecha_entrega: '2026-10-05', hora_entrega: '18:00:00' })
    expect(ordenarPorHora([sinHora, tarde, ayer, temprano]).map((p) => p.id)).toEqual([
      'ayer',
      'temprano',
      'tarde',
      'sin',
    ])
  })

  it('suma lo que hay que preparar de los pendientes (FR-032)', () => {
    expect(
      aPreparar([
        pedido({ lineas: [linea('Pollo', 3)] }),
        pedido({ lineas: [linea('Pollo', 4), linea('Queso', 2), linea('Pollo', 6, true)] }),
        pedido({ estado: 'listo', lineas: [linea('Pollo', 10)] }),
      ]),
    ).toEqual([
      { nombre: 'Pollo', cantidad: 7 },
      { nombre: 'Queso', cantidad: 2 },
      { nombre: 'Pollo frita', cantidad: 6 },
    ])
  })
})
