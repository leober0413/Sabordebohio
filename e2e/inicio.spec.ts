import { expect, test } from '@playwright/test'

import { entrarComoDueno } from './helpers.ts'

// FR-034: el inicio resume lo que falta entregar, por sabor y por cliente.
test('el inicio muestra producción por sabor y lo pendiente por cliente', async ({ page }) => {
  await entrarComoDueno(page)

  await expect(page.getByLabel('Resumen de lo pendiente')).toContainText('Pedidos por entregar')
  const produccion = page.getByRole('list', { name: 'Producción por sabor' })
  await expect(produccion).toBeVisible()
  await expect(produccion.getByRole('meter').first()).toBeVisible()
  await expect(produccion).toContainText('Requeridas')

  // Pedido del seed: Juan Rodríguez, 12 de res, listo.
  const tabla = page.getByRole('table', { name: 'Pendiente por cliente' })
  await tabla.getByRole('link', { name: 'Juan Rodríguez' }).click()
  await expect(page).toHaveURL(/\/clientes\/[0-9a-f-]{36}$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Juan Rodríguez' })).toBeVisible()
})
