import { useState } from 'react'
import { Link } from 'react-router'

import { CargandoLista, ErrorCarga } from '@/components/Cargando'
import { Segmented } from '@/components/Segmented'
import { ICONO_MOVIMIENTO } from '@/features/cuentas/iconos'
import {
  ETIQUETA_MOVIMIENTO,
  LIMITE_REGISTRO,
  useCuentas,
  useDuenos,
  useMovimientosManuales,
} from '@/features/cuentas/queries'
import {
  ACCIONES_REGISTRO,
  filasRegistro,
  filtrarRegistro,
  totalesRegistro,
  type AccionRegistro,
  type FilaRegistro,
} from '@/features/cuentas/registro'
import { formatDinero } from '@/lib/dinero'
import { formatFechaRelativa } from '@/lib/fechas'
import { cn } from '@/lib/utils'

const VACIO: Record<AccionRegistro, string> = {
  todas: 'Todavía no hay movimientos. Lo que registres con Entrada, Salida o Mover aparece aquí.',
  entrada: 'No hay entradas. Regístralas con el botón Entrada.',
  salida: 'No hay salidas. Regístralas con el botón Salida.',
  mover: 'No has movido dinero entre cuentas. Hazlo con el botón Mover.',
  cuadre: 'No hay cuadres. Se hacen desde cada cuenta con "Cuadrar".',
}

/**
 * FR-096: registro de lo que se hizo en Cuentas (entradas, salidas, mover y
 * cuadres) de todas las cuentas, con los anulados, para revisarlo y auditarlo.
 */
export function RegistroMovimientos() {
  const movimientos = useMovimientosManuales()
  const cuentas = useCuentas().data
  const duenos = useDuenos().data
  const [accion, setAccion] = useState<AccionRegistro>('todas')

  const nombreCuenta = (id: string | null) => cuentas?.find((c) => c.id === id)?.nombre ?? 'Cuenta'
  const nombreDueno = (id: string | null) => duenos?.find((d) => d.id === id)?.nombre ?? null

  const todas = filasRegistro(movimientos.data ?? [])
  const filas = filtrarRegistro(todas, accion)
  const { entra, sale } = totalesRegistro(filas)

  return (
    <section aria-labelledby="titulo-registro" className="flex flex-col gap-3">
      <h2 id="titulo-registro" className="text-lg font-semibold">
        Movimientos
      </h2>
      <Segmented
        label="Filtrar por acción"
        value={accion}
        onChange={setAccion}
        options={ACCIONES_REGISTRO}
        className="flex flex-wrap [&>button]:flex-1"
      />

      {movimientos.isPending ? (
        <CargandoLista filas={3} />
      ) : movimientos.isError ? (
        <ErrorCarga que="los movimientos" />
      ) : filas.length === 0 ? (
        <p className="text-muted-foreground">{VACIO[accion]}</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {filas.length === 1 ? '1 movimiento' : `${filas.length} movimientos`}
            {accion !== 'mover' && (
              <>
                {entra > 0 && (
                  <>
                    {' · entró '}
                    <span className="font-medium text-foreground tabular">
                      {formatDinero(entra)}
                    </span>
                  </>
                )}
                {sale > 0 && (
                  <>
                    {' · salió '}
                    <span className="font-medium text-foreground tabular">
                      {formatDinero(sale)}
                    </span>
                  </>
                )}
              </>
            )}
          </p>
          <ul
            aria-label="Registro de movimientos"
            className="flex flex-col divide-y rounded-xl border bg-card"
          >
            {filas.map((f) => (
              <Fila
                key={f.clave}
                f={f}
                cuenta={nombreCuenta(f.cuentaId)}
                destino={f.destinoId ? nombreCuenta(f.destinoId) : null}
                dueno={nombreDueno(f.duenoId)}
                autor={nombreDueno(f.creadoPor)}
              />
            ))}
          </ul>
          {(movimientos.data?.length ?? 0) >= LIMITE_REGISTRO && (
            <p className="text-xs text-muted-foreground">
              Se muestran los últimos {LIMITE_REGISTRO} registros. Lo anterior está en cada cuenta.
            </p>
          )}
        </>
      )}
    </section>
  )
}

function Fila({
  f,
  cuenta,
  destino,
  dueno,
  autor,
}: {
  f: FilaRegistro
  cuenta: string
  destino: string | null
  dueno: string | null
  autor: string | null
}) {
  const Icono = ICONO_MOVIMIENTO[f.tipo]
  const mover = f.accion === 'mover'
  const entra = f.monto > 0
  const titulo = mover
    ? `Mover · ${cuenta} → ${destino ?? '…'}`
    : `${ETIQUETA_MOVIMIENTO[f.tipo]}${dueno && (f.tipo === 'retiro' || f.tipo === 'aporte') ? ` de ${dueno}` : ''}`

  return (
    <li className={cn(f.anulado && 'text-muted-foreground')}>
      <Link
        to={`/cuentas/${f.cuentaId}`}
        className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-accent"
      >
        <Icono className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">
            {titulo}
            {f.detalle && <span className="font-normal text-muted-foreground"> · {f.detalle}</span>}
          </span>
          <span className="block text-xs text-muted-foreground">
            {!mover && `${cuenta} · `}
            {formatFechaRelativa(f.fecha)}
            {autor && ` · por ${autor}`}
            {f.anulado && ' · anulado'}
          </span>
        </span>
        <span
          className={cn(
            'font-semibold whitespace-nowrap tabular',
            mover ? 'text-foreground' : entra ? 'text-success' : 'text-destructive',
            f.anulado && 'text-muted-foreground line-through',
          )}
        >
          <span className="sr-only">{mover ? 'Se movió ' : entra ? 'Entró ' : 'Salió '}</span>
          {!mover && (entra ? '+' : '−')}
          {formatDinero(Math.abs(f.monto))}
        </span>
      </Link>
    </li>
  )
}
