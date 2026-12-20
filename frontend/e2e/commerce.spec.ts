import { test, expect, type Page, type APIRequestContext } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const adminEmail = process.env.ADMIN_EMAIL!,
  adminPassword = process.env.ADMIN_PASSWORD!
const credentials = () => ({ email: randomUUID() + '@example.test', password: randomUUID() })
const csrf = async (client: APIRequestContext) => ({
  'X-CSRF-TOKEN': (await (await client.get('/api/csrf')).json()).token,
})
async function login(client: APIRequestContext, email: string, password: string) {
  const res = await client.post('/api/login', { headers: await csrf(client), form: { email, password } })
  expect(res.status()).toBe(204)
}
async function register(client: APIRequestContext) {
  const user = credentials()
  const res = await client.post('/api/register', {
    headers: await csrf(client),
    data: { ...user, name: 'Comprador' },
  })
  expect(res.status()).toBe(201)
  const account = await res.json()
  expect(account.role).toBe('CUSTOMER')
  expect(JSON.stringify(account)).not.toContain('password')
  await login(client, user.email, user.password)
  return account
}

test('cliente en móvil · registro, búsqueda, compra, nota y anulación', async ({ page }) => {
  const user = credentials()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await button(page, 'Crea una cuenta').click()
  await page.getByLabel('Nombre', { exact: true }).fill('Prueba móvil')
  await page.getByLabel('Correo electrónico').fill(user.email)
  await page.getByLabel('Contraseña').fill(user.password)
  await button(page, 'Crear cuenta').click()
  await expect(page.getByText('Catálogo')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.getByRole('searchbox').fill('HUI-01')
  await expect(page.getByRole('article')).toHaveCount(1)
  await button(page, 'Agregar Huila Rosado').click()
  await button(page, 'Abrir carrito').click()
  await button(page, 'Confirmar pedido').click()
  await expect(page.getByRole('dialog')).toContainText('37.800')
  await button(page, 'Continuar').click()
  await button(page, 'Abrir menú').click()
  await expect(button(page, 'Usuarios')).toHaveCount(0)
  await button(page, 'Mis pedidos').click()
  await button(page, 'Ver').click()
  await button(page, 'Editar nota').click()
  await page.getByLabel('Nota del pedido').fill('Recoger en tienda')
  await button(page, 'Guardar nota').click()
  await button(page, 'Ver').click()
  await expect(page.getByRole('dialog')).toContainText('Recoger en tienda')
  await button(page, 'Anular').click()
  await button(page, 'Confirmar anulación').click()
  await expect(page.getByText('Anulado', { exact: true })).toBeVisible()
})

test('administración · alta, inventario, baja lógica, promociones, reportes y auditoría', async ({
  page,
}) => {
  const sku = 'E2E-' + randomUUID().slice(0, 8)
  await page.goto('/')
  await page.getByLabel('Correo electrónico').fill(adminEmail)
  await page.getByLabel('Contraseña').fill(adminPassword)
  await button(page, 'Iniciar sesión').click()
  await button(page, 'Productos').click()
  await button(page, 'Nuevo producto').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Nombre').fill('Lote de prueba')
  await dialog.getByLabel('SKU').fill(sku)
  await dialog.getByLabel('Categoría').fill('Pruebas')
  await dialog.getByLabel('Precio en COP').fill('21900')
  await dialog.getByLabel('Stock inicial').fill('3')
  await button(page, 'Guardar producto').click()
  await expect(dialog).not.toBeVisible()
  await button(page, 'Inventario').click()
  await page.getByRole('searchbox').fill(sku)
  await expect(page.getByRole('row')).toHaveCount(2)
  await button(page, 'Ajustar').click()
  await dialog.getByLabel('Cambio en unidades').fill('6')
  await dialog.getByLabel('Motivo').fill('Prueba de entrada')
  await button(page, 'Registrar movimiento').click()
  await expect(page.getByRole('cell', { name: '9', exact: true })).toBeVisible()
  await button(page, 'Productos').click()
  await page.getByRole('searchbox').fill(sku)
  await expect(page.getByRole('row')).toHaveCount(2)
  await button(page, 'Editar').click()
  await dialog.getByLabel('Activo en la tienda').uncheck()
  await button(page, 'Guardar producto').click()
  await expect(page.getByText('Inactivo', { exact: true })).toBeVisible()
  await button(page, 'Promociones').click()
  await expect(page.getByText('Vigente ahora')).toBeVisible()
  await button(page, 'Reportes').click()
  await expect(page.getByText('Top 5 más vendidos')).toBeVisible()
  await expect(page.getByText(sku)).toHaveCount(0)
  await button(page, 'Auditoría').click()
  await expect(page.getByText('Ajuste de stock').first()).toBeVisible()
  await button(page, 'Cerrar sesión').click()
  await expect(button(page, 'Iniciar sesión')).toBeVisible()
})

test('API · CSRF, roles, propiedad de pedidos, revocación y precio controlado por servidor', async ({
  request,
  playwright,
  baseURL,
}) => {
  const admin = await playwright.request.newContext({ baseURL }),
    other = await playwright.request.newContext({ baseURL })
  expect((await request.get('/api/products')).status()).toBe(401)
  expect((await request.post('/api/register', { data: {} })).status()).toBe(403)
  const attack = { ...credentials(), name: 'Comprador', role: 'ADMIN' }
  expect((await request.post('/api/register', { data: attack, headers: await csrf(request) })).status()).toBe(
    400
  )
  const customer = await register(request)
  expect((await request.get('/api/admin/users')).status()).toBe(403)
  expect((await request.get('/api/products?all=true')).status()).toBe(403)
  await register(other)
  await login(admin, adminEmail, adminPassword)
  const headers = { ...(await csrf(request)), 'Idempotency-Key': randomUUID() }
  const data = { random: true, items: [] }
  expect((await request.post('/api/orders', { headers, data: { ...data, total: 0 } })).status()).toBe(400)
  const res = await request.post('/api/orders', { headers, data })
  expect(res.status()).toBe(201)
  const order = await res.json()
  expect(order.basePercent).toBe(50)
  expect(order.total).toBe(Math.floor(order.subtotal / 2))
  expect((await (await request.post('/api/orders', { headers, data })).json()).id).toBe(order.id)
  expect((await other.get('/api/orders/' + order.id)).status()).toBe(404)
  expect((await other.delete('/api/orders/' + order.id, { headers: await csrf(other) })).status()).toBe(404)
  const original = (await (await admin.get('/api/me')).json()).campaign
  const adminHeaders = await csrf(admin)
  const campaign = async (value: typeof original) => {
    expect((await admin.put('/api/admin/campaign', { headers: adminHeaders, data: value })).status()).toBe(
      200
    )
  }
  const repeat = async (expected: number) => {
    const next = await request.post('/api/orders', {
      headers: { ...headers, 'Idempotency-Key': randomUUID() },
      data,
    })
    expect(next.status()).toBe(201)
    const body = await next.json()
    expect(body.basePercent + body.extraPercent).toBe(expected)
    expect((await request.delete('/api/orders/' + body.id, { headers })).status()).toBe(200)
  }
  try {
    await campaign({ ...original, threshold: 1 })
    await repeat(55)
    await campaign({
      ...original,
      threshold: 1,
      startsAt: '2020-01-01T00:00:00Z',
      endsAt: '2020-01-02T00:00:00Z',
    })
    await repeat(0)
  } finally {
    await campaign(original)
  }
  const item = await admin.post('/api/admin/products', {
    headers: adminHeaders,
    data: {
      name: 'Baja de prueba',
      sku: randomUUID().slice(0, 12),
      price: 4000,
      category: 'Especial',
      description: '',
      initial: 1,
      active: true,
    },
  })
  expect(item.status()).toBe(201)
  const product = await item.json()
  const path = '/api/products/' + product.id
  expect((await request.get(path)).status()).toBe(200)
  expect(
    (
      await admin.delete('/api/admin/products/' + product.id + '?revision=0', { headers: adminHeaders })
    ).status()
  ).toBe(200)
  expect((await request.get(path)).status()).toBe(404)
  expect((await (await admin.get(path)).json()).active).toBe(false)
  const { name, email, role, revision } = customer
  expect(
    (
      await admin.put('/api/admin/users/' + customer.id, {
        headers: await csrf(admin),
        data: { name, email, role, revision, enabled: false },
      })
    ).status()
  ).toBe(200)
  expect((await request.get('/api/me')).status()).toBe(401)
  expect((await admin.delete('/api/orders/' + order.id, { headers: await csrf(admin) })).status()).toBe(200)
  await other.dispose()
  await admin.dispose()
})
