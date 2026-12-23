import { expect, test, type Page } from '@playwright/test'

import { confirmar, entrarComoDueno } from './helpers.ts'

async function stockDe(page: Page, sabor: string): Promise<number> {
  await page.goto('/inventario')
  const fila = page
    .getByRole('list', { name: 'Stock por sabor' })
    .getByRole('listitem')
    .filter({ hasText: sabor })
  const texto = await fila.locator('span.tabular').innerText()
  return Number(texto)
}

// docs/testing.md · E2E 1: crear pedido de 8 → total correcto → listo → entregar → el stock baja 8.
test('pedido de 8 catibías: total, listo, entregar y el stock baja 8', async ({ page }) => {
  await entrarComoDueno(page)
  const antes = await stockDe(page, 'Pollo')

  await page.goto('/pedidos/nuevo')
  const cliente = `Cliente E2E ${Date.now()}`
  // FR-010: crear el cliente sin salir del pedido.
  await page.getByRole('button', { name: 'Nuevo cliente' }).click()
  await page.getByLabel('Nombre').fill(cliente)
  await page.getByRole('button', { name: 'Crear cliente' }).click()
  await expect(page.getByText(cliente, { exact: true })).toBeVisible()

  const mas = page.getByRole('button', { name: 'Agregar una de Pollo' })
  for (let i = 0; i < 8; i++) await mas.click()
  await expect(page.getByText('RD$367.00')).toBeVisible()
  await expect(page.getByText(/Precio de docena · 8 ×/)).toBeVisible()
  await page.getByRole('button', { name: 'Guardar pedido' }).click()

  // Vuelve a Hoy con el pedido.
  await expect(page.getByRole('heading', { name: 'Inicio', exact: true })).toBeVisible()
  const tarjeta = page.getByRole('article').filter({ hasText: cliente })
  await expect(tarjeta).toContainText('8 Pollo')
  await expect(tarjeta).toContainText('RD$367.00')

  await tarjeta.getByRole('button', { name: /^Listo/ }).click()
  await confirmar(page, 'Marcar listo')
  await expect(tarjeta.getByText('Listo', { exact: true })).toBeVisible()
  await tarjeta.getByRole('button', { name: /^Entregar/ }).click()
  await confirmar(page, 'Entregar')
  // Entregado sale de "Hoy" (FR-030).
  await expect(tarjeta).toHaveCount(0)

  expect(await stockDe(page, 'Pollo')).toBe(antes - 8)
})

test('"Deshacer" una entrega devuelve el stock (BR-006)', async ({ page }) => {
  await entrarComoDueno(page)
  const antes = await stockDe(page, 'Res')

  await page.goto('/')
  // Pedido del seed: Juan Rodríguez, 12 de res, listo.
  const tarjeta = page.getByRole('article').filter({ hasText: '12 Res' }).first()
  await tarjeta.getByRole('button', { name: /^Entregar/ }).click()
  await confirmar(page, 'Entregar')
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(page.getByText(/Se deshizo/)).toBeVisible()

  expect(await stockDe(page, 'Res')).toBe(antes)
})

test('pedidos de mañana en la lista por día (FR-033)', async ({ page }) => {
  await entrarComoDueno(page)
  await page.goto('/pedidos')
  await page.getByRole('button', { name: 'Día siguiente' }).click()
  await expect(page.getByText('Mañana', { exact: true })).toBeVisible()
  // Tarjeta en celular, fila de tabla en PC.
  await expect(
    page.getByRole('main').getByText('12 Pollo · 12 Res').filter({ visible: true }),
  ).toBeVisible()
})

// BR-013: fritas y hojuelas se cobran con su lista; las fritas salen del stock del sabor.
test('pedido con fritas y hojuelas: total por grupos y el stock baja', async ({ page }) => {
  await entrarComoDueno(page)
  const polloAntes = await stockDe(page, 'Pollo')
  const hojuelasAntes = await stockDe(page, 'Hojuelas')

  await page.goto('/pedidos/nuevo')
  const cliente = `Cliente fritas ${Date.now()}`
  await page.getByRole('button', { name: 'Nuevo cliente' }).click()
  await page.getByLabel('Nombre').fill(cliente)
  await page.getByRole('button', { name: 'Crear cliente' }).click()
  await expect(page.getByText(cliente, { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Agregar fritas' }).click()
  const frita = page.getByRole('button', { name: 'Agregar una de Pollo frita' })
  for (let i = 0; i < 6; i++) await frita.click()
  await page.getByRole('button', { name: 'Agregar 6 de Hojuelas' }).click()
  // 6 fritas 375 + 6 hojuelas 225.
  await expect(page.getByText('RD$600.00')).toBeVisible()
  await page.getByRole('button', { name: 'Guardar pedido' }).click()

  await expect(page.getByRole('heading', { name: 'Inicio', exact: true })).toBeVisible()
  const tarjeta = page.getByRole('article').filter({ hasText: cliente })
  await expect(tarjeta).toContainText('6 Pollo frita · 6 Hojuelas')
  await tarjeta.getByRole('button', { name: /^Listo/ }).click()
  await confirmar(page, 'Marcar listo')
  await expect(tarjeta.getByText('Listo', { exact: true })).toBeVisible()
  await tarjeta.getByRole('button', { name: /^Entregar/ }).click()
  await confirmar(page, 'Entregar')
  await expect(tarjeta).toHaveCount(0)

  expect(await stockDe(page, 'Pollo')).toBe(polloAntes - 6)
  expect(await stockDe(page, 'Hojuelas')).toBe(hojuelasAntes - 6)
})

// DEC-011: en la pantalla de Pedidos (tarjeta en celular, tabla en PC), listo y
// entregar piden confirmación; "Volver" no cambia nada.
test('en Pedidos, marcar listo y entregar piden confirmación', async ({ page }) => {
  await entrarComoDueno(page)
  await page.goto('/pedidos/nuevo')
  const cliente = `Cliente lista ${Date.now()}`
  await page.getByRole('button', { name: 'Nuevo cliente' }).click()
  await page.getByLabel('Nombre').fill(cliente)
  await page.getByRole('button', { name: 'Crear cliente' }).click()
  await expect(page.getByText(cliente, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Agregar una de Queso' }).click()
  await page.getByRole('button', { name: 'Guardar pedido' }).click()
  await expect(page.getByRole('heading', { name: 'Inicio', exact: true })).toBeVisible()

  await page.goto('/pedidos')
  const boton = (accion: string) =>
    page.getByRole('button', { name: `${accion}: pedido de ${cliente}` }).filter({ visible: true })
  const dialogo = page.getByRole('alertdialog')

  await boton('Listo').click()
  await expect(dialogo).toContainText(`¿Marcar listo el pedido de ${cliente}?`)
  await dialogo.getByRole('button', { name: 'Volver' }).click()
  await expect(dialogo).toHaveCount(0)
  await expect(boton('Listo')).toBeVisible()

  await boton('Listo').click()
  await confirmar(page, 'Marcar listo')
  await boton('Entregar').click()
  await expect(dialogo).toContainText('Queda debiendo RD$50.00 (fiado).')
  await confirmar(page, 'Entregar')
  await expect(boton('Entregar')).toHaveCount(0)
})
