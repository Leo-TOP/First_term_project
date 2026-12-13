import type { Booking, Item, Meeting } from './types.ts'
import { isRecord, validateBooking } from './booking-input.ts'

function isText(value: unknown, min: number, max: number): value is string {
  return typeof value === 'string' && value.length >= min && value.length <= max
}

export function isItem(value: unknown): value is Item {
  if (!isRecord(value)) return false
  return (
    isText(value.id, 1, Infinity) &&
    isText(value.title, 3, 80) &&
    value.title === value.title.trim() &&
    (value.category === 'analysis' ||
      value.category === 'training' ||
      value.category === 'tournaments') &&
    isText(value.description, 40, 400) &&
    (value.feature === 'Начальный' ||
      value.feature === 'Клубный' ||
      value.feature === 'Любой уровень') &&
    typeof value.capacity === 'number' &&
    Number.isInteger(value.capacity) &&
    value.capacity >= 3 &&
    value.capacity <= 20
  )
}

export function isBooking(value: unknown): value is Booking {
  if (!isRecord(value)) return false
  return (
    isText(value.id, 1, Infinity) &&
    typeof value.comment === 'string' &&
    validateBooking({
      itemId: value.itemId,
      name: value.name,
      email: value.email,
      quantity: value.quantity,
      comment: value.comment,
    }).ok &&
    (value.status === 'active' || value.status === 'cancelled') &&
    typeof value.createdAt === 'string' &&
    Number.isFinite(Date.parse(value.createdAt)) &&
    new Date(value.createdAt).toISOString() === value.createdAt
  )
}

export function isMeeting(value: unknown): value is Meeting {
  return (
    isItem(value) &&
    'remaining' in value &&
    typeof value.remaining === 'number' &&
    Number.isInteger(value.remaining) &&
    value.remaining >= 0 &&
    value.remaining <= value.capacity
  )
}
