import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { InicioPage } from '@/features/inicio/InicioPage'
import type { Pedido } from '@/features/pedidos/tipos'
import { renderConProveedores } from '@/test/utils'

const estado = vi.hoisted(() => ({
  pedidos: [] as unknown[],
  pendientes: [] as unknown[],
  stock: [] as unknown[],
  productos: [] as unknown[],
}))

vi.mock('@/features/pedidos/queries', () => ({
  usePedidosHoy: () => ({ data: estado.pedidos, isPending: false, isError: false }),
  usePedidosPendientes: () => ({
    data: estado.pendientes,
    isPending: false,
    isError: false,
    isSuccess: true,
  }),
  useCambiarEstado: () => ({ mutate: vi.fn(), isPending: false }),
}))
vi.mock('@/features/inventario/queries', async (original) => ({
  ...(await original<typeof import('@/features/inventario/queries')>()),
  useAlertasStock: () => ({ data: estado.stock, isPending: false, isError: false }),
  useStockProductos: () => ({
    data: estado.productos,
    isPending: false,
    isError: false,
    isSuccess: true,
  }),
}))

function pedido(parcial: Partial<Pedido>): Pedido {
  return {
    id: crypto.randomUUID(),
    cliente_nombre: 'María',
    estado: 'pendiente',
    atrasado: false,
    fecha_entrega: '2026-10-06',
    hora_entrega: null,
    tipo_entrega: 'recoge',
    total: 275,
    pagado: 0,
    saldo: 275,
    estado_pago: 'pendiente',
    creado_en: '2026-10-06T10:00:00Z',
    lineas: [
      { producto_id: 'p', nombre: 'Pollo', cantidad: 3, frita: false, tipo: 'catibia' as const },
    ],
    ...parcial,
  } as Pedido
}

describe('InicioPage', () => {
  it('sin pedidos explica qué hacer', () => {
    estado.pedidos = []
    renderConProveedores(<InicioPage />)
    expect(screen.getByRole('heading', { name: 'Inicio' })).toBeInTheDocument()
    expect(screen.getByText('Aún no hay pedidos hoy')).toBeInTheDocument()
  })

  it('muestra atrasados arriba, lo que hay que preparar y alertas de stock', () => {
    estado.pedidos = [
      pedido({ cliente_nombre: 'Ana', atrasado: true, fecha_entrega: '2026-10-05' }),
      pedido({
        cliente_nombre: 'Juan',
        lineas: [
          {
            producto_id: 'p',
            nombre: 'Pollo',
            cantidad: 4,
            frita: false,
            tipo: 'catibia' as const,
          },
        ],
      }),
    ]
    // FR-063: alertas de sabores e ingredientes.
    estado.stock = [
      {
        tipo: 'producto',
        id: 'q',
        nombre: 'Queso',
        unidad: 'uds',
        stock: 2,
        stock_minimo: 6,
        negativo: false,
      },
      {
        tipo: 'ingrediente',
        id: 'h',
        nombre: 'Harina',
        unidad: 'lb',
        stock: 1.5,
        stock_minimo: 10,
        negativo: false,
      },
    ]
    renderConProveedores(<InicioPage />)
    expect(screen.getByText('1 pedido atrasado')).toBeInTheDocument()
    expect(screen.getByText('Stock bajo: Queso (2), Harina (1.5 lb)')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'A preparar hoy' })).toHaveTextContent('Pollo 4')
    expect(screen.getByRole('region', { name: 'Atrasados' })).toHaveTextContent('Ana')
  })

  // FR-034: el tablero con lo que falta entregar, por sabor y por cliente.
  it('muestra indicadores, producción por sabor y pendiente por cliente', () => {
    estado.pedidos = []
    estado.stock = []
    estado.productos = [
      { id: 'p', nombre: 'Pollo', activo: true, orden: 1, stock: 10 },
      { id: 'r', nombre: 'Res', activo: true, orden: 2, stock: 30 },
    ]
    estado.pendientes = [
      pedido({
        cliente_id: 'c1',
        cliente_nombre: 'Karen',
        unidades: 12,
        total: 600,
        saldo: 600,
        lineas: [
          {
            producto_id: 'p',
            nombre: 'Pollo',
            cantidad: 6,
            frita: false,
            tipo: 'catibia' as const,
          },
          { producto_id: 'r', nombre: 'Res', cantidad: 6, frita: false, tipo: 'catibia' as const },
        ],
      }),
      pedido({
        cliente_id: 'c2',
        cliente_nombre: 'Awilda',
        unidades: 12,
        total: 550,
        saldo: 0,
        lineas: [
          {
            producto_id: 'p',
            nombre: 'Pollo',
            cantidad: 12,
            frita: false,
            tipo: 'catibia' as const,
          },
        ],
      }),
    ]
    renderConProveedores(<InicioPage />)

    const resumen = screen.getByLabelText('Resumen de lo pendiente')
    expect(resumen).toHaveTextContent('Pedidos por entregar2')
    expect(resumen).toHaveTextContent('Catibías por entregar24')
    expect(resumen).toHaveTextContent('Faltan por producir8')
    expect(resumen).toHaveTextContent('Por cobrarRD$600.00')

    const produccion = screen.getByRole('list', { name: 'Producción por sabor' })
    expect(produccion).toHaveTextContent('PolloFaltan 8')
    expect(produccion).toHaveTextContent('Requeridas 18 · Hechas 10 · 56%')
    expect(produccion).toHaveTextContent('ResCubierto')
    expect(produccion).toHaveTextContent('sobran 24 en stock')
    expect(screen.getByRole('meter', { name: 'Pollo: hechas' })).toHaveAttribute(
      'aria-valuenow',
      '10',
    )

    const filas = screen
      .getByRole('table', { name: 'Pendiente por cliente' })
      .querySelectorAll('tbody tr')
    expect([...filas].map((f) => f.querySelector('th')?.textContent)).toEqual([
      expect.stringContaining('Awilda'),
      expect.stringContaining('Karen'),
    ])
    expect(screen.getByRole('link', { name: 'Karen' })).toHaveAttribute('href', '/clientes/c1')
  })
})
