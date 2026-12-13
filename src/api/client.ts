import { isRecord } from '../../shared/booking-input'
import { isBooking, isMeeting } from '../../shared/records'
import type { Booking, BookingInput, Meeting } from '../../shared/types'

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

function arrayOf<T>(guard: (value: unknown) => value is T) {
  return (value: unknown): value is T[] => Array.isArray(value) && value.every(guard)
}

export async function request<T>(
  path: string,
  guard: (value: unknown) => value is T,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(path, options)
  const data: unknown = await response.json().catch(() => undefined)
  if (!response.ok) {
    const error = isRecord(data) ? data.error : undefined
    const code = isRecord(error) && typeof error.code === 'string' ? error.code : 'HTTP_ERROR'
    const message =
      isRecord(error) && typeof error.message === 'string'
        ? error.message
        : 'Сервер не смог обработать запрос.'
    throw new ApiError(response.status, code, message)
  }
  if (!guard(data)) throw new Error('Сервер вернул данные в неожиданном формате.')
  return data
}

export const getItems = (): Promise<Meeting[]> => request('/api/items', arrayOf(isMeeting))
export const getBookings = (): Promise<Booking[]> => request('/api/bookings', arrayOf(isBooking))

function sendBooking(path: string, method: 'POST' | 'PATCH', body: unknown): Promise<Booking> {
  return request(path, isBooking, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export const createBooking = (input: BookingInput): Promise<Booking> =>
  sendBooking('/api/bookings', 'POST', input)

export const cancelBooking = (id: string): Promise<Booking> =>
  sendBooking('/api/bookings/' + encodeURIComponent(id), 'PATCH', { status: 'cancelled' })
