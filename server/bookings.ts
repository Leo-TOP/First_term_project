import { randomUUID } from 'node:crypto'
import { countRemaining } from '../shared/availability.ts'
import { isRecord, validateBooking } from '../shared/booking-input.ts'
import type { Booking, Store } from '../shared/types.ts'
import { HttpError } from './http.ts'
import { saveStore } from './store.ts'

export function bookingActions(store: Store, persist = saveStore) {
  let pending: Promise<unknown> = Promise.resolve()

  function run<T>(operation: () => Promise<T>): Promise<T> {
    const result = pending.then(operation)
    pending = result.catch(() => undefined)
    return result
  }

  async function commit(bookings: Booking[]): Promise<void> {
    try {
      await persist({ items: store.items, bookings })
    } catch (error) {
      console.error('Ошибка записи файла заявок.', error)
      throw new HttpError(500, 'STORAGE_ERROR', 'Не удалось сохранить заявки.')
    }
    store.bookings = bookings
  }

  return {
    create(input: unknown): Promise<Booking> {
      const result = validateBooking(input)
      if (!result.ok) {
        const message =
          result.field === 'quantity' ? 'Укажите целое число от 1 до 3.' : result.message
        throw new HttpError(400, 'VALIDATION_ERROR', message)
      }
      if (result.value.quantity > 3) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Укажите целое число от 1 до 3.')
      }

      return run(async () => {
        const item = store.items.find((entry) => entry.id === result.value.itemId)
        if (!item) throw new HttpError(404, 'NOT_FOUND', 'Встреча не найдена.')
        const remaining = countRemaining(item, store.bookings)
        if (result.value.quantity > remaining) {
          throw new HttpError(409, 'CAPACITY_EXCEEDED', `Свободных мест: ${remaining}.`)
        }
        const booking: Booking = {
          ...result.value,
          id: randomUUID(),
          status: 'active',
          createdAt: new Date().toISOString(),
        }
        await commit([...store.bookings, booking])
        return booking
      })
    },

    cancel(id: string, input: unknown): Promise<Booking> {
      if (!isRecord(input) || Object.keys(input).length !== 1 || input.status !== 'cancelled') {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Для отмены укажите статус cancelled.')
      }

      return run(async () => {
        const booking = store.bookings.find((entry) => entry.id === id)
        if (!booking) throw new HttpError(404, 'NOT_FOUND', 'Заявка не найдена.')
        if (booking.status === 'cancelled') return booking

        const cancelled: Booking = { ...booking, status: 'cancelled' }
        await commit(store.bookings.map((entry) => (entry.id === id ? cancelled : entry)))
        return cancelled
      })
    },
  }
}
