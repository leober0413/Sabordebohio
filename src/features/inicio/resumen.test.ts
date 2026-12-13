import { describe, expect, it } from 'vitest'

import { indicadores, pendientesPorCliente, produccionPorSabor } from '@/features/inicio/resumen'
import type { StockProducto } from '@/features/inventario/queries'
import type { Pedido } from '@/features/pedidos/tipos'

const sabor = (id: string, nombre: string, stock: number, activo = true) =>
  ({ id, nombre, stock, activo, orden: 0 }) as StockProducto

let n = 0
function pedido(cliente: string, fecha: string, lineas: Record<string, number>, saldo = 0) {
  const unidades = Object.values(lineas).reduce((a, c) => a + c, 0)
  return {
    id: `p${++n}`,
    cliente_id: cliente.toLowerCase(),
    cliente_nombre: cliente,
    fecha_entrega: fecha,
    unidades,
    total: unidades * 50,
    saldo,
    lineas: Object.entries(lineas).map(([producto_id, cantidad]) => ({
      producto_id,
      nombre: producto_id,
      cantidad,
      frita: false,
      tipo: producto_id === 'hojuelas' ? 'hojuela' : 'catibia',
    })),
  } as unknown as Pedido
}

// Datos como los del Excel de diciembre de los dueños.
const pedidos = [
  pedido('Karen', '2026-12-09', { pollo: 6, res: 6 }, 600),
  pedido('Deyanira', '2026-12-31', { pollo: 12, res: 24 }, 1800),
  pedido('Deyanira', '2026-12-24', { pollo: 6, res: 6 }, 600),
  pedido('Madrina Mary', '2026-12-24', { pollo: 24, queso: 24 }),
]

describe('produccionPorSabor (FR-034)', () => {
  it('requeridas, hechas con el stock, faltan y % cubierto', () => {
    const r = produccionPorSabor(pedidos, [
      sabor('pollo', 'Pollo', 88),
      sabor('res', 'Res', 21),
      sabor('queso', 'Queso', 0),
    ])
    expect(r).toEqual([
      {
        id: 'pollo',
        nombre: 'Pollo',
        requeridas: 48,
        enStock: 88,
        faltan: 0,
        sobran: 40,
        cubierto: 1,
      },
      {
        id: 'res',
        nombre: 'Res',
        requeridas: 36,
        enStock: 21,
        faltan: 15,
        sobran: 0,
        cubierto: 21 / 36,
      },
      {
        id: 'queso',
        nombre: 'Queso',
        requeridas: 24,
        enStock: 0,
        faltan: 24,
        sobran: 0,
        cubierto: 0,
      },
    ])
  })

  it('stock negativo cuenta como 0; un sabor inactivo solo sale si tiene pedidos', () => {
    const r = produccionPorSabor(
      [pedido('Ana', '2026-12-24', { pollo: 6 })],
      [sabor('pollo', 'Pollo', -3), sabor('viejo', 'Viejo', 5, false), sabor('res', 'Res', 4)],
    )
    expect(r.map((s) => [s.nombre, s.faltan, s.cubierto])).toEqual([
      ['Pollo', 6, 0],
      ['Res', 0, null],
    ])
  })
})

describe('pendientesPorCliente (FR-034)', () => {
  it('suma por cliente, con la entrega más cercana, en orden alfabético', () => {
    const r = pendientesPorCliente(pedidos)
    expect(r.map((c) => c.nombre)).toEqual(['Deyanira', 'Karen', 'Madrina Mary'])
    expect(r[0]).toMatchObject({
      cantidades: { pollo: 18, res: 30 },
      unidades: 48,
      total: 2400,
      saldo: 2400,
      pedidos: 2,
      proximaEntrega: '2026-12-24',
    })
  })
})

describe('indicadores (FR-034)', () => {
  it('pedidos, catibías, faltan y por cobrar', () => {
    const produccion = produccionPorSabor(pedidos, [
      sabor('pollo', 'Pollo', 88),
      sabor('res', 'Res', 21),
    ])
    expect(indicadores(pedidos, produccion)).toEqual({
      pedidos: 4,
      unidades: 108,
      hojuelas: 0,
      faltan: 15,
      porCobrar: 3000,
    })
  })

  it('cuenta las hojuelas aparte de las catibías', () => {
    const conHojuelas = [...pedidos, pedido('Karen', '2026-12-24', { pollo: 6, hojuelas: 12 })]
    expect(indicadores(conHojuelas, [])).toMatchObject({ unidades: 114, hojuelas: 12 })
  })
})
