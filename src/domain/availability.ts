// Расчёт остатка. R5, R6; проверки U1–U2.
import type { Booking, Meeting } from '../models/types'

export function countRemaining(meeting: Meeting, bookingList: ReadonlyArray<Booking>): number {
  const bookedQuantity = bookingList
    .filter((booking) => booking.itemId === meeting.id && booking.status === 'active')
    .reduce((sum, booking) => sum + booking.quantity, 0)
  return meeting.capacity - bookedQuantity
}
