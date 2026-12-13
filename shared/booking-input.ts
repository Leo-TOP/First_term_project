import type { BookingInput } from './types.ts'

export function isValidQuantity(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5
}

export function isValidEmail(value: string): boolean {
  return value.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export type BookingField = keyof BookingInput
export type InputResult =
  { ok: true; value: Required<BookingInput> } | { ok: false; field?: BookingField; message: string }

export function validateBooking(value: unknown): InputResult {
  const keys = ['itemId', 'name', 'email', 'quantity', 'comment']
  if (!isRecord(value) || Object.keys(value).some((key) => !keys.includes(key))) {
    return { ok: false, message: 'Проверьте поля заявки.' }
  }
  const { itemId, quantity } = value
  const name = typeof value.name === 'string' ? value.name.trim() : ''
  const email = typeof value.email === 'string' ? value.email.trim() : ''
  const comment = Object.hasOwn(value, 'comment') ? value.comment : ''
  if (typeof itemId !== 'string' || itemId.length === 0) {
    return { ok: false, field: 'itemId', message: 'Выберите встречу.' }
  }
  if (name.length < 2 || name.length > 60) {
    return { ok: false, field: 'name', message: 'Введите имя длиной от 2 до 60 символов.' }
  }
  if (!isValidEmail(email)) {
    return { ok: false, field: 'email', message: 'Введите адрес в формате имя@домен.' }
  }
  if (!isValidQuantity(quantity)) {
    return { ok: false, field: 'quantity', message: 'Укажите целое число от 1 до 5.' }
  }
  if (typeof comment !== 'string' || comment.length > 200) {
    return {
      ok: false,
      field: 'comment',
      message: 'Комментарий должен быть не длиннее 200 символов.',
    }
  }
  return { ok: true, value: { itemId, name, email, quantity, comment } }
}
