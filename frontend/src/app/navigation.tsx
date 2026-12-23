import {
  LayoutDashboard, CalendarDays, ClipboardList, Users,
  Sparkles, BriefcaseBusiness, ChartNoAxesCombined, Settings, Clock
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

/**
 * Navigation config of the staff cabinet.
 * Moved verbatim from App.tsx: same items, same order, same labels,
 * same visibility rule and same "not built yet" condition.
 */

export type PageId =
  | 'dashboard'
  | 'calendar'
  | 'schedule'
  | 'clients'
  | 'masters'
  | 'hours'
  | 'staff'
  | 'services'
  | 'stats'
  | 'settings'

export interface MenuItem {
  id: PageId
  label: string
  icon: LucideIcon
}

/** Order here is the order in the sidebar. */
export const MENU: MenuItem[] = [
  { id: 'dashboard', label: 'Дашборд', icon: LayoutDashboard },
  { id: 'calendar', label: 'Календарь', icon: CalendarDays },
  { id: 'schedule', label: 'Записи', icon: ClipboardList },
  { id: 'clients', label: 'Клиенты', icon: Users },
  { id: 'masters', label: 'Мастера', icon: BriefcaseBusiness },
  { id: 'hours', label: 'График мастеров', icon: Clock },
  { id: 'staff', label: 'Сотрудники', icon: Users },
  { id: 'services', label: 'Услуги', icon: Sparkles },
  { id: 'stats', label: 'Статистика', icon: ChartNoAxesCombined },
  { id: 'settings', label: 'Настройки', icon: Settings },
]

/**
 * Kept as Record<string, string> on purpose: the stored page is an arbitrary
 * string, and an unknown value must still render (as it did before).
 */
export const PAGE_TITLES: Record<string, string> = {
  dashboard: 'Добро пожаловать!',
  calendar: 'Календарь',
  schedule: 'Все записи',
  clients: 'Клиенты',
  masters: 'Мастера',
  hours: 'График мастеров',
  staff: 'Сотрудники',
  services: 'Услуги',
  stats: 'Статистика',
  settings: 'Настройки',
}

/** Sections that already have a screen. Everything else shows the stub. */
const IMPLEMENTED_PAGES: string[] = [
  'dashboard', 'clients', 'schedule', 'masters', 'staff',
  'services', 'calendar', 'hours', 'settings',
]

export function isImplementedPage(page: string): boolean {
  return IMPLEMENTED_PAGES.includes(page)
}

/** «Сотрудники» is reachable by the owner only — the original sidebar filter. */
export function visibleMenuItems(role?: string | null): MenuItem[] {
  return MENU.filter((item) => item.id !== 'staff' || role === 'OWNER')
}