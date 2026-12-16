import { useQuery } from '@tanstack/react-query'

import { supabase } from '@/lib/supabase'

/** BR-016: pedidos con entrega en el período, entregados o no. */
export interface Ventas {
  total: number
  pedidos: number
  pagado: number
  por_cobrar: number
  entregado: number
  entregado_pedidos: number
  entregado_por_cobrar: number
  por_entregar: number
  por_entregar_pedidos: number
  por_entregar_por_cobrar: number
}

export interface Resumen {
  desde: string
  hasta: string
  vendido: number
  envios: number
  pedidos_entregados: number
  cobrado: number
  cobrado_efectivo: number
  cobrado_transferencia: number
  por_cobrar: number
  gastos: number
  ganancia_aprox: number
  ventas: Ventas
  gastos_por_categoria: Array<{ categoria: string; monto: number }>
  unidades_por_sabor: Array<{
    nombre: string
    cantidad: number
    /** Catibías fritas del sabor, aparte de las crudas (BR-013). */
    frita: boolean
    tipo: 'catibia' | 'hojuela'
  }>
}

/** FR-070 a FR-072, FR-074, BR-010, BR-016 (cálculo en el servidor: resumen_financiero). */
export function useResumen(desde: string, hasta: string) {
  return useQuery({
    queryKey: ['finanzas', desde, hasta],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('resumen_financiero', {
        p_desde: desde,
        p_hasta: hasta,
      })
      if (error) throw error
      return data as unknown as Resumen
    },
  })
}
