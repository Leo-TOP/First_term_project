import type { IncomingMessage, ServerResponse } from 'node:http'
import { countRemaining } from '../shared/availability.ts'
import type { Store } from '../shared/types.ts'
import { HttpError, readJson, sendJson } from './http.ts'
import type { bookingActions } from './bookings.ts'

export async function handleRequest(
  request: IncomingMessage,
  response: ServerResponse,
  store: Store,
  actions: ReturnType<typeof bookingActions>,
): Promise<void> {
  const path = request.url?.split('?')[0] ?? ''
  const itemMatch = /^\/api\/items\/([^/]+)$/.exec(path)
  const bookingMatch = /^\/api\/bookings\/([^/]+)$/.exec(path)

  if (path !== '/api/items' && path !== '/api/bookings' && !itemMatch && !bookingMatch) {
    sendJson(response, 404, {
      error: { code: 'NOT_FOUND', message: 'Маршрут не найден.' },
    })
    return
  }

  const methods = bookingMatch ? ['PATCH'] : path === '/api/bookings' ? ['GET', 'POST'] : ['GET']
  if (!methods.includes(request.method ?? '')) {
    response.setHeader('Allow', methods.join(', '))
    sendJson(response, 405, {
      error: { code: 'METHOD_NOT_ALLOWED', message: 'Метод не поддерживается.' },
    })
    return
  }

  if (request.method === 'POST' || bookingMatch) {
    try {
      const body = await readJson(request)
      if (bookingMatch) {
        sendJson(response, 200, await actions.cancel(bookingMatch[1], body))
      } else {
        sendJson(response, 201, await actions.create(body))
      }
    } catch (error) {
      if (!(error instanceof HttpError)) throw error
      sendJson(response, error.status, { error: { code: error.code, message: error.message } })
    }
    return
  }

  if (path === '/api/items') {
    const items = store.items.map((item) => ({
      ...item,
      remaining: countRemaining(item, store.bookings),
    }))
    sendJson(response, 200, items)
    return
  }

  if (path === '/api/bookings') {
    const bookings = [...store.bookings].sort((a, b) => {
      const timeDifference = Date.parse(b.createdAt) - Date.parse(a.createdAt)
      if (timeDifference !== 0) return timeDifference
      return a.id.localeCompare(b.id, 'en')
    })
    sendJson(response, 200, bookings)
    return
  }

  const item = store.items.find((item) => item.id === itemMatch?.[1])
  if (!item) {
    sendJson(response, 404, {
      error: { code: 'NOT_FOUND', message: 'Встреча не найдена.' },
    })
    return
  }

  sendJson(response, 200, {
    ...item,
    remaining: countRemaining(item, store.bookings),
  })
}
