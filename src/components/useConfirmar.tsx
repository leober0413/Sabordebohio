import { useState, type ReactNode } from 'react'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

export interface Confirmacion {
  /** Pregunta corta: "¿Entregar el pedido de Ana?". */
  titulo: string
  /** Qué va a pasar, una idea por línea. */
  detalle: string[]
  /** Texto del botón que confirma: "Entregar". */
  boton: string
  onConfirmar: () => void
}

/**
 * Ventana de confirmación para las acciones importantes (docs/ui-ux.md §1.6):
 * marcar listo, entregar y registrar un pago. El aviso con "Deshacer" se mantiene.
 */
export function useConfirmar() {
  const [pendiente, setPendiente] = useState<Confirmacion | null>(null)

  const dialogo: ReactNode = (
    <AlertDialog
      open={pendiente !== null}
      onOpenChange={(abierto) => !abierto && setPendiente(null)}
    >
      {pendiente && (
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pendiente.titulo}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="flex flex-col gap-1">
                {pendiente.detalle.map((linea) => (
                  <p key={linea}>{linea}</p>
                ))}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction onClick={() => pendiente.onConfirmar()}>
              {pendiente.boton}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  )

  return { confirmar: setPendiente, dialogo }
}
