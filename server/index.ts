import { createServer } from 'node:http'
import { loadStore } from './store.ts'
import { handleRequest } from './routes.ts'
import { bookingActions } from './bookings.ts'
import { sendJson } from './http.ts'
import { servePage } from './static.ts'

try {
  const store = await loadStore()
  const actions = bookingActions(store)
  const port = Number(process.env.PORT ?? 3000)

  const server = createServer((request, response) => {
    const path = request.url?.split('?')[0]
    const reply =
      path === '/api' || path?.startsWith('/api/')
        ? handleRequest(request, response, store, actions)
        : servePage(request, response)
    void reply.catch((error: unknown) => {
      console.error(error)
      if (response.headersSent || response.destroyed) {
        response.destroy()
        return
      }
      sendJson(response, 500, {
        error: { code: 'INTERNAL_ERROR', message: 'Не удалось обработать запрос.' },
      })
    })
  })

  server.on('error', (error) => {
    console.error('Failed to start the server.', error)
    process.exitCode = 1
  })

  server.listen(port, () => {
    console.log(`Server listening at http://localhost:${port}`)
  })
} catch (error: unknown) {
  console.error('Failed to load application data.', error)
  process.exitCode = 1
}
