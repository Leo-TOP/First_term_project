import type { IncomingMessage, ServerResponse } from 'node:http'
import { readFile } from 'node:fs/promises'

const dist = new URL('../dist/', import.meta.url)
const mediaTypes: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  png: 'image/png',
}

export async function servePage(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const path = request.url?.split('?')[0]
  const asset = /^\/assets\/([\w-]+\.(?:js|css|png))$/.exec(path ?? '')
  const file = path === '/' ? 'index.html' : asset ? `assets/${asset[1]}` : undefined
  if (!file) {
    response.writeHead(404).end('Страница не найдена.')
    return
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  try {
    const content = await readFile(new URL(file, dist))
    response.writeHead(200, {
      'Content-Type': mediaTypes[file.split('.').at(-1) ?? ''],
      'Content-Length': content.length,
    })
    response.end(request.method === 'HEAD' ? undefined : content)
  } catch (error) {
    if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') throw error
    response.writeHead(404).end('Файл не найден.')
  }
}
