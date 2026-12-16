import { describe, expect, it } from 'vitest'

import { cuentaPorDefecto, destinoCobro, type Cuenta } from '@/features/cuentas/queries'
import { cuadreSchema, movimientoSchema, saldoInicialSchema } from '@/features/cuentas/schemas'

const cuenta = (c: Partial<Cuenta>): Cuenta => ({
  id: 'x',
  nombre: 'X',
  tipo: 'efectivo',
  activo: true,
  orden: 0,
  saldo_inicial: 0,
  inicio: null,
  saldo: null,
  entradas: 0,
  salidas: 0,
  ...c,
})

const cuentas = [
  cuenta({ id: 'caja-vieja', nombre: 'Caja vieja', activo: false }),
  cuenta({ id: 'ef', nombre: 'Efectivo' }),
  cuenta({ id: 'br', nombre: 'Banreservas', tipo: 'banco' }),
  cuenta({ id: 'po', nombre: 'Popular', tipo: 'banco' }),
]

describe('cuentas (FR-090)', () => {
  it('la de por defecto es la primera activa del tipo, como en el servidor', () => {
    expect(cuentaPorDefecto(cuentas)?.id).toBe('ef')
    expect(cuentaPorDefecto(cuentas, 'banco')?.id).toBe('br')
    expect(cuentaPorDefecto(undefined)).toBeUndefined()
  })

  it('destino de un cobro: el método sale de la cuenta', () => {
    expect(destinoCobro('po', cuentas)).toEqual({ metodo: 'transferencia', cuenta_id: 'po' })
    expect(destinoCobro('ef', cuentas)).toEqual({ metodo: 'efectivo', cuenta_id: 'ef' })
    // Sin elegir (o sin cuentas cargadas), efectivo y el servidor elige la cuenta.
    expect(destinoCobro('', cuentas)).toEqual({ metodo: 'efectivo' })
    expect(destinoCobro('po', undefined)).toEqual({ metodo: 'efectivo' })
  })
})

describe('esquemas de cuentas', () => {
  const base = {
    clase: 'entrada' as const,
    deDueno: false,
    cuentaId: '',
    destinoId: '',
    monto: '500',
    fecha: '2026-12-16',
    descripcion: '',
    duenoId: '',
  }

  it('movimiento: convierte el monto y exige que sea positivo (FR-092)', () => {
    expect(movimientoSchema.parse(base).monto).toBe(500)
    const r = movimientoSchema.safeParse({ ...base, monto: '0' })
    expect(r.error?.issues[0]?.message).toBe('El monto debe ser mayor que cero.')
  })

  it('mover: exige la cuenta de destino y que sea otra (FR-094)', () => {
    const sinDestino = movimientoSchema.safeParse({ ...base, clase: 'mover' })
    expect(sinDestino.error?.issues[0]?.message).toBe('Elige a qué cuenta va.')
    const misma = movimientoSchema.safeParse({
      ...base,
      clase: 'mover',
      cuentaId: 'ef',
      destinoId: 'ef',
    })
    expect(misma.error?.issues[0]?.message).toBe('Elige dos cuentas distintas.')
  })

  it('saldo inicial y cuadre aceptan 0 pero no textos (FR-091, FR-095)', () => {
    expect(saldoInicialSchema.parse({ saldo: '0', fecha: '2026-12-16' }).saldo).toBe(0)
    expect(cuadreSchema.parse({ saldo: '2500.50' }).saldo).toBe(2500.5)
    expect(cuadreSchema.safeParse({ saldo: 'mucho' }).error?.issues[0]?.message).toBe(
      'Escribe cuánto hay, por ejemplo 2500 (o 0).',
    )
  })
})
