/**
 * BR-012, BR-013 · Precio por cantidad, por grupo (crudas, fritas, hojuelas). Réplica de `calcular_precio` (SQL) solo para
 * mostrar el total en vivo: el valor que se guarda siempre lo calcula el
 * servidor. Los dos pasan la misma tabla de casos (docs/testing.md).
 *
 * Se calcula en centavos con enteros para que el redondeo coincida exactamente
 * con `numeric` de Postgres (mitades hacia arriba).
 */

export type Tarifa = 'suelta' | 'docena'

/** Grupos de precio: cada uno tiene su lista y se cobra aparte (BR-013). */
export type Grupo = 'cruda' | 'frita' | 'hojuela'

export const GRUPOS: readonly Grupo[] = ['cruda', 'frita', 'hojuela']

/** Cómo se nombran las unidades de cada grupo en los mensajes ("6 fritas"). */
export const UNIDADES_GRUPO: Record<Grupo, string> = {
  cruda: 'catibías',
  frita: 'fritas',
  hojuela: 'hojuelas',
}

export interface ConfigPrecios {
  precioSuelta: number | null
  precioDocena: number
  minimoDocena: number
  redondeo: number
  /** Solo se vende en múltiplos de este número (hojuelas: 6). Por defecto 1. */
  multiplo?: number
}

export type ResultadoPrecio =
  | {
      ok: true
      subtotal: number
      tarifa: Tarifa
      /** Precio por catibía que se aplicó (FR-004), con 2 decimales. */
      precioUnitario: number
      /** Cuánto se ahorra frente al precio suelta; 0 si no aplica. */
      ahorro: number
    }
  | { ok: false; error: string }

const aCentavos = (pesos: number) => Math.round(pesos * 100)

export function calcularPrecio(
  unidades: number,
  cfg: ConfigPrecios,
  grupo: Grupo = 'cruda',
): ResultadoPrecio {
  if (!Number.isInteger(unidades) || unidades < 1) {
    return { ok: false, error: 'El pedido debe tener al menos una catibía.' }
  }

  const que = UNIDADES_GRUPO[grupo]
  const multiplo = cfg.multiplo ?? 1
  if (unidades % multiplo !== 0) {
    return {
      ok: false,
      error: `Las ${que} se venden de ${multiplo} en ${multiplo}: ${unidades} no se puede.`,
    }
  }

  const sueltaCts = cfg.precioSuelta === null ? null : aCentavos(cfg.precioSuelta)

  if (unidades < cfg.minimoDocena) {
    if (sueltaCts === null) {
      return {
        ok: false,
        error: `Configura el precio suelta en Ajustes para vender menos de ${cfg.minimoDocena} ${que}.`,
      }
    }
    return {
      ok: true,
      subtotal: (unidades * sueltaCts) / 100,
      tarifa: 'suelta',
      precioUnitario: sueltaCts / 100,
      ahorro: 0,
    }
  }

  // round((n × docena / 12) / redondeo) × redondeo, con mitades hacia arriba.
  const numerador = unidades * aCentavos(cfg.precioDocena)
  const denominador = 12 * cfg.redondeo * 100
  const pasos = Math.floor((2 * numerador + denominador) / (2 * denominador))
  const subtotal = pasos * cfg.redondeo
  const ahorro = sueltaCts === null ? 0 : Math.max(0, (unidades * sueltaCts) / 100 - subtotal)

  return {
    ok: true,
    subtotal,
    tarifa: 'docena',
    precioUnitario: Math.round(aCentavos(cfg.precioDocena) / 12) / 100,
    ahorro,
  }
}

export interface PrecioGrupo {
  grupo: Grupo
  unidades: number
  resultado: ResultadoPrecio
}

export type ResultadoPedido =
  | { ok: true; subtotal: number; grupos: PrecioGrupo[] }
  | { ok: false; error: string; grupos: PrecioGrupo[] }

/**
 * Precio de un pedido: cada grupo con su lista y se suman (BR-002, BR-013).
 * Igual que `privado.cotizar` en SQL. Los grupos sin unidades no cuentan.
 */
export function cotizarPedido(
  unidades: Partial<Record<Grupo, number>>,
  listas: Record<Grupo, ConfigPrecios>,
): ResultadoPedido {
  const grupos = GRUPOS.filter((g) => (unidades[g] ?? 0) > 0).map((g) => ({
    grupo: g,
    unidades: unidades[g] ?? 0,
    resultado: calcularPrecio(unidades[g] ?? 0, listas[g], g),
  }))
  if (grupos.length === 0) {
    return { ok: false, error: 'El pedido debe tener al menos una catibía.', grupos }
  }
  const error = grupos.find((g) => !g.resultado.ok)
  if (error && !error.resultado.ok) return { ok: false, error: error.resultado.error, grupos }
  const centavos = grupos.reduce(
    (a, g) => a + (g.resultado.ok ? aCentavos(g.resultado.subtotal) : 0),
    0,
  )
  return { ok: true, subtotal: centavos / 100, grupos }
}
