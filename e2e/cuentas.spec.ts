import { expect, test, type Page } from '@playwright/test'

import { entrarComoDueno } from './helpers.ts'

// Finanzas F1 · Cuentas y saldos (FR-090 a FR-095, BR-014, BR-015).
// Cada corrida crea su propia cuenta para no depender de lo que hicieron otras.

function saldoDe(page: Page) {
  return page.getByText('Saldo', { exact: true }).locator('xpath=following-sibling::p[1]')
}

test('cuenta nueva: saldo inicial, entrada, retiro, mover, gasto y cuadre', async ({ page }) => {
  await entrarComoDueno(page)
  const nombre = `E2E ${Date.now()}`

  // FR-090: crear la cuenta.
  await page.goto('/cuentas')
  await page.getByRole('button', { name: 'Agregar cuenta' }).click()
  await page.getByLabel('Nombre de la cuenta').fill(nombre)
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  const fila = page
    .getByRole('list', { name: 'Cuentas' })
    .getByRole('link', { name: new RegExp(nombre) })
  await expect(fila).toContainText('Falta el saldo inicial')

  // FR-091: saldo inicial.
  await fila.click()
  await page.getByLabel('Había (RD$)').fill('1000')
  await page.getByRole('button', { name: 'Guardar saldo inicial' }).click()
  const saldo = saldoDe(page)
  await expect(saldo).toHaveText('RD$1,000.00')

  // FR-092: una entrada a esta cuenta.
  await page.goto('/cuentas/movimiento?clase=entrada')
  await page.getByRole('radio', { name: nombre }).click()
  await page.getByLabel('Monto (RD$)').fill('500')
  await page.getByLabel('Nota (opcional)').fill('Préstamo E2E')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page).toHaveURL(/\/cuentas$/)
  await expect(fila).toContainText('RD$1,500.00')

  // FR-093, BR-015: retiro de un dueño.
  await page.goto('/cuentas/movimiento?clase=salida')
  await page.getByRole('radio', { name: 'Retiro de dueño' }).click()
  await page.getByRole('radio', { name: nombre }).click()
  await page.getByLabel('Monto (RD$)').fill('200')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(fila).toContainText('RD$1,300.00')

  // FR-094: mover RD$300 al efectivo.
  await page.goto('/cuentas/movimiento?clase=mover')
  await page
    .getByRole('radiogroup', { name: 'De qué cuenta sale' })
    .getByRole('radio', { name: nombre })
    .click()
  await page
    .getByRole('radiogroup', { name: 'A qué cuenta va' })
    .getByRole('radio', { name: 'Efectivo' })
    .click()
  await page.getByLabel('Monto (RD$)').fill('300')
  await page.getByRole('button', { name: 'Mover dinero' }).click()
  await expect(fila).toContainText('RD$1,000.00')

  // Un gasto pagado con esta cuenta la baja.
  await page.goto('/gastos/nuevo')
  await page.getByLabel('Monto (RD$)').fill('100')
  await page.getByLabel('Categoría').selectOption({ label: 'Gas' })
  await page.getByRole('radio', { name: nombre }).click()
  await page.getByRole('button', { name: 'Registrar gasto' }).click()
  await expect(page.getByRole('list', { name: 'Gastos' })).toContainText(nombre)

  // FR-095: cuadrar con lo que hay de verdad.
  await page.goto('/cuentas')
  await expect(fila).toContainText('RD$900.00')
  await fila.click()
  await page.getByRole('button', { name: 'Cuadrar' }).click()
  await page.getByLabel('¿Cuánto hay de verdad? (RD$)').fill('850')
  await expect(page.getByText('Faltan RD$50.00')).toBeVisible()
  await page.getByRole('button', { name: 'Cuadrar' }).last().click()
  await expect(saldo).toHaveText('RD$850.00')

  // Los movimientos, del más nuevo al más viejo.
  const movimientos = page.getByRole('list', { name: 'Movimientos' })
  await expect(movimientos.getByRole('listitem')).toHaveCount(5)
  await expect(movimientos.getByRole('listitem').first()).toContainText('Cuadre')
  await expect(movimientos).toContainText('Préstamo E2E')
  await expect(movimientos).toContainText('Retiro')

  // Anular la entrada: el saldo baja RD$500.
  await movimientos
    .getByRole('listitem')
    .filter({ hasText: 'Préstamo E2E' })
    .getByRole('button', { name: 'Anular' })
    .click()
  await expect(saldo).toHaveText('RD$350.00')

  // Desactivarla: ya no aparece para cobrar (y no estorba a otras pruebas).
  await page.getByRole('button', { name: 'Editar' }).click()
  await page.getByRole('button', { name: 'Desactivar cuenta' }).click()
  await page.goto('/gastos/nuevo')
  await expect(page.getByRole('radio', { name: 'Efectivo' })).toBeVisible()
  await expect(page.getByRole('radio', { name: nombre })).toHaveCount(0)
})
