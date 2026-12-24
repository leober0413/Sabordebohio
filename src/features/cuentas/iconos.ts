import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Landmark,
  Receipt,
  Scale,
  ShoppingBag,
  UserRound,
  Wallet,
} from 'lucide-react'

import type { OrigenMovimiento } from '@/features/cuentas/queries'

export const ICONO_CUENTA = { efectivo: Banknote, banco: Landmark } as const

export const ICONO_MOVIMIENTO: Record<OrigenMovimiento, typeof Wallet> = {
  cobro: ShoppingBag,
  abono: Wallet,
  gasto: Receipt,
  entrada: ArrowDownLeft,
  salida: ArrowUpRight,
  transferencia: ArrowLeftRight,
  ajuste: Scale,
  retiro: UserRound,
  aporte: UserRound,
}
