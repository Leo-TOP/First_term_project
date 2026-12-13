import { afterEach, expect, it, vi } from 'vitest'
import { getBookings } from '../src/api/client'

afterEach(() => vi.unstubAllGlobals())

it('returns a decoded response on success', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([])))
  await expect(getBookings()).resolves.toEqual([])
})

it('rejects a successful response with invalid data', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ bookings: [] })))
  await expect(getBookings()).rejects.toThrow('неожиданном формате')
})

it('reports HTTP errors with their status and code', async () => {
  const body = { error: { code: 'STORAGE_ERROR', message: 'Не удалось прочитать данные.' } }
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body, { status: 500 })))
  await expect(getBookings()).rejects.toMatchObject({ status: 500, code: 'STORAGE_ERROR' })
})

it('propagates a network failure', async () => {
  const error = new TypeError('Network unavailable')
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(error))
  await expect(getBookings()).rejects.toBe(error)
})
