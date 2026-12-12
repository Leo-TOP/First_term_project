export function isValidQuantity(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5
}

export function parseFormQuantity(value: unknown): number {
  if (typeof value !== 'string') {
    throw new Error('Количество мест должно быть строкой из поля формы.')
  }

  const trimmed = value.trim()
  if (trimmed === '') {
    throw new Error('Укажите количество мест.')
  }

  const quantity = Number(trimmed)
  if (!isValidQuantity(quantity)) {
    throw new Error('Количество мест должно быть целым числом от 1 до 5.')
  }

  return quantity
}
