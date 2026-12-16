import {
  ChartColumn,
  ChevronRight,
  HandCoins,
  History,
  Landmark,
  Receipt,
  Settings,
  Users,
} from 'lucide-react'
import { Link } from 'react-router'

import { PageHeader } from '@/components/PageHeader'

// docs/ui-ux.md §4: lo que no cabe en la barra inferior del celular.
const ENLACES = [
  {
    to: '/finanzas',
    label: 'Finanzas',
    detalle: 'Vendido, cobrado, gastos y ganancia',
    Icono: ChartColumn,
  },
  {
    to: '/cuentas',
    label: 'Cuentas',
    detalle: 'Efectivo, bancos, entradas y salidas',
    Icono: Landmark,
  },
  { to: '/fiado', label: 'Fiado', detalle: 'Quién nos debe y abonos', Icono: HandCoins },
  { to: '/clientes', label: 'Clientes', detalle: 'Fichas e historial', Icono: Users },
  { to: '/gastos', label: 'Gastos', detalle: 'Gas, empaques y compras', Icono: Receipt },
  {
    to: '/actividad',
    label: 'Actividad',
    detalle: 'Quién hizo qué y cuándo',
    Icono: History,
  },
  { to: '/ajustes', label: 'Ajustes', detalle: 'Precios, sabores y cuenta', Icono: Settings },
]

export function MasPage() {
  return (
    <section className="flex flex-col gap-4">
      <PageHeader titulo="Más" />
      <ul className="flex flex-col divide-y rounded-xl border bg-card">
        {ENLACES.map(({ to, label, detalle, Icono }) => (
          <li key={to}>
            <Link to={to} className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-accent">
              <Icono className="size-5 text-muted-foreground" aria-hidden />
              <span className="flex-1">
                <span className="block font-medium">{label}</span>
                <span className="block text-sm text-muted-foreground">{detalle}</span>
              </span>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
