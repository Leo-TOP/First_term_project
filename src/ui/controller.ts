import { validateBooking } from '../../shared/booking-input'
import type { Booking, Meeting } from '../../shared/types'
import { ApiError, cancelBooking, createBooking, getBookings, getItems } from '../api/client'
import { MeetingCard } from '../components/item-card'
import { parseFormQuantity } from '../domain/validation'
import { fields, readDraft, removeDraft, saveDraft } from '../storage/draft'
import { readFilters, saveFilters } from '../storage/filters'

function element<T extends HTMLElement>(id: string): T {
  const node = document.querySelector<T>('#' + id)
  if (!node) throw new Error('Отсутствует элемент: ' + id)
  return node
}

function statusLabel(status: Booking['status']): string {
  return status === 'active' ? 'Действует' : 'Отменена'
}
function node(tag: string, value: string, className = ''): HTMLElement {
  const result = document.createElement(tag)
  result.className = className
  result.textContent = value
  return result
}

export async function start(): Promise<void> {
  const form = element<HTMLFormElement>('booking-form')
  const search = element<HTMLInputElement>('search')
  const level = element<HTMLSelectElement>('level')
  const categories = element('categories')
  const catalogue = element('catalogue')
  const catalogueState = element('catalogue-state')
  const bookingState = element('booking-state')
  const bookingList = element('booking-list')
  const more = element<HTMLButtonElement>('more')
  const retry = element<HTMLButtonElement>('retry')
  const reset = element<HTMLButtonElement>('reset-filters')
  const notice = element('notice')
  const reserve = element('reserve')
  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')
  if (!submit) throw new Error('Отсутствует кнопка бронирования.')
  const cards = new Map<string, MeetingCard>()
  let items: Meeting[] = []
  let bookings: Booking[] = []
  let selectedId: string | null = null
  let category = ''
  let expanded = false
  let loading = false
  let catalogueError = ''
  let catalogueFailed = false
  let bookingsFailed = false
  let itemsLoaded = false
  let bookingsLoaded = false
  let refreshRequired = false
  let pending = false

  const field = (name: (typeof fields)[number]) =>
    form.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement

  const commentCounter = node('span', '0 / 200', 'muted')
  commentCounter.id = 'comment-counter'
  field('comment').insertAdjacentElement('afterend', commentCounter)
  field('comment').setAttribute('aria-describedby', 'comment-error comment-counter')

  function updateCommentCounter(): void {
    commentCounter.textContent = field('comment').value.length + ' / 200'
  }

  field('comment').addEventListener('input', updateCommentCounter)
  form.addEventListener('reset', () => queueMicrotask(updateCommentCounter))
  function inform(message: string, error = false): void {
    notice.hidden = !message
    notice.dataset.error = String(error)
    notice.textContent = message
  }

  function storeNotice(action: () => void, message: string): boolean {
    try {
      action()
      return true
    } catch {
      inform(message, true)
      return false
    }
  }

  function errorFor(name: (typeof fields)[number], message = ''): void {
    const target = element(name + '-error')
    target.textContent = message
    target.hidden = !message
    field(name).setAttribute('aria-invalid', String(Boolean(message)))
  }

  const selected = () => items.find((item) => item.id === selectedId)

  function updateSelection(): void {
    const item = selected()
    element('selection').hidden = !item
    reserve.hidden = !item
    element('selection-prompt').hidden = Boolean(item)
    submit!.disabled =
      pending || loading || catalogueFailed || refreshRequired || !item || item.remaining === 0
    submit!.textContent = pending ? 'Подождите…' : 'Забронировать места'
    if (!item) return
    element('selection-title').textContent = item.title
    element('detail-title').textContent = item.title
    element('detail-description').textContent = item.description
    element('detail-level').textContent = item.feature
    element('detail-remaining').textContent = item.remaining
      ? item.remaining + ' из ' + item.capacity
      : 'Свободных мест нет'
    element('capacity-note').textContent = item.remaining
      ? 'От 1 до ' + Math.min(item.remaining, 5) + ' мест на заявку.'
      : 'На эту встречу пока нельзя записаться.'
  }

  function renderCatalogue(): void {
    const query = search.value.trim().toLocaleLowerCase('ru')
    const matching = items.filter(
      (item) =>
        (!category || item.category === category) &&
        (!level.value || item.feature === level.value) &&
        [item.title, item.description].some((text) => text.toLocaleLowerCase('ru').includes(query)),
    )
    const visible = expanded ? matching : matching.slice(0, 4)
    for (const card of cards.values()) {
      if (card.isConnected && !visible.some((item) => cards.get(item.id) === card)) card.remove()
    }
    visible.forEach((item, index) => {
      let card = cards.get(item.id)
      if (!card) {
        card = new MeetingCard()
        cards.set(item.id, card)
      }
      card.setMeeting(item, item.id === selectedId)
      if (catalogue.children[index] !== card) {
        catalogue.insertBefore(card, catalogue.children[index] ?? null)
      }
    })
    for (const button of categories.querySelectorAll<HTMLButtonElement>('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.category === category))
    }
    element('catalogue-count').textContent = itemsLoaded
      ? visible.length + ' из ' + matching.length
      : ''
    more.hidden = matching.length <= 4
    more.textContent = expanded ? 'Показать меньше' : 'Показать ещё (' + (matching.length - 4) + ')'
    more.setAttribute('aria-expanded', String(expanded))
    reset.hidden = !itemsLoaded || !items.length || matching.length > 0
    catalogueState.textContent = loading
      ? 'Обновляем встречи…'
      : catalogueFailed
        ? catalogueError
        : !items.length
          ? 'Встреч пока нет.'
          : !matching.length
            ? 'По этим условиям ничего не нашлось.'
            : ''
    catalogueState.hidden = !catalogueState.textContent
    retry.hidden = !(catalogueFailed || bookingsFailed || refreshRequired)
    retry.disabled = loading || pending
    updateSelection()
  }

  function renderBookings(): void {
    bookingState.textContent = loading
      ? 'Обновляем заявки…'
      : bookingsFailed
        ? 'Не удалось загрузить заявки.'
        : !bookings.length
          ? 'Заявок пока нет.'
          : ''
    bookingState.hidden = !bookingState.textContent
    element('booking-count').textContent = bookingsLoaded ? String(bookings.length) : ''
    const activeId =
      document.activeElement instanceof HTMLButtonElement
        ? document.activeElement.dataset.cancel
        : undefined
    bookingList.replaceChildren(
      ...bookings.map((booking) => {
        const row = node('article', '', 'booking')
        row.dataset.cancelled = String(booking.status === 'cancelled')
        const heading = node('div', '', 'booking__heading')
        heading.append(
          node('h3', items.find((item) => item.id === booking.itemId)?.title ?? booking.itemId),
          node('span', statusLabel(booking.status), 'booking__status'),
        )
        const details = node('dl', '', 'booking__details')
        for (const [label, value] of [
          ['Участник', booking.name],
          ['Эл. почта', booking.email],
          ['Количество', String(booking.quantity)],
        ]) {
          const pair = node('div', '')
          pair.append(node('dt', label), node('dd', value))
          details.append(pair)
        }
        row.append(heading, details)
        if (booking.comment) {
          const comment = node('p', '', 'booking__comment')
          comment.append(
            node('strong', 'Комментарий'),
            document.createTextNode('\n' + booking.comment),
          )
          row.append(comment)
        }
        if (booking.status === 'active') {
          const button = document.createElement('button')
          button.type = 'button'
          button.dataset.cancel = booking.id
          button.textContent = 'Отменить заявку'
          button.disabled = pending || loading || refreshRequired
          row.append(button)
        }
        return row
      }),
    )
    if (activeId) {
      const replacement = [...bookingList.querySelectorAll<HTMLButtonElement>('button')].find(
        (button) => button.dataset.cancel === activeId,
      )
      if (replacement && !replacement.disabled) replacement.focus()
    }
  }

  async function refresh(): Promise<boolean> {
    loading = true
    renderCatalogue()
    renderBookings()
    const [itemResult, bookingResult] = await Promise.allSettled([getItems(), getBookings()])
    catalogueError =
      itemResult.status === 'rejected'
        ? 'Не удалось загрузить каталог: ' +
          (itemResult.reason instanceof Error
            ? itemResult.reason.message
            : String(itemResult.reason))
        : ''
    catalogueFailed = itemResult.status === 'rejected'
    bookingsFailed = bookingResult.status === 'rejected'
    if (itemResult.status === 'fulfilled') {
      items = itemResult.value
      itemsLoaded = true
      if (selectedId && !selected()) {
        selectedId = null
        inform('Выбранной встречи больше нет. Введённые данные сохранены.', true)
      }
    }
    if (bookingResult.status === 'fulfilled') {
      bookings = bookingResult.value
      bookingsLoaded = true
    }
    loading = false
    if (!catalogueFailed && !bookingsFailed) refreshRequired = false
    renderCatalogue()
    renderBookings()
    return !catalogueFailed && !bookingsFailed
  }

  function changeFilters(): void {
    expanded = false
    storeNotice(
      () => saveFilters({ search: search.value, category, level: level.value }),
      'Не удалось запомнить фильтры в этой вкладке.',
    )
    renderCatalogue()
  }

  search.addEventListener('input', changeFilters)
  level.addEventListener('change', changeFilters)
  categories.addEventListener('click', (event) => {
    if (!(event.target instanceof HTMLButtonElement) || event.target.dataset.category === undefined)
      return
    category = event.target.dataset.category
    changeFilters()
  })
  reset.addEventListener('click', () => {
    category = search.value = level.value = ''
    changeFilters()
    search.focus()
  })
  more.addEventListener('click', () => {
    expanded = !expanded
    renderCatalogue()
  })
  catalogue.addEventListener('defense-select', (event) => {
    if (!(event instanceof CustomEvent) || !items.some((item) => item.id === event.detail)) return
    selectedId = event.detail
    renderCatalogue()
  })
  function goToForm(): void {
    reserve.scrollIntoView({ block: 'start' })
    field('name').focus({ preventScroll: true })
  }
  element('go-to-form').addEventListener('click', (event) => {
    event.preventDefault()
    goToForm()
  })
  catalogue.addEventListener('meeting-booking-request', goToForm)
  element('deselect').addEventListener('click', () => {
    selectedId = null
    renderCatalogue()
    search.focus()
  })
  retry.addEventListener('click', () => {
    if (!loading && !pending)
      void refresh().then((ok) => inform(ok ? 'Данные обновлены.' : 'Обновление не удалось.', !ok))
  })
  element('save-draft').addEventListener('click', () => {
    if (
      storeNotice(
        () =>
          saveDraft({
            itemId: selectedId,
            name: field('name').value,
            email: field('email').value,
            quantity: field('quantity').value,
            comment: field('comment').value,
          }),
        'Не удалось сохранить черновик.',
      )
    )
      inform('Черновик сохранён.')
  })
  element('clear-form').addEventListener('click', () => {
    if (pending) return
    form.reset()
    selectedId = null
    fields.forEach((name) => errorFor(name))
    if (storeNotice(removeDraft, 'Не удалось удалить сохранённый черновик.'))
      inform('Форма очищена.')
    renderCatalogue()
    search.focus()
  })

  async function submitBooking(event: SubmitEvent): Promise<void> {
    event.preventDefault()
    const item = selected()
    if (!item || pending || loading || refreshRequired || catalogueFailed) return
    fields.forEach((name) => errorFor(name))
    const data = new FormData(form)
    let quantity: number
    try {
      quantity = parseFormQuantity(data.get('quantity'))
    } catch (error) {
      errorFor('quantity', error instanceof Error ? error.message : 'Проверьте количество мест.')
      field('quantity').focus()
      return
    }
    const input = validateBooking({
      itemId: item.id,
      name: data.get('name'),
      email: data.get('email'),
      quantity,
      comment: data.get('comment'),
    })
    if (!input.ok) {
      if (input.field && input.field !== 'itemId') {
        errorFor(input.field, input.message)
        field(input.field).focus()
      } else inform(input.message, true)
      return
    }
    if (quantity > item.remaining) {
      errorFor('quantity', 'Свободных мест: ' + item.remaining + '.')
      field('quantity').focus()
      return
    }
    pending = true
    updateSelection()
    renderBookings()
    try {
      const booking = await createBooking(input.value)
      form.reset()
      const cleared = storeNotice(removeDraft, 'Не удалось удалить сохранённый черновик.')
      const updated = await refresh()
      if (!updated) refreshRequired = true
      inform(
        'Записано: ' +
          item.title +
          ' (мест: ' +
          booking.quantity +
          ').' +
          (updated ? '' : ' Обновите список, чтобы увидеть заявку.') +
          (cleared ? '' : ' Не удалось удалить черновик.'),
        !updated || !cleared,
      )
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 409) {
          await refresh()
          errorFor('quantity', error.message)
          field('quantity').focus()
        }
        inform(error.message, true)
      } else {
        refreshRequired = true
        inform('Ответ не получен. Обновите список заявок перед повторной отправкой.', true)
      }
    } finally {
      pending = false
      renderCatalogue()
      renderBookings()
    }
  }

  form.addEventListener('submit', (event) => void submitBooking(event))
  bookingList.addEventListener('click', (event) => {
    if (
      !(event.target instanceof HTMLButtonElement) ||
      !event.target.dataset.cancel ||
      pending ||
      loading ||
      refreshRequired
    )
      return
    const id = event.target.dataset.cancel
    void (async () => {
      pending = true
      renderCatalogue()
      renderBookings()
      try {
        await cancelBooking(id)
        const updated = await refresh()
        if (!updated) refreshRequired = true
        inform(updated ? 'Заявка отменена.' : 'Заявка отменена. Обновите список.', !updated)
      } catch (error) {
        if (!(error instanceof ApiError)) refreshRequired = true
        inform(
          error instanceof ApiError ? error.message : 'Ответ не получен. Обновите список заявок.',
          true,
        )
      } finally {
        pending = false
        renderCatalogue()
        renderBookings()
      }
    })()
  })

  const restoration: string[] = []
  let storageError = false
  try {
    const saved = readFilters()
    if (saved) {
      search.value = saved.search
      category = saved.category
      level.value = saved.level
    }
  } catch {
    storageError = true
    restoration.push('Не удалось восстановить фильтры.')
  }
  try {
    const draft = readDraft()
    if (draft) {
      selectedId = draft.itemId
      fields.forEach((name) => {
        field(name).value = draft[name]
      })
      restoration.push('Черновик восстановлен.')
    }
  } catch {
    storageError = true
    restoration.push('Не удалось восстановить черновик.')
  }
  updateCommentCounter()
  inform(restoration.join(' '), storageError)
  await refresh()
}
