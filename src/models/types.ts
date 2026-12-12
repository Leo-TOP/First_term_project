export interface Meeting {
  id: string
  title: string
  category: 'analysis' | 'training' | 'tournaments'
  description: string
  feature: 'Начальный' | 'Любой уровень' | 'Клубный'
  capacity: number
}

export interface Item extends Meeting {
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
