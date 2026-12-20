export type User = {
  id: number
  name: string
  email: string
  role: 'ADMIN' | 'CUSTOMER'
  enabled: boolean
  revision: number
}
export type Campaign = { startsAt: string; endsAt: string; enabled: boolean; threshold: number }
export type Profile = {
  user: User
  purchases: number
  campaign: Campaign
  frequent: boolean
  inWindow: boolean
}
export type Product = {
  id: number
  name: string
  sku: string
  category: string
  description: string
  price: number
  stock: number
  active: boolean
  revision: number
}
export type Catalog = { products: Product[]; categories: string[]; count: number }
export type Line = { productId: number; sku: string; name: string; quantity: number; unitPrice: number }
export type Order = {
  id: number
  accountId: number
  registeredAt: string
  customer: string
  items: Line[]
  note: string
  status: 'PLACED' | 'CANCELLED' | 'FULFILLED'
  basePercent: number
  extraPercent: number
  randomOrder: boolean
  subtotal: number
  total: number
  discount: number
}
export type Rank = { id: number; label: string; value: number }
export type Report = { active: Product[]; customers: Rank[]; products: Rank[] }
export type Movement = {
  id: number
  time: string
  actor: string
  sku: string
  delta: number
  balance: number
  reason: string
  orderId?: number
}
export type Audit = {
  id: number
  time: string
  actor: string
  action: string
  subject: string
  detail: string
}
export type Refresh = (message?: string) => void
export type Cart = { product: Product; quantity: number }[]
export function changeCart(cart: Cart, product: Product, delta: number): Cart {
  const next = cart.filter((i) => i.product.id !== product.id)
  const previous = cart.find((i) => i.product.id === product.id)
  const quantity = Math.min(100, product.stock, (previous?.quantity ?? 0) + delta)
  if (quantity <= 0) return next
  return previous
    ? cart.map((i) => (i.product.id === product.id ? { product, quantity } : i))
    : [...cart, { product, quantity }]
}
export const subtotal = (items: Cart) => items.reduce((sum, i) => sum + i.product.price * i.quantity, 0)
export const money = (n: number) => '$' + new Intl.NumberFormat('es-CO').format(n)
export const when = (value: string) =>
  new Date(value).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
export function dateInput(value: string) {
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
export const labels = { PLACED: 'Registrado', CANCELLED: 'Anulado', FULFILLED: 'Entregado' }
