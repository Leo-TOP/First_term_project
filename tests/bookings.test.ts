import { expect, it, vi } from 'vitest'
import { bookingActions } from '../server/bookings'
import type { Store } from '../shared/types'

function fixture(): Store {
  return {
    items: [
      {
        id: 'item-a',
        title: 'Куда пропала фигура?',
        category: 'analysis',
        description: 'Разберём учебные позиции с незащищёнными фигурами и простыми угрозами.',
        feature: 'Начальный',
        capacity: 3,
      },
    ],
    bookings: [],
  }
}

const input = { itemId: 'item-a', name: 'Тест', email: 'test@example.test', quantity: 3 }

it('accepts the exact capacity and refuses a concurrent request for the same places', async () => {
  const store = fixture()
  const persist = vi.fn(async () => {})
  const actions = bookingActions(store, persist)
  const first = actions.create(input)
  const second = actions.create({ ...input, quantity: 1 })
  await expect(first).resolves.toMatchObject({ quantity: 3, comment: '', status: 'active' })
  await expect(second).rejects.toMatchObject({ status: 409, code: 'CAPACITY_EXCEEDED' })
  expect(persist).toHaveBeenCalledTimes(1)
  expect(store.bookings).toHaveLength(1)
})

it('releases the places once and retains the cancelled record', async () => {
  const store = fixture()
  const persist = vi.fn(async () => {})
  const actions = bookingActions(store, persist)
  const booking = await actions.create(input)
  const cancelled = await actions.cancel(booking.id, { status: 'cancelled' })
  await expect(actions.cancel(booking.id, { status: 'cancelled' })).resolves.toEqual(cancelled)
  expect(store.bookings).toEqual([{ ...booking, status: 'cancelled' }])
  expect(persist).toHaveBeenCalledTimes(2)
  await expect(actions.create(input)).resolves.toMatchObject({ status: 'active' })
})

it('keeps state intact when writing fails and allows a later retry', async () => {
  const store = fixture()
  const persist = vi.fn(async () => {})
  persist.mockRejectedValueOnce(new Error('Disk unavailable'))
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const actions = bookingActions(store, persist)
  try {
    await expect(actions.create(input)).rejects.toMatchObject({ code: 'STORAGE_ERROR' })
    expect(store.bookings).toEqual([])
    await expect(actions.create(input)).resolves.toMatchObject({ quantity: 3 })
  } finally {
    log.mockRestore()
  }
})

it.each([4, 5, 6, 0, -1, 1.5])(
  'rejects server quantity %s without persisting',
  async (quantity) => {
    const store = fixture()
    const persist = vi.fn(async () => {})
    const actions = bookingActions(store, persist)
    await expect(async () => actions.create({ ...input, quantity })).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Укажите целое число от 1 до 3.',
    })
    expect(store.bookings).toHaveLength(0)
    expect(persist).not.toHaveBeenCalled()
  },
)
