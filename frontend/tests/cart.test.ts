import { test } from 'node:test'
import assert from 'node:assert/strict'
import { changeCart, subtotal, dateInput, type Product } from '../src/model.ts'

const coffee: Product = {
  id: 1,
  sku: 'A',
  name: 'A',
  category: 'Molido',
  description: '',
  price: 10500,
  stock: 2,
  active: true,
  revision: 0,
}
test('el carrito agrupa cantidades y respeta el inventario', () => {
  const one = changeCart([], coffee, 1)
  const two = changeCart(one, coffee, 1)
  assert.equal(one[0].quantity, 1)
  assert.deepEqual(changeCart(two, coffee, 1), two)
  assert.equal(subtotal(two), 21000)
  assert.deepEqual(changeCart(one, coffee, -1), [])
})
test('no permite cantidades negativas, agotados ni más de 100 unidades', () => {
  assert.deepEqual(changeCart([], coffee, -1), [])
  assert.deepEqual(changeCart([], { ...coffee, stock: 0 }, 1), [])
  assert.equal(changeCart([], { ...coffee, stock: 300 }, 150)[0].quantity, 100)
})
test('mantiene los productos independientes', () => {
  const cart = changeCart(changeCart([], coffee, 1), { ...coffee, id: 2, price: 20000 }, 2)
  assert.equal(subtotal(cart), 50500)
  assert.equal(changeCart(cart, coffee, -1)[0].product.id, 2)
})
test('el horario local conserva el instante en la conversión de ida y vuelta', () => {
  const value = '2026-12-19T05:00:00.000Z'
  assert.equal(new Date(dateInput(value)).toISOString(), value)
})
