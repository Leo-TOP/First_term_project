import { describe, expect, it } from 'vitest'
import { countRemaining } from '../src/domain/availability'
import type { Booking, Meeting } from '../src/models/types'

const meeting: Meeting = {
  id: 'item-a',
  title: 'Куда пропала фигура?',
  category: 'analysis',
  description: 'Разберём учебные позиции с незащищёнными фигурами и простыми угрозами.',
  feature: 'Начальный',
  capacity: 5,
}

const booking: Booking = {
  id: 'booking-1',
  itemId: 'item-a',
  name: 'Алексей',
  email: 'alex@example.test',
  quantity: 2,
  comment: '',
  status: 'active',
  createdAt: '2026-12-12T09:00:00.000Z',
}

describe('countRemaining', () => {
  it('returns the full capacity when there are no bookings', () => {
    expect(countRemaining(meeting, [])).toBe(5)
  })

  it('sums quantities from multiple active bookings for the meeting', () => {
    const bookings: Booking[] = [booking, { ...booking, id: 'booking-2', quantity: 1 }]

    expect(countRemaining(meeting, bookings)).toBe(2)
  })

  it('ignores cancelled bookings', () => {
    const bookings: Booking[] = [{ ...booking, status: 'cancelled' }]

    expect(countRemaining(meeting, bookings)).toBe(5)
  })

  it('ignores active bookings for another meeting', () => {
    const bookings: Booking[] = [{ ...booking, itemId: 'item-b' }]

    expect(countRemaining(meeting, bookings)).toBe(5)
  })

  it('counts only matching active bookings in a mixed list', () => {
    const bookings: Booking[] = [
      booking,
      { ...booking, id: 'booking-2', status: 'cancelled', quantity: 1 },
      { ...booking, id: 'booking-3', itemId: 'item-b', quantity: 3 },
    ]

    expect(countRemaining(meeting, bookings)).toBe(3)
  })

  it('returns zero when all places are booked', () => {
    expect(countRemaining(meeting, [{ ...booking, quantity: 5 }])).toBe(0)
  })

  it('uses the supplied capacity for another meeting', () => {
    const otherMeeting: Meeting = { ...meeting, id: 'item-b', capacity: 8 }
    const bookings: Booking[] = [{ ...booking, itemId: 'item-b', quantity: 3 }]

    expect(countRemaining(otherMeeting, bookings)).toBe(5)
  })

  it('leaves the meeting and booking list unchanged', () => {
    const inputMeeting = { ...meeting }
    const bookings: Booking[] = [
      { ...booking },
      { ...booking, id: 'booking-2', status: 'cancelled' },
    ]
    const originalMeeting = structuredClone(inputMeeting)
    const originalBookings = structuredClone(bookings)

    countRemaining(inputMeeting, bookings)

    expect(inputMeeting).toEqual(originalMeeting)
    expect(bookings).toEqual(originalBookings)
  })
})
