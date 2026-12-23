import { expect, test } from '@playwright/test'

import { confirmar, entrarComoDueno } from './helpers.ts'

// docs/testing.md · E2E 2: cliente con dos pedidos fiados → abono → se aplica al más viejo primero.
// Seed: Pedro Gómez debe RD$200 (4 pollo, hace 6 días) y RD$275 (6 res, hace 2 días).
test('abono sin elegir pedido salda primero el más viejo (FR-043, DEC-003)', async ({ page }) => {
  await entrarComoDueno(page)
  await page.goto('/fiado')
  const fila = page
    .getByRole('list', { name: 'Clientes con fiado' })
    .getByRole('link')
    .filter({ hasText: 'Pedro Gómez' })
  await expect(fila).toContainText('RD$475.00')
  await expect(fila).toContainText('2 pedidos')
  await fila.click()

  await page.getByLabel('Monto (RD$)').fill('250')
  await page.getByRole('button', { name: 'Registrar abono' }).click()
  await expect(page.getByText('Abono de RD$250.00 registrado')).toBeVisible()

  // El viejo (RD$200) queda pagado y el nuevo debe RD$225.
  const viejo = page.getByRole('article').filter({ hasText: '4 Pollo' })
  const nuevo = page.getByRole('article').filter({ hasText: '6 Res' })
  await expect(viejo).toContainText('Pagado')
  await expect(nuevo).toContainText('debe RD$225.00')

  // Deshacer el abono devuelve los saldos (deja la base como estaba).
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(nuevo).not.toContainText('debe RD$225.00')
  await expect(viejo).toContainText('Por cobrar')
})

test('pedido "Pagado" al crear y cobro al entregar (FR-041)', async ({ page }) => {
  await entrarComoDueno(page)
  await page.goto('/pedidos/nuevo')
  await page.getByPlaceholder('Buscar por nombre o teléfono').fill('Ana')
  await page.getByRole('button', { name: /Ana Martínez/ }).click()
  await page.getByRole('button', { name: 'Agregar una de Queso' }).click()
  await page.getByRole('button', { name: 'Agregar una de Queso' }).click()
  await page.getByRole('radio', { name: 'Pagado' }).click()
  await page.getByRole('button', { name: 'Guardar pedido' }).click()

  // El más nuevo va último (sin hora, por orden de creación); las corridas de
  // celular y PC crean un pedido cada una.
  const tarjeta = page
    .getByRole('article')
    .filter({ hasText: '2 Queso' })
    .filter({ hasText: 'Ana Martínez' })
    .last()
  await expect(tarjeta).toContainText('Pagado')

  // Otro pedido por cobrar: se cobra al entregar desde el detalle.
  await page.goto('/pedidos/nuevo')
  await page.getByPlaceholder('Buscar por nombre o teléfono').fill('Ana')
  await page.getByRole('button', { name: /Ana Martínez/ }).click()
  await page.getByRole('button', { name: 'Agregar una de Res' }).click()
  await page.getByRole('button', { name: 'Guardar pedido' }).click()
  const porCobrar = page
    .getByRole('article')
    .filter({ hasText: '1 Res' })
    .filter({ hasText: 'Ana Martínez' })
    .last()
  await expect(porCobrar).toContainText('Por cobrar')
  await porCobrar.getByRole('link').click()

  // FR-090: se elige la cuenta donde entra el cobro.
  await page.getByRole('radio', { name: 'Banreservas' }).click()
  await page.getByRole('button', { name: 'Entregar y cobrar RD$50.00' }).click()
  // La ventana dice cuánto se cobra y dónde (docs/ui-ux.md §1.6).
  await expect(page.getByRole('alertdialog')).toContainText('Se cobran RD$50.00 en Banreservas.')
  await confirmar(page, 'Entregar y cobrar')
  await expect(page.getByRole('list', { name: 'Pagos registrados' })).toContainText('Banreservas')
})

// docs/ui-ux.md §1.6: registrar un pago pide confirmación; "Volver" no cobra nada.
test('cobrar desde el pedido pide confirmación y mantiene "Deshacer"', async ({ page }) => {
  await entrarComoDueno(page)
  await page.goto('/pedidos/nuevo')
  await page.getByPlaceholder('Buscar por nombre o teléfono').fill('Ana')
  await page.getByRole('button', { name: /Ana Martínez/ }).click()
  await page.getByRole('button', { name: 'Agregar una de Pollo' }).click()
  await page.getByRole('button', { name: 'Guardar pedido' }).click()
  await page
    .getByRole('article')
    .filter({ hasText: '1 Pollo' })
    .filter({ hasText: 'Ana Martínez' })
    .last()
    .getByRole('link')
    .click()

  const pagos = page.getByRole('list', { name: 'Pagos registrados' })
  await page.getByRole('button', { name: 'Popular', exact: true }).click()
  const dialogo = page.getByRole('alertdialog')
  await expect(dialogo).toContainText('¿Cobrar RD$50.00 en Popular?')
  await expect(dialogo).toContainText('Con esto queda pagado.')
  await dialogo.getByRole('button', { name: 'Volver' }).click()
  await expect(dialogo).toHaveCount(0)
  await expect(pagos).toHaveCount(0)

  await page.getByRole('button', { name: 'Popular', exact: true }).click()
  await confirmar(page, 'Cobrar')
  await expect(pagos).toContainText('Popular')
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(pagos).toContainText('anulado')
})
