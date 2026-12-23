import { useEffect, useState } from 'react'

/**
 * Device-local interface preferences (decision B: no table in the database).
 * Every value here has a real consumer:
 *   theme                -> body.dark class (App)
 *   timeFormat/dateFormat-> shared.formatDateTime / shared.timeOf
 *   calendarShowCanceled -> CalendarPage day list
 *   calendarShowPrice    -> CalendarPage price column
 * Defaults reproduce the previous behaviour, so nothing changes until edited.
 */

export type ThemePreference = 'light' | 'dark' | 'system'
export type TimeFormat = '24h' | '12h'
export type DateFormat = 'dd.MM.yyyy' | 'yyyy-MM-dd'

export interface Preferences {
  theme: ThemePreference
  timeFormat: TimeFormat
  dateFormat: DateFormat
  calendarShowCanceled: boolean
  calendarShowPrice: boolean
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'light',
  timeFormat: '24h',
  dateFormat: 'dd.MM.yyyy',
  calendarShowCanceled: true,
  calendarShowPrice: true,
}

export const STORAGE_KEY = 'beautycrm.prefs.v1'

const THEMES: ThemePreference[] = ['light', 'dark', 'system']
const TIME_FORMATS: TimeFormat[] = ['24h', '12h']
const DATE_FORMATS: DateFormat[] = ['dd.MM.yyyy', 'yyyy-MM-dd']

function pick<T extends string>(value: unknown, allowed: T[], fallback: T): T {
  return typeof value === 'string' && (allowed as string[]).includes(value) ? (value as T) : fallback
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

/** Tolerates corrupt / older JSON: unknown or broken fields fall back per field. */
function sanitize(raw: unknown): Preferences {
  const source = (raw ?? {}) as Record<string, unknown>
  return {
    theme: pick(source.theme, THEMES, DEFAULT_PREFERENCES.theme),
    timeFormat: pick(source.timeFormat, TIME_FORMATS, DEFAULT_PREFERENCES.timeFormat),
    dateFormat: pick(source.dateFormat, DATE_FORMATS, DEFAULT_PREFERENCES.dateFormat),
    calendarShowCanceled: bool(source.calendarShowCanceled, DEFAULT_PREFERENCES.calendarShowCanceled),
    calendarShowPrice: bool(source.calendarShowPrice, DEFAULT_PREFERENCES.calendarShowPrice),
  }
}

function read(): Preferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_PREFERENCES }
    return sanitize(JSON.parse(raw))
  } catch {
    return { ...DEFAULT_PREFERENCES }
  }
}

function write(value: Preferences) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
  } catch {
    // private mode / quota: preferences still work for this session
  }
}

let current: Preferences = read()
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

export function getPreferences(): Preferences {
  return current
}

export function setPreferences(patch: Partial<Preferences>): Preferences {
  current = sanitize({ ...current, ...patch })
  write(current)
  emit()
  return current
}

export function resetPreferences(): Preferences {
  current = { ...DEFAULT_PREFERENCES }
  write(current)
  emit()
  return current
}

export function subscribePreferences(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Re-renders the component whenever preferences change anywhere in the app. */
export function usePreferences(): Preferences {
  const [value, setValue] = useState<Preferences>(current)
  useEffect(() => {
    setValue(current)
    return subscribePreferences(() => setValue(current))
  }, [])
  return value
}

export function resolveTheme(theme: ThemePreference): 'light' | 'dark' {
  if (theme !== 'system') return theme
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/**
 * Single owner of the body.dark class and of cross-tab synchronisation.
 * Started once by App; the returned cleanup removes every listener it added.
 */
export function startPreferenceSync(): () => void {
  const applyTheme = () => {
    document.body.classList.toggle('dark', resolveTheme(current.theme) === 'dark')
  }
  applyTheme()

  const unsubscribe = subscribePreferences(applyTheme)

  const onMediaChange = () => {
    if (current.theme === 'system') applyTheme()
  }
  let media: MediaQueryList | null = null
  if (typeof window.matchMedia === 'function') {
    media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener?.('change', onMediaChange)
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return
    current = read()
    emit()
  }
  window.addEventListener('storage', onStorage)

  return () => {
    unsubscribe()
    media?.removeEventListener?.('change', onMediaChange)
    window.removeEventListener('storage', onStorage)
    document.body.classList.remove('dark')
  }
}