import { describe, expect, it } from 'vitest'
import { isValidQuantity, parseFormQuantity } from '../src/domain/validation'

describe('isValidQuantity', () => {
  it.each([1, 2, 5])('accepts %s', (value) => {
    expect(isValidQuantity(value)).toBe(true)
  })

  it.each([0, -1, 2.5, 6, '2', '', null, undefined, NaN, Infinity, true, {}, []])(
    'rejects %j',
    (value) => {
      expect(isValidQuantity(value)).toBe(false)
    },
  )
})

describe('parseFormQuantity', () => {
  it.each([
    ['1', 1],
    [' 2 ', 2],
    ['5', 5],
  ])('converts %j to %s', (value, expected) => {
    expect(parseFormQuantity(value)).toBe(expected)
  })

  it.each(['', '   ', 'abc', '0', '2.5', '6', null, undefined, 2, true, {}, []])(
    'rejects %j',
    (value) => {
      expect(() => parseFormQuantity(value)).toThrow(Error)
    },
  )

  it('explains that an empty quantity is required', () => {
    expect(() => parseFormQuantity('   ')).toThrow('Укажите количество мест.')
  })
})
