import { useState } from 'react'
import { PAGE_TITLES } from '../app/navigation'

const STORAGE_KEY = 'activePage'
const DEFAULT_PAGE = 'dashboard'

/**
 * Активный раздел кабинета, восстанавливается из localStorage.
 *
 * Если сохранённое значение больше не соответствует ни одному разделу
 * (например, после удаления пункта меню «Статистика»), сбрасываем на
 * «dashboard», чтобы пользователь не увидел заголовок «undefined».
 */
export function useActivePage() {
  const [activePage, setActivePageState] = useState<string>(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored && Object.hasOwn(PAGE_TITLES, stored)) return stored
    return DEFAULT_PAGE
  })

  function setActivePage(page: string) {
    setActivePageState(page)
    localStorage.setItem(STORAGE_KEY, page)
  }

  return [activePage, setActivePage] as const
}