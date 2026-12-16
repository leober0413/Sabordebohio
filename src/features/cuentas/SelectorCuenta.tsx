import { Segmented } from '@/components/Segmented'
import { cuentaPorDefecto, useCuentas } from '@/features/cuentas/queries'
import { cn } from '@/lib/utils'

interface Props {
  /** Id de la cuenta; '' = la de efectivo por defecto. */
  value: string
  onChange: (value: string) => void
  label: string
  /** Opciones que no son cuentas, al final (por ejemplo, "Fiado"). */
  extra?: ReadonlyArray<{ value: string; label: string }>
  /** Sin elegir no marca ninguna (por ejemplo, la cuenta de destino al mover). */
  sinDefecto?: boolean
  className?: string
}

/**
 * Dónde entra o de dónde sale el dinero (FR-090): un toque por cuenta activa.
 * Sin elegir, se marca la de efectivo por defecto.
 */
export function SelectorCuenta({
  value,
  onChange,
  label,
  extra = [],
  sinDefecto = false,
  className,
}: Props) {
  const cuentas = useCuentas().data
  const activas = cuentas?.filter((c) => c.activo) ?? []
  const opciones = [...activas.map((c) => ({ value: c.id, label: c.nombre })), ...extra]

  // Mientras cargan, lo mismo que verá al terminar: efectivo por defecto.
  if (!cuentas && !sinDefecto) {
    return (
      <Segmented
        label={label}
        value="efectivo"
        onChange={() => {}}
        options={[{ value: 'efectivo', label: 'Efectivo' }, ...extra]}
        className={className}
      />
    )
  }

  const seleccionado =
    value && opciones.some((o) => o.value === value)
      ? value
      : sinDefecto
        ? ''
        : (cuentaPorDefecto(cuentas)?.id ?? '')

  return (
    <Segmented
      label={label}
      value={seleccionado}
      onChange={onChange}
      options={opciones}
      // Con 4 o más opciones, dos filas en el celular (360 px).
      className={cn(
        opciones.length > 3 && 'grid-flow-row grid-cols-2 sm:grid-flow-col sm:grid-cols-none',
        className,
      )}
    />
  )
}
