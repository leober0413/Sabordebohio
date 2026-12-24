import { describe, expect, it } from 'vitest'

import type { MovimientoCuenta } from '@/features/cuentas/queries'
import { filasRegistro, filtrarRegistro, totalesRegistro } from '@/features/cuentas/registro'

let n = 0
const mov = (m: Partial<MovimientoCuenta>): MovimientoCuenta => ({
  origen: 'entrada',
  id: `m${++n}`,
  cuenta_id: 'ef',
  fecha: '2026-12-20',
  monto: 100,
  detalle: null,
  pedido_id: null,
  cliente_id: null,
  dueno_id: null,
  transferencia_id: null,
  anulado_en: null,
  creado_en: '2026-12-20T10:00:00Z',
  creado_por: 'leo',
  ...m,
})

const movimientos = [
  mov({ origen: 'entrada', monto: 500, detalle: 'Préstamo' }),
  mov({ origen: 'aporte', monto: 1000, dueno_id: 'maria' }),
  mov({ origen: 'salida', monto: -200, cuenta_id: 'br' }),
  mov({ origen: 'retiro', monto: -300, dueno_id: 'leo' }),
  // Una transferencia: sale de Efectivo y entra en Banreservas.
  mov({ origen: 'transferencia', monto: -400, cuenta_id: 'ef', transferencia_id: 't1' }),
  mov({ origen: 'transferencia', monto: 400, cuenta_id: 'br', transferencia_id: 't1' }),
  mov({ origen: 'ajuste', monto: -25, detalle: 'Cuadre' }),
  mov({ origen: 'salida', monto: -50, anulado_en: '2026-12-21T00:00:00Z' }),
  // Los cobros y gastos no van en el registro de Cuentas.
  mov({ origen: 'cobro', monto: 275 }),
  mov({ origen: 'gasto', monto: -90 }),
]

describe('registro de Cuentas (FR-096)', () => {
  it('une las dos patas de "Mover" en una fila de origen a destino', () => {
    const filas = filasRegistro(movimientos)
    expect(filas).toHaveLength(7)
    const mover = filas.filter((f) => f.accion === 'mover')
    expect(mover).toEqual([
      expect.objectContaining({ cuentaId: 'ef', destinoId: 'br', monto: 400 }),
    ])
  })

  it('la pata de entrada puede llegar primero', () => {
    const [fila] = filasRegistro([
      mov({ origen: 'transferencia', monto: 80, cuenta_id: 'po', transferencia_id: 't2' }),
      mov({ origen: 'transferencia', monto: -80, cuenta_id: 'ef', transferencia_id: 't2' }),
    ])
    expect(fila).toMatchObject({ cuentaId: 'ef', destinoId: 'po', monto: 80 })
  })

  it('filtra por acción: aportes con las entradas y retiros con las salidas', () => {
    const filas = filasRegistro(movimientos)
    const tipos = (accion: Parameters<typeof filtrarRegistro>[1]) =>
      filtrarRegistro(filas, accion).map((f) => f.tipo)
    expect(tipos('entrada')).toEqual(['entrada', 'aporte'])
    expect(tipos('salida')).toEqual(['salida', 'retiro', 'salida'])
    expect(tipos('mover')).toEqual(['transferencia'])
    expect(tipos('cuadre')).toEqual(['ajuste'])
    expect(tipos('todas')).toHaveLength(7)
  })

  it('los totales no cuentan anulados ni lo movido entre cuentas', () => {
    const filas = filasRegistro(movimientos)
    expect(totalesRegistro(filas)).toEqual({ entra: 1500, sale: 525 })
    expect(totalesRegistro(filtrarRegistro(filas, 'salida'))).toEqual({ entra: 0, sale: 500 })
  })
})
