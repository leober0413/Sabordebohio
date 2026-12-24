import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import type { MetodoPago } from '@/features/pedidos/tipos'
import { formatDinero } from '@/lib/dinero'
import { mensajeError } from '@/lib/errores'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'

export type TipoCuenta = Database['public']['Enums']['tipo_cuenta']
export type TipoMovCuenta = Database['public']['Enums']['tipo_mov_cuenta']

/** Una cuenta con su saldo (BR-014). `saldo` es null si falta el saldo inicial. */
export interface Cuenta {
  id: string
  nombre: string
  tipo: TipoCuenta
  activo: boolean
  orden: number
  saldo_inicial: number
  inicio: string | null
  saldo: number | null
  entradas: number
  salidas: number
}

type FilaSaldo = Database['public']['Views']['v_saldos_cuentas']['Row']

function aCuenta(f: FilaSaldo): Cuenta {
  return {
    id: f.id ?? '',
    nombre: f.nombre ?? '',
    tipo: f.tipo ?? 'efectivo',
    activo: f.activo ?? false,
    orden: f.orden ?? 0,
    saldo_inicial: f.saldo_inicial ?? 0,
    inicio: f.inicio,
    saldo: f.saldo,
    entradas: f.entradas ?? 0,
    salidas: f.salidas ?? 0,
  }
}

/** Origen de un movimiento: cobro, abono, gasto o un movimiento manual. */
export type OrigenMovimiento = 'cobro' | 'abono' | 'gasto' | TipoMovCuenta

export interface MovimientoCuenta {
  origen: OrigenMovimiento
  id: string
  cuenta_id: string
  fecha: string
  monto: number
  detalle: string | null
  pedido_id: string | null
  cliente_id: string | null
  dueno_id: string | null
  transferencia_id: string | null
  anulado_en: string | null
  creado_en: string
  /** Quién lo registró (perfil). */
  creado_por: string | null
}

type FilaMovimiento = Database['public']['Views']['v_movimientos_cuentas']['Row']

function aMovimiento(f: FilaMovimiento): MovimientoCuenta {
  return {
    origen: (f.origen ?? 'entrada') as OrigenMovimiento,
    id: f.id ?? '',
    cuenta_id: f.cuenta_id ?? '',
    fecha: f.fecha ?? '',
    monto: f.monto ?? 0,
    detalle: f.detalle,
    pedido_id: f.pedido_id,
    cliente_id: f.cliente_id,
    dueno_id: f.dueno_id,
    transferencia_id: f.transferencia_id,
    anulado_en: f.anulado_en,
    creado_en: f.creado_en ?? '',
    creado_por: f.creado_por,
  }
}

/** Lo que se registra en Cuentas (no cobros ni gastos, que tienen su pantalla). */
export const MANUALES: TipoMovCuenta[] = [
  'entrada',
  'salida',
  'transferencia',
  'ajuste',
  'retiro',
  'aporte',
]

/**
 * Registro de lo que se hizo en Cuentas, de todas las cuentas, incluidos los
 * anulados, para revisarlo y auditarlo (FR-096). Los más recientes primero.
 */
export function useMovimientosManuales() {
  return useQuery({
    queryKey: ['cuentas', 'registro'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_movimientos_cuentas')
        .select('*')
        .in('origen', MANUALES)
        .order('fecha', { ascending: false })
        .order('creado_en', { ascending: false })
        .limit(LIMITE_REGISTRO)
      if (error) throw error
      return data.map(aMovimiento)
    },
  })
}

export const LIMITE_REGISTRO = 300

/** Lo que mueve dinero cambia los saldos y las finanzas. */
export function invalidarCuentas(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['cuentas'] }),
    queryClient.invalidateQueries({ queryKey: ['finanzas'] }),
  ])
}

/** Todas las cuentas, en su orden, con su saldo (FR-090). */
export function useCuentas() {
  return useQuery({
    queryKey: ['cuentas', 'saldos'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_saldos_cuentas')
        .select('*')
        .order('orden')
        .order('nombre')
      if (error) throw error
      return data.map(aCuenta)
    },
  })
}

export function useCuenta(id: string) {
  const cuentas = useCuentas()
  return { ...cuentas, data: cuentas.data?.find((c) => c.id === id) }
}

/** Movimientos de una cuenta desde su fecha de inicio (o los últimos si no tiene). */
export function useMovimientosCuenta(cuenta: Pick<Cuenta, 'id' | 'inicio'> | undefined) {
  return useQuery({
    queryKey: ['cuentas', 'movimientos', cuenta?.id, cuenta?.inicio],
    enabled: !!cuenta,
    queryFn: async () => {
      let consulta = supabase
        .from('v_movimientos_cuentas')
        .select('*')
        .eq('cuenta_id', cuenta!.id)
        .order('fecha', { ascending: false })
        .order('creado_en', { ascending: false })
        .limit(200)
      if (cuenta!.inicio) consulta = consulta.gte('fecha', cuenta!.inicio)
      const { data, error } = await consulta
      if (error) throw error
      return data.map(aMovimiento)
    },
  })
}

/** Dueños, para elegir quién retira o aporta (FR-093). */
export function useDuenos() {
  return useQuery({
    queryKey: ['perfiles'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('perfiles').select('id, nombre').order('nombre')
      if (error) throw error
      return data
    },
  })
}

// ---------------------------------------------------------------------------
// Destino de un cobro: la cuenta elegida, o '' = la de efectivo por defecto.
// ---------------------------------------------------------------------------

export function metodoDeCuenta(tipo: TipoCuenta): MetodoPago {
  return tipo === 'efectivo' ? 'efectivo' : 'transferencia'
}

/** Cuenta de por defecto: la primera activa de efectivo (la misma que usa el servidor). */
export function cuentaPorDefecto(cuentas: Cuenta[] | undefined, tipo: TipoCuenta = 'efectivo') {
  return cuentas?.find((c) => c.activo && c.tipo === tipo)
}

/**
 * Para las RPC: con una cuenta elegida manda su id y su método; sin elegir
 * (''), solo "efectivo" y el servidor usa la cuenta de efectivo por defecto.
 */
export function destinoCobro(
  cuentaId: string,
  cuentas: Cuenta[] | undefined,
): { metodo: MetodoPago; cuenta_id?: string } {
  const cuenta = cuentaId ? cuentas?.find((c) => c.id === cuentaId) : undefined
  return cuenta
    ? { metodo: metodoDeCuenta(cuenta.tipo), cuenta_id: cuenta.id }
    : { metodo: 'efectivo' }
}

// ---------------------------------------------------------------------------
// Mutaciones
// ---------------------------------------------------------------------------

export function useCrearCuenta() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (d: { nombre: string; tipo: TipoCuenta; orden: number }) => {
      const { data, error } = await supabase.from('cuentas').insert(d).select('*').single()
      if (error) throw error
      return data
    },
    onSuccess: (c) => toast.success(`Cuenta "${c.nombre}" creada`),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => invalidarCuentas(queryClient),
  })
}

/** FR-091: nombre, saldo inicial y fecha de inicio, o desactivar. */
export function useActualizarCuenta() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      cambios,
    }: {
      id: string
      cambios: { nombre?: string; activo?: boolean; saldo_inicial?: number; inicio?: string | null }
    }) => {
      const { data, error } = await supabase
        .from('cuentas')
        .update(cambios)
        .eq('id', id)
        .select('*')
        .single()
      if (error) throw error
      return data
    },
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => invalidarCuentas(queryClient),
  })
}

export function useAnularMovimiento() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.rpc('anular_movimiento_cuenta', { p_id: id })
      if (error) throw error
      return data
    },
    onSuccess: (m) => toast(`Movimiento de ${formatDinero(Math.abs(m.monto))} anulado`),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => invalidarCuentas(queryClient),
  })
}

export const ETIQUETA_MOVIMIENTO: Record<OrigenMovimiento, string> = {
  cobro: 'Cobro',
  abono: 'Abono',
  gasto: 'Gasto',
  entrada: 'Entrada',
  salida: 'Salida',
  transferencia: 'Transferencia',
  ajuste: 'Cuadre',
  retiro: 'Retiro',
  aporte: 'Aporte',
}

/** FR-092, FR-093. Con "Deshacer" en el aviso. */
export function useRegistrarMovimiento() {
  const queryClient = useQueryClient()
  const anular = useAnularMovimiento()
  return useMutation({
    mutationFn: async (d: {
      cuentaId: string
      tipo: 'entrada' | 'salida' | 'retiro' | 'aporte'
      monto: number
      fecha: string
      descripcion: string | null
      duenoId: string | null
    }) => {
      const { data, error } = await supabase.rpc('registrar_movimiento_cuenta', {
        p_cuenta_id: d.cuentaId,
        p_tipo: d.tipo,
        p_monto: d.monto,
        p_fecha: d.fecha,
        p_descripcion: d.descripcion ?? undefined,
        p_dueno_id: d.duenoId ?? undefined,
      })
      if (error) throw error
      return data
    },
    onSuccess: (m) =>
      toast.success(
        `Guardado: ${ETIQUETA_MOVIMIENTO[m.tipo]} de ${formatDinero(Math.abs(m.monto))}`,
        {
          action: { label: 'Deshacer', onClick: () => anular.mutate(m.id) },
        },
      ),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => invalidarCuentas(queryClient),
  })
}

/** FR-094 */
export function useTransferir() {
  const queryClient = useQueryClient()
  const anular = useAnularMovimiento()
  return useMutation({
    mutationFn: async (d: {
      origen: string
      destino: string
      monto: number
      fecha: string
      descripcion: string | null
    }) => {
      const { data, error } = await supabase.rpc('transferir_entre_cuentas', {
        p_origen: d.origen,
        p_destino: d.destino,
        p_monto: d.monto,
        p_fecha: d.fecha,
        p_descripcion: d.descripcion ?? undefined,
      })
      if (error) throw error
      // Para "Deshacer": cualquiera de las dos patas anula la transferencia.
      const { data: pata, error: e2 } = await supabase
        .from('movimientos_cuenta')
        .select('id')
        .eq('transferencia_id', data)
        .limit(1)
        .single()
      if (e2) throw e2
      return { id: pata.id, monto: d.monto }
    },
    onSuccess: ({ id, monto }) =>
      toast.success(`Movidos ${formatDinero(monto)}`, {
        action: { label: 'Deshacer', onClick: () => anular.mutate(id) },
      }),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => invalidarCuentas(queryClient),
  })
}

/** FR-095: devuelve la diferencia registrada (0 si ya cuadraba). */
export function useCuadrar() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (d: { cuentaId: string; saldoReal: number }) => {
      const { data, error } = await supabase.rpc('cuadrar_cuenta', {
        p_cuenta_id: d.cuentaId,
        p_saldo_real: d.saldoReal,
      })
      if (error) throw error
      return data
    },
    onSuccess: (diferencia) => {
      if (diferencia === 0) toast.success('La cuenta ya cuadraba')
      else
        toast.success(
          diferencia > 0
            ? `Cuadrada: sobraban ${formatDinero(diferencia)}`
            : `Cuadrada: faltaban ${formatDinero(-diferencia)}`,
        )
    },
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => invalidarCuentas(queryClient),
  })
}
