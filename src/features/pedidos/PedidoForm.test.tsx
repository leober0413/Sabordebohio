import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { ListasPrecios, Producto } from '@/features/ajustes/queries'
import { PedidoForm } from '@/features/pedidos/PedidoForm'
import { renderConProveedores } from '@/test/utils'

vi.mock('@/features/clientes/queries', () => ({
  useCliente: () => ({ data: { id: 'c1', nombre: 'María Pérez', telefono: null } }),
  useBuscarClientes: () => ({ data: [] }),
  useCrearCliente: () => ({ mutate: vi.fn(), isPending: false }),
}))

// FR-090: las cuentas donde puede entrar el pago.
vi.mock('@/features/cuentas/queries', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/cuentas/queries')>()),
  useCuentas: () => ({
    data: [
      { id: 'ef', nombre: 'Efectivo', tipo: 'efectivo', activo: true },
      { id: 'br', nombre: 'Banreservas', tipo: 'banco', activo: true },
      { id: 'po', nombre: 'Popular', tipo: 'banco', activo: true },
    ],
  }),
}))

const lista = { minimo_docena: 6, redondeo: 1, actualizado_en: '', actualizado_por: null }
const listas: ListasPrecios = {
  cruda: { ...lista, id: 1, grupo: 'cruda', precio_suelta: 50, precio_docena: 550, multiplo: 1 },
  frita: { ...lista, id: 2, grupo: 'frita', precio_suelta: 65, precio_docena: 750, multiplo: 1 },
  hojuela: {
    ...lista,
    id: 3,
    grupo: 'hojuela',
    precio_suelta: null,
    precio_docena: 450,
    multiplo: 6,
  },
}
const productos = [
  { id: 'pollo', nombre: 'Pollo', activo: true, orden: 1, tipo: 'catibia' },
  { id: 'queso', nombre: 'Queso', activo: true, orden: 2, tipo: 'catibia' },
  { id: 'hojuelas', nombre: 'Hojuelas', activo: true, orden: 3, tipo: 'hojuela' },
] as Producto[]

function renderForm(onGuardar = vi.fn(), conPago = false) {
  renderConProveedores(
    <PedidoForm
      productos={productos}
      listas={listas}
      valoresIniciales={{ clienteId: 'c1' }}
      textoGuardar="Guardar pedido"
      guardando={false}
      conPago={conPago}
      onGuardar={onGuardar}
    />,
  )
  return onGuardar
}

// docs/testing.md §3: formulario "Nuevo pedido".
describe('PedidoForm', () => {
  it('Guardar está deshabilitado sin catibías', () => {
    renderForm()
    expect(screen.getByRole('button', { name: 'Guardar pedido' })).toBeDisabled()
    expect(screen.getByText('Sin catibías')).toBeInTheDocument()
  })

  it('− / + actualiza cantidades y total, y la tarifa cambia en 6', async () => {
    const user = userEvent.setup()
    renderForm()
    const masPollo = screen.getByRole('button', { name: 'Agregar una de Pollo' })

    for (let i = 0; i < 5; i++) await user.click(masPollo)
    expect(screen.getByRole('textbox', { name: 'Cantidad de Pollo' })).toHaveValue('5')
    expect(screen.getByText('RD$250.00')).toBeInTheDocument()
    expect(screen.getByText(/Precio suelta · 5 ×/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Agregar una de Queso' }))
    expect(screen.getByText('RD$275.00')).toBeInTheDocument()
    expect(screen.getByText(/Precio de docena · 6 ×/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Quitar una de Queso' }))
    expect(screen.getByText('RD$250.00')).toBeInTheDocument()
  })

  it('+12 suma una docena de un toque y dice cuántas docenas van', async () => {
    const user = userEvent.setup()
    const onGuardar = renderForm()
    await user.click(screen.getByRole('button', { name: 'Agregar una docena de Pollo' }))
    expect(screen.getByRole('textbox', { name: 'Cantidad de Pollo' })).toHaveValue('12')
    expect(screen.getByText('1 docena')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Agregar una docena de Pollo' }))
    await user.click(screen.getByRole('button', { name: 'Agregar una de Pollo' }))
    expect(screen.getByText('2 docenas y 1')).toBeInTheDocument()
    expect(screen.getByText(/Precio de docena · 25 ×/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Guardar pedido' }))
    await waitFor(() =>
      expect(onGuardar).toHaveBeenCalledWith(
        expect.objectContaining({ lineas: [{ producto_id: 'pollo', cantidad: 25, frita: false }] }),
      ),
    )
  })

  it('envía las líneas, hoy por defecto y el envío solo con delivery', async () => {
    const user = userEvent.setup()
    const onGuardar = renderForm()
    for (let i = 0; i < 8; i++)
      await user.click(screen.getByRole('button', { name: 'Agregar una de Pollo' }))
    await user.click(screen.getByRole('radio', { name: 'Delivery' }))
    await user.type(screen.getByLabelText('Costo de envío (RD$)'), '100')
    expect(screen.getByText('RD$467.00')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Guardar pedido' }))
    await waitFor(() =>
      expect(onGuardar).toHaveBeenCalledWith(
        expect.objectContaining({
          clienteId: 'c1',
          lineas: [{ producto_id: 'pollo', cantidad: 8, frita: false }],
          tipoEntrega: 'delivery',
          costoEnvio: 100,
          horaEntrega: null,
        }),
      ),
    )
  })

  it('"Pagado" envía el pago por todo el saldo; "Por cobrar" no envía pago (FR-041)', async () => {
    const user = userEvent.setup()
    const onGuardar = renderForm(vi.fn(), true)
    await user.click(screen.getByRole('button', { name: 'Agregar una de Pollo' }))
    expect(screen.getByRole('radio', { name: 'Por cobrar' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    await user.click(screen.getByRole('radio', { name: 'Pagado' }))
    // Sin elegir, la cuenta marcada es la de efectivo.
    expect(screen.getByRole('radio', { name: 'Efectivo' })).toHaveAttribute('aria-checked', 'true')
    await user.click(screen.getByRole('radio', { name: 'Popular' }))
    await user.click(screen.getByRole('button', { name: 'Guardar pedido' }))
    await waitFor(() =>
      expect(onGuardar).toHaveBeenCalledWith(
        expect.objectContaining({
          pago: { metodo: 'transferencia', cuenta_id: 'po', monto: null },
        }),
      ),
    )
  })

  it('"Parcial" exige el monto', async () => {
    const user = userEvent.setup()
    const onGuardar = renderForm(vi.fn(), true)
    await user.click(screen.getByRole('button', { name: 'Agregar una de Pollo' }))
    await user.click(screen.getByRole('radio', { name: 'Parcial' }))
    await user.click(screen.getByRole('button', { name: 'Guardar pedido' }))
    expect(await screen.findByText('Escribe cuánto pagó, por ejemplo 200.')).toBeInTheDocument()
    expect(onGuardar).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText('Cuánto pagó (RD$)'), '20')
    await user.click(screen.getByRole('button', { name: 'Guardar pedido' }))
    await waitFor(() =>
      expect(onGuardar).toHaveBeenCalledWith(
        expect.objectContaining({ pago: { metodo: 'efectivo', monto: 20 } }),
      ),
    )
  })

  it('fritas y hojuelas se cobran aparte y se envían como líneas (BR-013)', async () => {
    const user = userEvent.setup()
    const onGuardar = renderForm()
    expect(screen.queryByRole('button', { name: 'Agregar una de Pollo frita' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Agregar una docena de Pollo' }))
    await user.click(screen.getByRole('button', { name: 'Agregar fritas' }))
    for (let i = 0; i < 6; i++)
      await user.click(screen.getByRole('button', { name: 'Agregar una de Pollo frita' }))
    await user.click(screen.getByRole('button', { name: 'Agregar 6 de Hojuelas' }))

    // 12 crudas 550 + 6 fritas 375 + 6 hojuelas 225.
    expect(screen.getByText('RD$1,150.00')).toBeInTheDocument()
    expect(
      screen.getByText(/12 crudas RD\$550.00 · 6 fritas RD\$375.00 · 6 hojuelas/),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Guardar pedido' }))
    await waitFor(() =>
      expect(onGuardar).toHaveBeenCalledWith(
        expect.objectContaining({
          lineas: [
            { producto_id: 'pollo', cantidad: 12, frita: false },
            { producto_id: 'hojuelas', cantidad: 6, frita: false },
            { producto_id: 'pollo', cantidad: 6, frita: true },
          ],
        }),
      ),
    )
  })

  it('las hojuelas que no van de 6 en 6 no se pueden guardar', async () => {
    const user = userEvent.setup()
    renderForm()
    const cantidad = screen.getByRole('textbox', { name: 'Cantidad de Hojuelas' })
    await user.clear(cantidad)
    await user.type(cantidad, '8')
    expect(screen.getByText('Las hojuelas se venden de 6 en 6: 8 no se puede.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar pedido' })).toBeDisabled()
  })
})
