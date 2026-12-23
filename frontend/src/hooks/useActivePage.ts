import { useState } from 'react'

const STORAGE_KEY = 'activePage'
const DEFAULT_PAGE = 'dashboard'

/**
 * Active section of the staff cabinet, restored from localStorage on mount
 * and written back on every switch — exactly the previous behaviour.
 *
 * The value stays an arbitrary string: an unknown stored value is not
 * "corrected" here, it still reaches the "section is not built yet" stub.
 * This is the single owner of that state; App must not keep a second copy.
 */
export function useActivePage() {
  const [activePage, setActivePageState] = useState<string>(
    () => localStorage.getItem(STORAGE_KEY) || DEFAULT_PAGE
  )

  function setActivePage(page: string) {
    setActivePageState(page)
    localStorage.setItem(STORAGE_KEY, page)
  }

  return [activePage, setActivePage] as const
}