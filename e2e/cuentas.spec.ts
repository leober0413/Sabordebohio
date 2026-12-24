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

// FR-096: registro de lo hecho en Cuentas, de todas las cuentas, filtrable por acción.
test('registro de movimientos en Cuentas con filtro por acción', async ({ page }) => {
  await entrarComoDueno(page)
  const marca = Date.now()
  const nombre = `Registro ${marca}`

  await page.goto('/cuentas')
  await page.getByRole('button', { name: 'Agregar cuenta' }).click()
  await page.getByLabel('Nombre de la cuenta').fill(nombre)
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await page
    .getByRole('list', { name: 'Cuentas' })
    .getByRole('link', { name: new RegExp(nombre) })
    .click()
  await page.getByLabel('Había (RD$)').fill('1000')
  await page.getByRole('button', { name: 'Guardar saldo inicial' }).click()

  const registrar = async (clase: 'entrada' | 'salida', monto: string, nota: string) => {
    await page.goto(`/cuentas/movimiento?clase=${clase}`)
    await page.getByRole('radio', { name: nombre }).click()
    await page.getByLabel('Monto (RD$)').fill(monto)
    await page.getByLabel('Nota (opcional)').fill(nota)
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page).toHaveURL(/\/cuentas$/)
  }
  await registrar('entrada', '400', `Entra ${marca}`)
  await registrar('salida', '150', `Sale ${marca}`)
  await page.goto('/cuentas/movimiento?clase=mover')
  await page
    .getByRole('radiogroup', { name: 'De qué cuenta sale' })
    .getByRole('radio', { name: nombre })
    .click()
  await page
    .getByRole('radiogroup', { name: 'A qué cuenta va' })
    .getByRole('radio', { name: 'Efectivo' })
    .click()
  await page.getByLabel('Monto (RD$)').fill('100')
  await page.getByRole('button', { name: 'Mover dinero' }).click()
  await expect(page).toHaveURL(/\/cuentas$/)

  const registro = page.getByRole('list', { name: 'Registro de movimientos' })
  const filtro = page.getByRole('radiogroup', { name: 'Filtrar por acción' })
  const entrada = registro.getByRole('listitem').filter({ hasText: `Entra ${marca}` })
  const salida = registro.getByRole('listitem').filter({ hasText: `Sale ${marca}` })
  const mover = registro.getByRole('listitem').filter({ hasText: `Mover · ${nombre} → Efectivo` })

  // Todas: las tres, con la cuenta y quién lo hizo.
  await expect(entrada).toContainText(`${nombre} · Hoy · por Leo`)
  await expect(entrada).toContainText('+RD$400.00')
  await expect(salida).toContainText('−RD$150.00')
  await expect(mover).toContainText('RD$100.00')

  await filtro.getByRole('radio', { name: 'Entradas' }).click()
  await expect(entrada).toBeVisible()
  await expect(salida).toHaveCount(0)
  await expect(mover).toHaveCount(0)

  await filtro.getByRole('radio', { name: 'Salidas' }).click()
  await expect(salida).toBeVisible()
  await expect(entrada).toHaveCount(0)

  await filtro.getByRole('radio', { name: 'Mover' }).click()
  await expect(mover).toBeVisible()
  await expect(salida).toHaveCount(0)

  // La fila lleva a la cuenta, donde se puede anular.
  await filtro.getByRole('radio', { name: 'Todas' }).click()
  await entrada.getByRole('link').click()
  await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible()

  // Desactivarla para no estorbar a otras pruebas.
  await page.getByRole('button', { name: 'Editar' }).click()
  await page.getByRole('button', { name: 'Desactivar cuenta' }).click()
})
