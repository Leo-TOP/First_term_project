import { isRecord } from '../../shared/booking-input'

const key = 'hodi.filters.v1'
export const categoryLabels = {
  analysis: 'Разборы',
  training: 'Тренировки',
  tournaments: 'Мини-турниры',
}
export const levels = ['', 'Начальный', 'Клубный', 'Любой уровень']

export interface Filters {
  search: string
  category: string
  level: string
}

export function readFilters(): Filters | null {
  const text = sessionStorage.getItem(key)
  if (text === null) return null
  const value: unknown = JSON.parse(text)
  if (
    !isRecord(value) ||
    typeof value.search !== 'string' ||
    typeof value.category !== 'string' ||
    (value.category !== '' && !Object.hasOwn(categoryLabels, value.category)) ||
    typeof value.level !== 'string' ||
    !levels.includes(value.level)
  ) {
    throw new Error('Некорректные фильтры.')
  }
  return { search: value.search, category: value.category, level: value.level }
}

export function saveFilters(filters: Filters): void {
  sessionStorage.setItem(key, JSON.stringify(filters))
}
