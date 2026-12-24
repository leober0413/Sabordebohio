import type { MovimientoCuenta, TipoMovCuenta } from '@/features/cuentas/queries'

/**
 * Registro de Cuentas (FR-096): lo que se hizo con Entrada, Salida, Mover y
 * Cuadrar, de todas las cuentas, para revisarlo y auditarlo.
 */

/** Filtro por acción, como los botones de Cuentas. */
export type AccionRegistro = 'todas' | 'entrada' | 'salida' | 'mover' | 'cuadre'

export const ACCIONES_REGISTRO: ReadonlyArray<{ value: AccionRegistro; label: string }> = [
  { value: 'todas', label: 'Todas' },
  { value: 'entrada', label: 'Entradas' },
  { value: 'salida', label: 'Salidas' },
  { value: 'mover', label: 'Mover' },
  { value: 'cuadre', label: 'Cuadres' },
]

/** Un aporte de dueño se registra con "Entrada" y un retiro con "Salida" (BR-015). */
const ACCION_DE: Record<TipoMovCuenta, Exclude<AccionRegistro, 'todas'>> = {
  entrada: 'entrada',
  aporte: 'entrada',
  salida: 'salida',
  retiro: 'salida',
  transferencia: 'mover',
  ajuste: 'cuadre',
}

export interface FilaRegistro {
  clave: string
  tipo: TipoMovCuenta
  accion: Exclude<AccionRegistro, 'todas'>
  fecha: string
  creado_en: string
  /** Con signo: + entra, − sale. En "Mover", lo que se movió (positivo). */
  monto: number
  /** La cuenta del movimiento; en "Mover", la de origen. */
  cuentaId: string
  /** Solo en "Mover": la cuenta a la que llegó el dinero. */
  destinoId: string | null
  detalle: string | null
  duenoId: string | null
  creadoPor: string | null
  anulado: boolean
}

/**
 * Convierte los movimientos de la vista en filas del registro. Una
 * transferencia tiene dos patas (sale de una cuenta y entra en otra): se
 * muestran juntas en una sola fila "Origen → Destino".
 */
export function filasRegistro(movimientos: MovimientoCuenta[]): FilaRegistro[] {
  const filas: FilaRegistro[] = []
  const transferencias = new Map<string, FilaRegistro>()

  for (const m of movimientos) {
    const tipo = m.origen as TipoMovCuenta
    if (!(tipo in ACCION_DE)) continue

    if (tipo === 'transferencia' && m.transferencia_id) {
      let fila = transferencias.get(m.transferencia_id)
      if (!fila) {
        fila = {
          clave: `transferencia-${m.transferencia_id}`,
          tipo,
          accion: 'mover',
          fecha: m.fecha,
          creado_en: m.creado_en,
          monto: Math.abs(m.monto),
          cuentaId: m.cuenta_id,
          destinoId: null,
          detalle: m.detalle,
          duenoId: null,
          creadoPor: m.creado_por,
          anulado: !!m.anulado_en,
        }
        transferencias.set(m.transferencia_id, fila)
        filas.push(fila)
      }
      if (m.monto < 0) fila.cuentaId = m.cuenta_id
      else fila.destinoId = m.cuenta_id
      continue
    }

    filas.push({
      clave: `${tipo}-${m.id}`,
      tipo,
      accion: ACCION_DE[tipo],
      fecha: m.fecha,
      creado_en: m.creado_en,
      monto: m.monto,
      cuentaId: m.cuenta_id,
      destinoId: null,
      detalle: m.detalle,
      duenoId: m.dueno_id,
      creadoPor: m.creado_por,
      anulado: !!m.anulado_en,
    })
  }
  return filas
}

export function filtrarRegistro(filas: FilaRegistro[], accion: AccionRegistro): FilaRegistro[] {
  return accion === 'todas' ? filas : filas.filter((f) => f.accion === accion)
}

/** Totales de lo que se ve, sin contar los anulados ni "Mover" (no cambia el total). */
export function totalesRegistro(filas: FilaRegistro[]): { entra: number; sale: number } {
  let entra = 0
  let sale = 0
  for (const f of filas) {
    if (f.anulado || f.accion === 'mover') continue
    if (f.monto > 0) entra += f.monto
    else sale -= f.monto
  }
  return { entra: Math.round(entra * 100) / 100, sale: Math.round(sale * 100) / 100 }
}
