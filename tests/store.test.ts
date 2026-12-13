import { mkdtemp, readFile, rmdir, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { loadStore } from '../server/store'

let directory: string
let runtimePath: string

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'chess-store-'))
  runtimePath = join(directory, 'store.json')
})

afterEach(async () => {
  await unlink(runtimePath).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error
  })
  await rmdir(directory)
})

describe('loadStore', () => {
  it('initializes a missing file from the seed', async () => {
    const store = await loadStore(runtimePath)

    expect(store.items).toHaveLength(12)
    expect(store.bookings).toEqual([])
    expect(JSON.parse(await readFile(runtimePath, 'utf8'))).toEqual(store)
  })

  it('preserves existing bookings on another load', async () => {
    const store = await loadStore(runtimePath)
    store.bookings.push({
      id: 'booking-1',
      itemId: 'item-a',
      name: 'Алексей',
      email: 'alex@example.test',
      quantity: 2,
      comment: '<b>пример</b>',
      status: 'active',
      createdAt: '2026-12-12T09:00:00.000Z',
    })
    const saved = JSON.stringify(store)
    await writeFile(runtimePath, saved)

    expect(await loadStore(runtimePath, join(directory, 'missing-seed.json'))).toEqual(store)
    expect(await readFile(runtimePath, 'utf8')).toBe(saved)
  })

  it.each(['{broken', '{"items":[],"bookings":"invalid"}'])(
    'rejects damaged data without replacing the file (%s)',
    async (text) => {
      await writeFile(runtimePath, text)

      await expect(loadStore(runtimePath)).rejects.toThrow()
      expect(await readFile(runtimePath, 'utf8')).toBe(text)
    },
  )

  it('rejects invalid item fields', async () => {
    const store = await loadStore(runtimePath)
    const item = store.items[0]
    item.capacity = 2.5
    await writeFile(runtimePath, JSON.stringify(store))

    await expect(loadStore(runtimePath)).rejects.toThrow('Неверная структура')
  })

  it('propagates read failures other than a missing file', async () => {
    await expect(loadStore(directory)).rejects.toThrow()
  })
})
