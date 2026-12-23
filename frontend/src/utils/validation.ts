/**
 * Client / master form validation.
 * Moved verbatim from App.tsx; messages and rules are unchanged.
 */

export type FormErrors = {
  fullName?: string
  phone?: string
  email?: string
  specialization?: string
  notes?: string
}

export function validateForm(
  form: { fullName: string; phone: string; email: string },
  phoneRequired: boolean
): FormErrors {
  const errors: FormErrors = {}
  const name = form.fullName.trim()
  const phone = form.phone.trim()
  const email = form.email.trim()
  if (!name) {
    errors.fullName = 'Укажи имя'
  } else if (name.length < 2 || name.length > 60) {
    errors.fullName = 'Имя должно содержать от 2 до 60 символов'
  } else if (!/^[\p{L}\s.'’-]+$/u.test(name)) {
    errors.fullName = 'Используй только буквы, пробелы и дефис'
  }
  if (!phone && phoneRequired) {
    errors.phone = 'Укажи телефон'
  } else if (phone) {
    const digits = phone.replace(/\D/g, '')
    const validLength = digits.length === 10 ||
      (digits.length === 11 && /^[78]/.test(digits))
    if (!/^[+\d()\s-]+$/.test(phone) || !validLength) {
      errors.phone = 'Введи корректный российский номер'
    }
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors.email = 'Проверь формат почты'
  }
  return errors
}