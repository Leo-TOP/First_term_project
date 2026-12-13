import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Store } from '../shared/types.ts'
import { isRecord } from '../shared/booking-input.ts'
import { isBooking, isItem } from '../shared/records.ts'
import { countRemaining } from '../shared/availability.ts'

const defaultSeedPath = fileURLToPath(new URL('../data/seed.json', import.meta.url))

function parseStore(text: string): Store {
  const value: unknown = JSON.parse(text)
  if (
    !isRecord(value) ||
    !Array.isArray(value.items) ||
    !value.items.every(isItem) ||
    !Array.isArray(value.bookings) ||
    !value.bookings.every(isBooking)
  ) {
    throw new Error('Неверная структура файла данных.')
  }

  const items = value.items
  const bookings = value.bookings
  const itemIds = new Set(items.map((item) => item.id))
  const bookingIds = new Set(bookings.map((booking) => booking.id))
  if (
    itemIds.size !== items.length ||
    bookingIds.size !== bookings.length ||
    bookings.some((booking) => !itemIds.has(booking.itemId)) ||
    items.some((item) => countRemaining(item, bookings) < 0)
  ) {
    throw new Error('Нарушена целостность данных встреч или заявок.')
  }

  return { items, bookings }
}

export function runtimeFile(): string {
  return resolve(process.env.DATA_FILE ?? '.runtime/store.json')
}

export async function saveStore(store: Store, path = runtimeFile()): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  const temporary = `${path}.${randomUUID()}.tmp`
  try {
    await writeFile(temporary, JSON.stringify(store, null, 2) + '\n', { flag: 'wx' })
    await rename(temporary, path)
  } finally {
    await unlink(temporary).catch(() => undefined)
  }
}

export async function seedStore(): Promise<void> {
  const store = parseStore(await readFile(defaultSeedPath, 'utf8'))
  await saveStore(store)
}

export async function loadStore(
  runtimePath = runtimeFile(),
  seedPath = defaultSeedPath,
): Promise<Store> {
  let text: string
  try {
    text = await readFile(runtimePath, 'utf8')
  } catch (error: unknown) {
    if (!isRecord(error) || error.code !== 'ENOENT') throw error

    const initial = parseStore(await readFile(seedPath, 'utf8'))
    await mkdir(dirname(runtimePath), { recursive: true })
    await writeFile(runtimePath, JSON.stringify(initial, null, 2) + '\n', {
      encoding: 'utf8',
      flag: 'wx',
    })
    return initial
  }

  return parseStore(text)
}
