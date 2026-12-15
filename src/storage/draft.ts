import { isRecord } from '../../shared/booking-input'

const key = 'hodi.draft.v1:defense'
export const fields = ['name', 'email', 'quantity', 'comment'] as const
export type Draft = Record<(typeof fields)[number], string> & { itemId: string | null }

export function readDraft(): Draft | null {
  const text = localStorage.getItem(key)
  if (text === null) return null
  const draft: unknown = JSON.parse(text)
  if (
    !isRecord(draft) ||
    (draft.itemId !== null && typeof draft.itemId !== 'string') ||
    typeof draft.name !== 'string' ||
    draft.name.length > 60 ||
    typeof draft.email !== 'string' ||
    draft.email.length > 120 ||
    typeof draft.quantity !== 'string' ||
    draft.quantity.length > 32 ||
    typeof draft.comment !== 'string' ||
    draft.comment.length > 200
  ) {
    throw new Error('Некорректный черновик.')
  }
  const { itemId, name, email, quantity, comment } = draft
  return { itemId, name, email, quantity, comment }
}

export function saveDraft(draft: Draft): void {
  localStorage.setItem(key, JSON.stringify(draft))
}

export function removeDraft(): void {
  localStorage.removeItem(key)
}
