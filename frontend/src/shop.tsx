import { useState } from 'react'
import { Shuffle, Plus, Minus, SlidersHorizontal, ArrowUpRight, ShoppingBag, CircleCheck } from 'lucide-react'
import { api, useData } from './api'
import { Empty, Loading, ErrorNotice, Modal, Form, Field, Pages, SearchBox, Table, str } from './ui'
import { Bag, Valley } from './art'
import {
  money,
  when,
  subtotal,
  changeCart,
  labels,
  type Profile,
  type Refresh,
  type Cart,
  type Product,
  type Catalog,
  type Order,
} from './model'

export type Screen = { profile: Profile; refresh: Refresh; revision: number }
type StoreProps = Screen & { cart: Cart; setCart: (cart: Cart) => void }
export function useCatalog(all: boolean, revision: number) {
  const [q, search] = useState(''),
    [category, filter] = useState('')
  const [min, from] = useState(''),
    [max, to] = useState('')
  const [available, toggle] = useState(false),
    [expanded, expand] = useState(false)
  const [page, set] = useState(0)
  const params = new URLSearchParams({
    q,
    category,
    min: min || '0',
    max: max || '100000000',
    available: String(available),
    page: String(page),
    all: String(all),
  })
  const { data, error } = useData<Catalog>('/products?' + params, revision)
  const controls = (
    <>
      <div className="toolbar">
        <SearchBox
          value={q}
          onChange={(v) => {
            set(0)
            search(v)
          }}
        />
        <select
          value={category}
          aria-label="Categoría"
          onChange={(e) => {
            set(0)
            filter(e.target.value)
          }}
        >
          <option value="">Todas las categorías</option>
          {(data?.categories ?? (category ? [category] : [])).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <button
          className={'outline ' + (expanded || available || min || max ? 'selected' : '')}
          onClick={() => expand(!expanded)}
        >
          <SlidersHorizontal />
          Filtros
        </button>
      </div>
      {expanded && (
        <div className="filters">
          <label>
            Precio mínimo
            <input
              type="number"
              min="0"
              value={min}
              onChange={(e) => {
                set(0)
                from(e.target.value)
              }}
            />
          </label>
          <label>
            Precio máximo
            <input
              type="number"
              min="0"
              value={max}
              onChange={(e) => {
                set(0)
                to(e.target.value)
              }}
            />
          </label>
          <label className="row check">
            <input
              type="checkbox"
              checked={available}
              onChange={(e) => {
                set(0)
                toggle(e.target.checked)
              }}
            />
            Con stock
          </label>
          <button
            className="link"
            onClick={() => {
              set(0)
              from('')
              to('')
              toggle(false)
              filter('')
              search('')
            }}
          >
            Limpiar filtros
          </button>
        </div>
      )}
      <ErrorNotice error={error} />
      {!data && !error && <Loading />}
      {data && !data.count && <Empty>No hay productos que coincidan con la búsqueda.</Empty>}
    </>
  )
  return {
    data,
    controls,
    pages: <Pages page={page} set={set} more={(page + 1) * 24 < (data?.count ?? 0)} />,
  }
}

export function Shop(props: StoreProps & { notify: (msg: string) => void }) {
  const { cart, setCart, profile, revision, notify } = props
  const { data, controls, pages } = useCatalog(false, revision)
  const [random, open] = useState(false)
  const { inWindow, frequent, campaign } = profile
  function add(product: Product) {
    if (cart.length >= 50 && !cart.some((i) => i.product.id === product.id)) {
      notify('Máximo 50 productos distintos.')
      return
    }
    setCart(changeCart(cart, product, 1))
    notify(product.name + ' se agregó al carrito')
  }
  return (
    <>
      <section className="hero">
        <Valley />
        <div>
          <span className="eyebrow">{inWindow ? 'Promoción de temporada' : 'Café de especialidad'}</span>
          <h2>
            {inWindow
              ? frequent
                ? '15% en tu próxima compra'
                : '10% en cada pedido'
              : 'Descubre un nuevo origen'}
          </h2>
          <p>
            {inWindow
              ? 'Hasta el ' + when(campaign.endsAt) + (frequent ? ' · Incluye 5% por fidelidad' : '')
              : 'De las montañas de Colombia a tu taza.'}
          </p>
          <button onClick={() => open(true)}>
            <Shuffle />
            Pedido aleatorio {inWindow && '· −' + (frequent ? 55 : 50) + '%'}
          </button>
        </div>
      </section>
      {controls}
      {data && data.count > 0 && (
        <>
          <div className="row between section-title">
            <h2>Catálogo</h2>
            <small>
              {data.count} {data.count === 1 ? 'producto' : 'productos'}
            </small>
          </div>
          <div className="grid">
            {data.products.map((p) => {
              const current = cart.find((i) => i.product.id === p.id)?.quantity ?? 0
              const maxed = current >= Math.min(100, p.stock)
              return (
                <article key={p.id} className="card">
                  <Bag product={p} />
                  {p.stock <= 5 && (
                    <span className="tag warning">{p.stock ? p.stock + ' disponibles' : 'Agotado'}</span>
                  )}
                  <div className="cardinfo">
                    <small>{p.category}</small>
                    <h3>{p.name}</h3>
                    <p>{p.description}</p>
                    <div className="row between">
                      <strong>{money(p.price)}</strong>
                      <button
                        title="Agregar al carrito"
                        aria-label={'Agregar ' + p.name}
                        disabled={maxed}
                        onClick={() => add(p)}
                      >
                        <Plus />
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
          {pages}
        </>
      )}
      {random && <Basket {...props} random close={() => open(false)} />}
    </>
  )
}

export function Basket({
  random = false,
  cart,
  setCart,
  close,
  profile,
  refresh,
}: StoreProps & { random?: boolean; close: () => void }) {
  const [order, complete] = useState<Order>()
  const [key, setKey] = useState(() => crypto.randomUUID())
  const change = (p: Product, delta: number) => {
    setCart(changeCart(cart, p, delta))
    setKey(crypto.randomUUID())
  }
  const percentage = profile.inWindow ? (random ? 50 : 10) + (profile.frequent ? 5 : 0) : 0
  const sum = subtotal(cart)
  const discount = Math.round((sum * percentage) / 100)
  return (
    <Modal
      title={order ? 'Pedido registrado' : random ? 'Pedido aleatorio' : 'Tu carrito'}
      close={close}
      drawer={!random}
    >
      {order ? (
        <>
          <div className="success">
            <CircleCheck />
            Pedido #{order.id}
          </div>
          <Receipt order={order} />
          <button className="full" onClick={close}>
            Continuar
          </button>
        </>
      ) : !random && !cart.length ? (
        <Empty>
          <ShoppingBag />
          Tu carrito está vacío.
        </Empty>
      ) : (
        <Form
          label={random ? 'Confirmar pedido aleatorio' : 'Confirmar pedido'}
          save={async () => {
            const items = random ? [] : cart.map((i) => ({ productId: i.product.id, quantity: i.quantity }))
            const result = await api<Order>('/orders', 'POST', { random, items }, key)
            if (!random) setCart([])
            complete(result)
            refresh()
          }}
        >
          {random ? (
            <div className="random">
              <Shuffle />
              <h3>{percentage ? percentage + '% de descuento' : 'Sin descuento activo'}</h3>
              <p>
                Se registrará un pedido de una unidad al azar entre todos los productos disponibles. El precio
                dependerá de la selección y tu carrito quedará intacto.
              </p>
            </div>
          ) : (
            <>
              {cart.map(({ product: p, quantity }) => (
                <div className="cartline" key={p.id}>
                  <Bag product={p} />
                  <div>
                    <b>{p.name}</b>
                    <div className="row qty">
                      <button
                        type="button"
                        className="icon"
                        aria-label={'Restar ' + p.name}
                        onClick={() => change(p, -1)}
                      >
                        <Minus />
                      </button>
                      {quantity}
                      <button
                        type="button"
                        className="icon"
                        aria-label={'Sumar ' + p.name}
                        disabled={quantity >= Math.min(p.stock, 100)}
                        onClick={() => change(p, 1)}
                      >
                        <Plus />
                      </button>
                    </div>
                  </div>
                  <b>{money(p.price * quantity)}</b>
                </div>
              ))}
              <Total sum={sum} discount={discount} percent={percentage} total={sum - discount} />
            </>
          )}
          <small>El servidor confirma precios y descuentos al registrar la orden. Valores en COP.</small>
        </Form>
      )}
    </Modal>
  )
}

function Total({
  sum,
  discount,
  percent,
  total,
}: {
  sum: number
  discount: number
  percent: number
  total: number
}) {
  return (
    <div className="totals">
      <div className="row between">
        Subtotal <b>{money(sum)}</b>
      </div>
      <div className="row between">
        Descuento ({percent}%) <b>−{money(discount)}</b>
      </div>
      <div className="row between">
        <strong>Total</strong>
        <strong>{money(total)}</strong>
      </div>
    </div>
  )
}
function Receipt({ order: o }: { order: Order }) {
  return (
    <div className="receipt">
      <p>
        {when(o.registeredAt)} · {o.randomOrder ? 'Aleatorio' : 'Estándar'} · {labels[o.status]}
      </p>
      {o.items.map((i) => (
        <div className="row between" key={i.productId}>
          <span>
            {i.quantity} × {i.name}
          </span>
          <b>{money(i.quantity * i.unitPrice)}</b>
        </div>
      ))}
      <Total
        sum={o.subtotal}
        discount={o.discount}
        percent={o.basePercent + o.extraPercent}
        total={o.total}
      />
      {o.extraPercent > 0 && <small>Incluye el 5% adicional de cliente frecuente.</small>}
      {o.note && <p>Nota · {o.note}</p>}
    </div>
  )
}
export function HistoryView({ profile, revision, refresh }: Screen) {
  const [page, set] = useState(0)
  const [order, select] = useState<Order>()
  const [mode, choose] = useState<'view' | 'note' | 'cancel' | 'fulfill'>('view')
  const { data, error } = useData<Order[]>('/orders?page=' + page, revision)
  const admin = profile.user.role === 'ADMIN'
  const finish = () => {
    select(undefined)
    choose('view')
    refresh('Cambios guardados')
  }
  return (
    <>
      <p>
        {admin
          ? 'Consulta todos los pedidos de la tienda.'
          : profile.purchases +
            ' compras válidas · ' +
            (profile.frequent
              ? 'Cliente frecuente'
              : 'Faltan ' +
                (profile.campaign.threshold - profile.purchases) +
                ' para ser cliente frecuente.')}
      </p>
      <ErrorNotice error={error} />
      {!data && !error && <Loading />}
      {data &&
        (data.length ? (
          <Table columns={['Pedido', 'Fecha', 'Cliente', 'Estado', 'Total', 'Detalle']}>
            {data.map((o) => (
              <tr key={o.id}>
                <td>
                  <b>#{o.id}</b>
                  {o.randomOrder && <small>Aleatorio</small>}
                </td>
                <td>{when(o.registeredAt)}</td>
                <td>{o.customer}</td>
                <td>
                  <span className={'tag ' + o.status}>{labels[o.status]}</span>
                </td>
                <td>
                  <b>{money(o.total)}</b>
                </td>
                <td>
                  <button className="link" onClick={() => select(o)}>
                    Ver <ArrowUpRight />
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>No hay pedidos en esta página.</Empty>
        ))}
      <Pages page={page} set={set} more={data?.length === 25} />
      {order && (
        <Modal
          title={'Pedido #' + order.id}
          close={() => {
            select(undefined)
            choose('view')
          }}
        >
          <Receipt order={order} />
          {order.status === 'PLACED' &&
            (mode === 'view' ? (
              <div className="actions">
                <button className="outline" onClick={() => choose('note')}>
                  Editar nota
                </button>
                <button className="outline red" onClick={() => choose('cancel')}>
                  Anular
                </button>
                {admin && <button onClick={() => choose('fulfill')}>Entregar</button>}
              </div>
            ) : mode === 'note' ? (
              <Form
                label="Guardar nota"
                save={async (f) => {
                  await api('/orders/' + order.id, 'PATCH', { note: str(f, 'note') })
                  finish()
                }}
              >
                <Field
                  label="Nota del pedido"
                  name="note"
                  required={false}
                  maxLength={250}
                  value={order.note}
                />
              </Form>
            ) : (
              <Form
                danger={mode === 'cancel'}
                label={mode === 'cancel' ? 'Confirmar anulación' : 'Confirmar entrega'}
                save={async () => {
                  if (mode === 'cancel') await api('/orders/' + order.id, 'DELETE')
                  else await api('/admin/orders/' + order.id + '/fulfill', 'POST')
                  finish()
                }}
              >
                <p>
                  {mode === 'cancel'
                    ? 'Se devolverán las unidades al inventario.'
                    : 'Una vez entregado, el pedido quedará cerrado.'}
                </p>
              </Form>
            ))}
        </Modal>
      )}
    </>
  )
}
