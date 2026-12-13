import css from './item-card.css?inline'
import type { Meeting } from '../../shared/types'
import { categoryLabels } from '../storage/filters'

export class MeetingCard extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' })
  private item?: Meeting
  private selected = false

  constructor() {
    super()
    this.root.innerHTML = `
      <style></style>
      <article class="card">
        <p class="card__category"></p>
        <h3 class="card__title"></h3>
        <p class="card__description"></p>
        <div class="card__footer">
          <div class="card__meta"><span class="card__level"></span><strong class="card__remaining"></strong></div>
          <button type="button"></button>
        </div>
      </article>
    `
    this.element('style').textContent = css
  }

  private element(selector: string): HTMLElement {
    const node = this.root.querySelector<HTMLElement>(selector)
    if (!node) throw new Error('Отсутствует элемент карточки: ' + selector)
    return node
  }

  setMeeting(item: Meeting, selected: boolean): void {
    this.item = item
    this.selected = selected
    this.element('.card').dataset.selected = String(selected)
    this.element('.card__category').textContent =
      categoryLabels[item.category] + (selected ? ' · Выбрано' : '')
    this.element('.card__title').textContent = item.title
    this.element('.card__description').textContent = item.description
    this.element('.card__level').textContent = item.feature
    this.element('.card__remaining').textContent =
      item.remaining === 0
        ? 'Свободных мест нет'
        : `Свободно: ${item.remaining} из ${item.capacity}`
    const button = this.element('button')
    button.textContent = selected ? 'Записаться' : 'Выбрать'
    button.setAttribute('aria-label', button.textContent + ': ' + item.title)
  }

  private onClick = (event: Event): void => {
    if (!this.item || !(event.target instanceof Element)) return
    const button = event.target.closest('button')
    if (!button && (this.selected || this.ownerDocument.getSelection()?.toString())) return
    this.dispatchEvent(
      new CustomEvent(this.selected ? 'meeting-booking-request' : 'meeting-select', {
        detail: this.item.id,
        bubbles: true,
        composed: true,
      }),
    )
  }

  connectedCallback(): void {
    this.root.addEventListener('click', this.onClick)
  }

  disconnectedCallback(): void {
    this.root.removeEventListener('click', this.onClick)
  }
}

customElements.define('meeting-card', MeetingCard)
