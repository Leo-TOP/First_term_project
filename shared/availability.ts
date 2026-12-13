import type { Booking, Item } from './types.ts'

export function countRemaining(meeting: Item, bookingList: ReadonlyArray<Booking>): number {
  const bookedQuantity = bookingList
    .filter((booking) => booking.itemId === meeting.id && booking.status === 'active')
    .reduce((sum, booking) => sum + booking.quantity, 0)
  return meeting.capacity - bookedQuantity
}
