import type { DeliveryForm } from '../store/orders'

export type FieldErrors = Partial<Record<keyof DeliveryForm, string>>

export const FIELD_ORDER: (keyof DeliveryForm)[] = ['fullName', 'phone', 'email', 'city', 'address', 'notes']

export const LIMITS = { name: 60, email: 120, city: 40, address: 250, notes: 300 }

export type PhoneResult = { ok: true; e164: string; display: string } | { ok: false; error: string }

const PHONE_EXAMPLE = 'e.g. 0300 1234567 or +92 300 1234567'

/**
 * Accepts the ways people really write Pakistani numbers:
 *   0300 1234567 · 0300-1234567 · 03001234567 · 3001234567
 *   +92 300 1234567 · +92-300-1234567 · 923001234567 · 0092 300 1234567 · +92 (0) 300 1234567
 *   landlines with area code: 042 35761234 · 051-2345678 · +92 21 34567890
 */
export function parsePakistanPhone(input: string): PhoneResult {
  const raw = input.trim()
  if (!raw) return { ok: false, error: 'Phone number is required.' }
  if (!/^\+?[\d\s\-().]+$/.test(raw)) {
    return { ok: false, error: 'Use digits only. Spaces, dashes and a leading + are fine.' }
  }

  let digits = raw.replace(/\D/g, '')
  if (digits.startsWith('0092')) digits = digits.slice(4)
  else if (digits.startsWith('92') && (raw.startsWith('+') || digits.length >= 11)) digits = digits.slice(2)
  if (digits.startsWith('0')) digits = digits.slice(1) // trunk prefix: 0300... or +92 (0)300...

  // Mobile: 3XX XXXXXXX (10 digits after the country code / leading 0)
  if (digits.startsWith('3')) {
    if (/^3\d{9}$/.test(digits)) {
      return { ok: true, e164: `+92${digits}`, display: `+92 ${digits.slice(0, 3)} ${digits.slice(3)}` }
    }
    return { ok: false, error: `Mobile numbers have 11 digits starting with 03 (${PHONE_EXAMPLE}).` }
  }

  // Landline: area code + number, 9 or 10 digits after the leading 0
  if (/^[2-9]\d{8,9}$/.test(digits)) {
    return { ok: true, e164: `+92${digits}`, display: `+92 ${digits}` }
  }

  return { ok: false, error: `Enter a valid Pakistani phone number (${PHONE_EXAMPLE}).` }
}

const NAME_PATTERN = /^[\p{L}][\p{L}\p{M}\s.'-]*$/u
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const collapse = (s: string) => s.trim().replace(/\s+/g, ' ')

export function validateDelivery(form: DeliveryForm): FieldErrors {
  const errors: FieldErrors = {}

  const name = collapse(form.fullName)
  if (!name) errors.fullName = 'Please enter your full name.'
  else if (name.length < 2) errors.fullName = 'Name is too short.'
  else if (name.length > LIMITS.name) errors.fullName = `Name must be ${LIMITS.name} characters or fewer.`
  else if (!NAME_PATTERN.test(name)) errors.fullName = 'Name can only contain letters, spaces and . - \'.'

  const phone = parsePakistanPhone(form.phone)
  if (!phone.ok) errors.phone = phone.error

  const email = form.email.trim()
  if (email) {
    if (email.length > LIMITS.email) errors.email = `Email must be ${LIMITS.email} characters or fewer.`
    else if (!EMAIL_PATTERN.test(email)) errors.email = 'Enter a valid email address, or leave this blank.'
  }

  const city = collapse(form.city)
  if (!city) errors.city = 'Please enter your city.'
  else if (city.length < 2) errors.city = 'City name is too short.'
  else if (city.length > LIMITS.city) errors.city = `City must be ${LIMITS.city} characters or fewer.`
  else if (!NAME_PATTERN.test(city)) errors.city = 'City can only contain letters, spaces and . - \'.'

  const address = collapse(form.address)
  if (!address) errors.address = 'Please enter your delivery address.'
  else if (address.length < 10) errors.address = 'Please enter a complete address (house or street, area, landmark).'
  else if (address.length > LIMITS.address) errors.address = `Address must be ${LIMITS.address} characters or fewer.`

  if (form.notes.trim().length > LIMITS.notes) errors.notes = `Notes must be ${LIMITS.notes} characters or fewer.`

  return errors
}

// What actually gets saved in the order: trimmed text and a normalized phone number
export function cleanDelivery(form: DeliveryForm): DeliveryForm {
  const phone = parsePakistanPhone(form.phone)
  return {
    fullName: collapse(form.fullName),
    phone: phone.ok ? phone.display : form.phone.trim(),
    email: form.email.trim(),
    city: collapse(form.city),
    address: collapse(form.address),
    notes: form.notes.trim(),
  }
}
