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
    const r = produccionPorSabor(
      pedidos,
      [],
      [sabor('pollo', 'Pollo', 88), sabor('res', 'Res', 21), sabor('queso', 'Queso', 0)],
    )
    expect(r).toEqual([
      {
        id: 'pollo',
        nombre: 'Pollo',
        requeridas: 48,
        apartadas: 0,
        enStock: 88,
        faltan: 0,
        sobran: 40,
        cubierto: 1,
      },
      {
        id: 'res',
        nombre: 'Res',
        requeridas: 36,
        apartadas: 0,
        enStock: 21,
        faltan: 15,
        sobran: 0,
        cubierto: 21 / 36,
      },
      {
        id: 'queso',
        nombre: 'Queso',
        requeridas: 24,
        apartadas: 0,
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
      [],
      [sabor('pollo', 'Pollo', -3), sabor('viejo', 'Viejo', 5, false), sabor('res', 'Res', 4)],
    )
    expect(r.map((s) => [s.nombre, s.faltan, s.cubierto])).toEqual([
      ['Pollo', 6, 0],
      ['Res', 0, null],
    ])
  })

  // DEC-008: los listos ya están hechos; su stock está apartado y no cubre a los pendientes.
  it('los listos no cuentan como requeridas y apartan su stock', () => {
    const r = produccionPorSabor(
      [pedido('Ana', '2026-12-30', { pollo: 12, res: 6 })],
      [pedido('Luis', '2026-12-24', { pollo: 20, res: 30 })],
      [sabor('pollo', 'Pollo', 50), sabor('res', 'Res', 21)],
    )
    expect(r).toEqual([
      // 50 en stock − 20 apartadas = 30 libres: cubre las 12 y sobran 18.
      {
        id: 'pollo',
        nombre: 'Pollo',
        requeridas: 12,
        apartadas: 20,
        enStock: 30,
        faltan: 0,
        sobran: 18,
        cubierto: 1,
      },
      // 21 en stock no alcanzan ni para los listos: no queda libre y faltan las 6.
      {
        id: 'res',
        nombre: 'Res',
        requeridas: 6,
        apartadas: 30,
        enStock: 0,
        faltan: 6,
        sobran: 0,
        cubierto: 0,
      },
    ])
  })

  it('como el caso del dueño: lo listo ya hecho no suma a lo que falta producir', () => {
    // Pendientes: 90 (7.5 docenas). Listos: 210, más que todo el stock.
    const pendientes = [
      pedido('A', '2026-12-30', { res: 18, pollo: 12 }),
      pedido('B', '2026-12-31', { res: 12, pollo: 18 }),
      pedido('C', '2027-01-01', { pollo: 18, queso: 12 }),
    ]
    const listos = [pedido('D', '2026-12-24', { res: 100, pollo: 80, queso: 30 })]
    const r = produccionPorSabor(pendientes, listos, [
      sabor('res', 'Res', 43),
      sabor('pollo', 'Pollo', 75),
      sabor('queso', 'Queso', 30),
    ])
    expect(indicadores(pendientes, listos, r)).toMatchObject({
      pedidos: 3,
      listos: 1,
      unidades: 90,
      faltan: 90,
    })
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
    const produccion = produccionPorSabor(
      pedidos,
      [],
      [sabor('pollo', 'Pollo', 88), sabor('res', 'Res', 21)],
    )
    expect(indicadores(pedidos, [], produccion)).toEqual({
      pedidos: 4,
      listos: 0,
      unidades: 108,
      hojuelas: 0,
      faltan: 15,
      porCobrar: 3000,
    })
  })

  it('cuenta las hojuelas aparte de las catibías', () => {
    const conHojuelas = [...pedidos, pedido('Karen', '2026-12-24', { pollo: 6, hojuelas: 12 })]
    expect(indicadores(conHojuelas, [], [])).toMatchObject({ unidades: 114, hojuelas: 12 })
  })

  it('pedidos y catibías son de los pendientes; por cobrar incluye los listos', () => {
    const listos = [pedido('Luis', '2026-12-24', { pollo: 30 }, 500)]
    expect(indicadores(pedidos, listos, [])).toMatchObject({
      pedidos: 4,
      listos: 1,
      unidades: 108,
      porCobrar: 3500,
    })
  })
})
