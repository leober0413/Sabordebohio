import { z } from 'zod'

const MONTO = /^\d+(\.\d{1,2})?$/
const FECHA = /^\d{4}-\d{2}-\d{2}$/

const montoPositivo = z
  .string()
  .trim()
  .regex(MONTO, 'Escribe el monto en pesos, por ejemplo 500.')
  .transform(Number)
  .refine((n) => n > 0, 'El monto debe ser mayor que cero.')

/** Lo que hay en la cuenta: puede ser 0. */
const saldo = z
  .string()
  .trim()
  .regex(MONTO, 'Escribe cuánto hay, por ejemplo 2500 (o 0).')
  .transform(Number)

/** FR-091 */
export const saldoInicialSchema = z.object({
  saldo,
  fecha: z.string().regex(FECHA, 'Elige la fecha.'),
})

/** FR-095 */
export const cuadreSchema = z.object({ saldo })

export const cuentaSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(1, 'Escribe el nombre de la cuenta.')
    .max(40, 'Máximo 40 caracteres.'),
  tipo: z.enum(['efectivo', 'banco']),
})

/**
 * FR-092 a FR-094. `clase` es lo que eligió el dueño: entrada (aporte u otra),
 * salida (retiro u otra) o mover entre cuentas.
 */
export const movimientoSchema = z
  .object({
    clase: z.enum(['entrada', 'salida', 'mover']),
    deDueno: z.boolean(),
    cuentaId: z.string(),
    destinoId: z.string(),
    monto: montoPositivo,
    fecha: z.string().regex(FECHA, 'Elige la fecha.'),
    descripcion: z.string().trim().max(200, 'Máximo 200 caracteres.'),
    duenoId: z.string(),
  })
  .refine((v) => v.clase !== 'mover' || v.destinoId !== '', {
    path: ['destinoId'],
    message: 'Elige a qué cuenta va.',
  })
  .refine((v) => v.clase !== 'mover' || v.destinoId !== v.cuentaId, {
    path: ['destinoId'],
    message: 'Elige dos cuentas distintas.',
  })

export type SaldoInicialInput = z.input<typeof saldoInicialSchema>
export type SaldoInicialOutput = z.output<typeof saldoInicialSchema>
export type CuadreInput = z.input<typeof cuadreSchema>
export type CuadreOutput = z.output<typeof cuadreSchema>
export type CuentaInput = z.input<typeof cuentaSchema>
export type MovimientoInput = z.input<typeof movimientoSchema>
export type MovimientoOutput = z.output<typeof movimientoSchema>
