import { Minus, Plus } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface StepperProps {
  value: number
  onChange: (value: number) => void
  /** Nombre de lo que se cuenta, para lectores de pantalla ("Pollo"). */
  label: string
  min?: number
  max?: number
  /** Cuánto suman o quitan − y + (hojuelas: 6). Por defecto 1. */
  paso?: number
  /** Muestra "+12" para sumar una docena de un toque (pedidos y tandas). */
  conDocena?: boolean
  className?: string
}

/** Cantidad con − / + grandes en vez de teclear (docs/ui-ux.md §1.3). */
export function Stepper({
  value,
  onChange,
  label,
  min = 0,
  max = 999,
  paso = 1,
  conDocena = false,
  className,
}: StepperProps) {
  const fijar = (n: number) => onChange(Math.min(max, Math.max(min, n)))
  const cuantas = paso === 1 ? 'una' : String(paso)
  return (
    <div className={cn('flex items-center gap-1', className)}>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={`Quitar ${cuantas} de ${label}`}
        disabled={value <= min}
        onClick={() => fijar(value - paso)}
      >
        <Minus aria-hidden />
      </Button>
      <input
        aria-label={`Cantidad de ${label}`}
        inputMode="numeric"
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value.replace(/\D/g, ''))
          fijar(Number.isFinite(n) ? n : 0)
        }}
        onFocus={(e) => e.currentTarget.select()}
        className="h-11 w-14 rounded-md bg-transparent text-center text-lg font-semibold tabular outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={`Agregar ${cuantas} de ${label}`}
        disabled={value >= max}
        onClick={() => fijar(value + paso)}
      >
        <Plus aria-hidden />
      </Button>
      {conDocena && (
        <Button
          type="button"
          variant="secondary"
          size="icon"
          aria-label={`Agregar una docena de ${label}`}
          disabled={value >= max}
          onClick={() => fijar(value + 12)}
          className="font-semibold tabular"
        >
          +12
        </Button>
      )}
    </div>
  )
}
