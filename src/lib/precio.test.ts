import { describe, expect, it } from 'vitest'

import { calcularPrecio, cotizarPedido, type ConfigPrecios, type Grupo } from '@/lib/precio'

// Misma tabla que supabase/tests/01_calcular_precio.test.sql (docs/testing.md).
// Si cambias un caso aquí, cámbialo también allí.
const base: ConfigPrecios = { precioSuelta: 50, precioDocena: 550, minimoDocena: 6, redondeo: 1 }

const casos: Array<{ unidades: number; cfg?: Partial<ConfigPrecios>; esperado: number }> = [
  { unidades: 1, esperado: 50 },
  { unidades: 5, esperado: 250 },
  { unidades: 6, esperado: 275 },
  { unidades: 7, esperado: 321 },
  { unidades: 8, esperado: 367 },
  { unidades: 9, esperado: 413 },
  { unidades: 12, esperado: 550 },
  { unidades: 18, esperado: 825 },
  { unidades: 24, esperado: 1100 },
  { unidades: 8, cfg: { redondeo: 5 }, esperado: 365 },
  { unidades: 8, cfg: { redondeo: 10 }, esperado: 370 },
  { unidades: 6, cfg: { precioSuelta: null }, esperado: 275 },
  { unidades: 4, cfg: { minimoDocena: 4 }, esperado: 183 },
]

describe('calcularPrecio (BR-012)', () => {
  it.each(casos)('$unidades catibías $cfg → RD$$esperado', ({ unidades, cfg, esperado }) => {
    const r = calcularPrecio(unidades, { ...base, ...cfg })
    expect(r).toMatchObject({ ok: true, subtotal: esperado })
  })

  it('usa tarifa suelta bajo el mínimo y docena desde el mínimo', () => {
    expect(calcularPrecio(5, base)).toMatchObject({ tarifa: 'suelta' })
    expect(calcularPrecio(6, base)).toMatchObject({ tarifa: 'docena' })
  })

  it('0 catibías es un error', () => {
    expect(calcularPrecio(0, base)).toEqual({
      ok: false,
      error: 'El pedido debe tener al menos una catibía.',
    })
  })

  it('pide configurar el precio suelta si falta y hay menos del mínimo', () => {
    expect(calcularPrecio(3, { ...base, precioSuelta: null })).toEqual({
      ok: false,
      error: 'Configura el precio suelta en Ajustes para vender menos de 6 catibías.',
    })
  })

  it('muestra el precio unitario y el ahorro (FR-004)', () => {
    expect(calcularPrecio(8, base)).toMatchObject({ precioUnitario: 45.83, ahorro: 33 })
  })
})

// Misma tabla que supabase/tests/10_hojuelas_fritas.test.sql (BR-013).
const listas: Record<Grupo, ConfigPrecios> = {
  cruda: base,
  frita: { precioSuelta: 65, precioDocena: 750, minimoDocena: 6, redondeo: 1 },
  hojuela: { precioSuelta: null, precioDocena: 450, minimoDocena: 6, redondeo: 1, multiplo: 6 },
}

describe('calcularPrecio por grupo (BR-013)', () => {
  const casos: Array<{ grupo: Grupo; unidades: number; esperado: number }> = [
    { grupo: 'frita', unidades: 1, esperado: 65 },
    { grupo: 'frita', unidades: 5, esperado: 325 },
    { grupo: 'frita', unidades: 6, esperado: 375 },
    { grupo: 'frita', unidades: 7, esperado: 438 },
    { grupo: 'frita', unidades: 12, esperado: 750 },
    { grupo: 'hojuela', unidades: 6, esperado: 225 },
    { grupo: 'hojuela', unidades: 12, esperado: 450 },
    { grupo: 'hojuela', unidades: 18, esperado: 675 },
  ]

  it.each(casos)('$unidades $grupo → RD$$esperado', ({ grupo, unidades, esperado }) => {
    expect(calcularPrecio(unidades, listas[grupo], grupo)).toMatchObject({
      ok: true,
      subtotal: esperado,
    })
  })

  it('las hojuelas solo van de 6 en 6', () => {
    expect(calcularPrecio(3, listas.hojuela, 'hojuela')).toEqual({
      ok: false,
      error: 'Las hojuelas se venden de 6 en 6: 3 no se puede.',
    })
    expect(calcularPrecio(8, listas.hojuela, 'hojuela')).toEqual({
      ok: false,
      error: 'Las hojuelas se venden de 6 en 6: 8 no se puede.',
    })
  })
})

describe('cotizarPedido (BR-002, BR-013)', () => {
  it('cada grupo se cobra por separado y se suman', () => {
    expect(cotizarPedido({ cruda: 6, frita: 6, hojuela: 6 }, listas)).toMatchObject({
      ok: true,
      subtotal: 875,
    })
    expect(cotizarPedido({ cruda: 4, frita: 2 }, listas)).toMatchObject({ ok: true, subtotal: 330 })
    expect(cotizarPedido({ frita: 12, hojuela: 12 }, listas)).toMatchObject({
      ok: true,
      subtotal: 1200,
    })
  })

  it('devuelve el primer error de un grupo', () => {
    expect(cotizarPedido({ cruda: 6, hojuela: 9 }, listas)).toMatchObject({
      ok: false,
      error: 'Las hojuelas se venden de 6 en 6: 9 no se puede.',
    })
  })

  it('sin unidades es un error', () => {
    expect(cotizarPedido({}, listas)).toMatchObject({ ok: false })
  })
})
