/**
 * Russian phone input mask: +7 (999) 123-45-67.
 * Moved verbatim from App.tsx; behaviour is unchanged.
 */
export function formatRussianPhone(value: string): string {
  const raw = value.trim()
  let digits = raw.replace(/\D/g, '')
  if (raw.startsWith('+7') || (digits.length === 11 && /^[78]/.test(digits))) {
    digits = digits.slice(1)
  }
  digits = digits.slice(0, 10)
  if (!digits) return ''
  let formatted = '+7 (' + digits.slice(0, 3)
  if (digits.length >= 3) formatted += ')'
  if (digits.length > 3) formatted += ' ' + digits.slice(3, 6)
  if (digits.length > 6) formatted += '-' + digits.slice(6, 8)
  if (digits.length > 8) formatted += '-' + digits.slice(8, 10)
  return formatted
}