export interface Store {
  items: Item[]
  bookings: Booking[]
}

export interface Item {
  id: string
  title: string
  category: 'analysis' | 'training' | 'tournaments'
  description: string
  feature: 'Начальный' | 'Любой уровень' | 'Клубный'
  capacity: number
}

export interface Meeting extends Item {
  remaining: number
}

export interface BookingInput {
  itemId: string
  name: string
  email: string
  quantity: number
  comment?: string
}

export interface Booking {
  id: string
  itemId: string
  name: string
  email: string
  quantity: number
  comment: string
  status: 'active' | 'cancelled'
  createdAt: string
}
