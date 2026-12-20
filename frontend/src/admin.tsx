import { useState } from 'react'
import { Pencil, Plus, ArrowLeftRight, History, PackageOpen } from 'lucide-react'
import { api, useData } from './api'
import { useCatalog, type Screen } from './shop'
import {
  money,
  when,
  dateInput,
  type Rank,
  type Product,
  type User,
  type Report,
  type Movement,
  type Audit,
} from './model'
import {
  Empty,
  Loading,
  ErrorNotice,
  Field,
  Form,
  Modal,
  Pages,
  SearchBox,
  Switch,
  Status,
  Table,
  str,
} from './ui'

export function Inventory({ stock, revision, refresh }: Screen & { stock: boolean }) {
  const { data, controls, pages } = useCatalog(true, revision)
  const [product, edit] = useState<Product | null>()
  const [history, show] = useState(0)
  const close = () => edit(undefined)
  return (
    <>
      <div className="row between intro">
        <p>
          {stock
            ? 'Registra entradas, salidas y correcciones.'
            : 'Gestiona precios y disponibilidad en la tienda.'}
        </p>
        {stock ? (
          <button className="outline" onClick={() => show(-1)}>
            <History />
            Movimientos
          </button>
        ) : (
          <button onClick={() => edit(null)}>
            <Plus />
            Nuevo producto
          </button>
        )}
      </div>
      {controls}
      {!!data?.products.length && (
        <Table columns={['Producto', 'Categoría', 'Precio', 'Stock', 'Estado', 'Acciones']}>
          {data.products.map((p) => (
            <tr key={p.id}>
              <td>
                <b>{p.name}</b>
                <small>{p.sku}</small>
              </td>
              <td>{p.category}</td>
              <td>{money(p.price)}</td>
              <td className={p.stock <= 5 ? 'red' : ''}>
                <b>{p.stock}</b>
              </td>
              <td>
                <Status active={p.active} />
              </td>
              <td>
                <div className="row">
                  <button className="link" onClick={() => edit(p)}>
                    {stock ? (
                      <>
                        <ArrowLeftRight />
                        Ajustar
                      </>
                    ) : (
                      <>
                        <Pencil />
                        Editar
                      </>
                    )}
                  </button>
                  {stock && (
                    <button className="icon" aria-label={'Historial ' + p.sku} onClick={() => show(p.id)}>
                      <History />
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
      {pages}
      {history !== 0 && (
        <Modal title="Movimientos" drawer close={() => show(0)}>
          <Movements product={Math.max(0, history)} revision={revision} />
        </Modal>
      )}
      {product !== undefined && (
        <Modal
          title={stock ? 'Ajustar inventario' : product ? 'Editar producto' : 'Nuevo producto'}
          close={close}
        >
          {stock && product ? (
            <Form
              label="Registrar movimiento"
              save={async (f) => {
                await api('/admin/products/' + product.id + '/movements', 'POST', {
                  delta: Number(f.get('delta')),
                  reason: str(f, 'reason'),
                })
                close()
                refresh('Inventario actualizado')
              }}
            >
              <p>
                {product.name} · {product.stock} unidades disponibles
              </p>
              <Field
                label="Cambio en unidades"
                type="number"
                name="delta"
                placeholder="Ej. 12 o −3"
                min={-product.stock}
                max={1000000 - product.stock}
              />
              <Field label="Motivo" name="reason" maxLength={140} />
            </Form>
          ) : (
            <Form
              label="Guardar producto"
              save={async (f) => {
                await api('/admin/products' + (product ? '/' + product.id : ''), product ? 'PUT' : 'POST', {
                  name: str(f, 'name'),
                  sku: str(f, 'sku'),
                  category: str(f, 'category'),
                  description: str(f, 'description'),
                  price: Number(f.get('price')),
                  active: f.has('active'),
                  initial: Number(f.get('initial')),
                  revision: product?.revision ?? 0,
                })
                close()
                refresh('Producto guardado')
              }}
            >
              <Field label="Nombre" name="name" value={product?.name} maxLength={100} />
              <div className="pair">
                <Field label="SKU" name="sku" value={product?.sku} pattern="[a-zA-Z0-9_\-]+" maxLength={32} />
                <Field label="Categoría" name="category" value={product?.category} maxLength={50} />
              </div>
              <Field
                label="Descripción"
                name="description"
                value={product?.description}
                required={false}
                maxLength={300}
              />
              <div className="pair">
                <Field
                  label="Precio en COP"
                  type="number"
                  name="price"
                  min={1}
                  max={100000000}
                  value={product?.price}
                />
                {!product && (
                  <Field label="Stock inicial" type="number" name="initial" min={0} max={1000000} value={0} />
                )}
              </div>
              <Switch label="Activo en la tienda" name="active" checked={product?.active ?? true} />
              {product && (
                <small>Desmarca la casilla para retirar el producto y conservar su historial.</small>
              )}
            </Form>
          )}
        </Modal>
      )}
    </>
  )
}

function Movements({ revision, product }: { revision: number; product: number }) {
  const [page, set] = useState(0)
  const { data, error } = useData<Movement[]>(
    '/admin/movements?page=' + page + '&product=' + product,
    revision
  )
  if (error) return <ErrorNotice error={error} />
  if (!data) return <Loading />
  return (
    <>
      {!data.length && <Empty>No hay movimientos en esta página.</Empty>}
      {data.map((m) => (
        <div className="movement" key={m.id}>
          <div className="row between">
            <b>
              {m.sku} · {m.reason}
            </b>
            <strong className={m.delta < 0 ? 'red' : ''}>
              {m.delta > 0 ? '+' : ''}
              {m.delta}
            </strong>
          </div>
          <small>
            {when(m.time)} · {m.actor}
            {m.orderId ? ' · Pedido #' + m.orderId : ''} · Saldo {m.balance}
          </small>
        </div>
      ))}
      <Pages page={page} set={set} more={data.length === 25} />
    </>
  )
}

export function Accounts({ revision, refresh, profile }: Screen) {
  const [q, search] = useState(''),
    [page, set] = useState(0)
  const [selected, edit] = useState<User | null>()
  const { data, error } = useData<User[]>(
    '/admin/users?' + new URLSearchParams({ q, page: String(page) }),
    revision
  )
  return (
    <>
      <div className="toolbar">
        <SearchBox
          value={q}
          onChange={(v) => {
            set(0)
            search(v)
          }}
          placeholder="Buscar por nombre o correo"
        />
        <button onClick={() => edit(null)}>
          <Plus />
          Nuevo usuario
        </button>
      </div>
      <ErrorNotice error={error} />
      {!data && !error && <Loading />}
      {data &&
        (data.length ? (
          <Table columns={['Nombre', 'Correo', 'Rol', 'Estado', 'Acciones']}>
            {data.map((u) => (
              <tr key={u.id}>
                <td>
                  <b>{u.name}</b>
                </td>
                <td>{u.email}</td>
                <td>{u.role === 'ADMIN' ? 'Administrador' : 'Cliente'}</td>
                <td>
                  <Status active={u.enabled} />
                </td>
                <td>
                  {profile.user.id === u.id ? (
                    <small>Tu cuenta</small>
                  ) : (
                    <button className="link" onClick={() => edit(u)}>
                      <Pencil />
                      Editar
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>No hay usuarios en esta página.</Empty>
        ))}
      <Pages page={page} set={set} more={data?.length === 25} />
      {selected !== undefined && (
        <Modal title={selected ? 'Editar usuario' : 'Nuevo usuario'} close={() => edit(undefined)}>
          <Form
            label="Guardar usuario"
            save={async (f) => {
              const base = { name: str(f, 'name'), email: str(f, 'email'), role: str(f, 'role') }
              if (selected)
                await api('/admin/users/' + selected.id, 'PUT', {
                  ...base,
                  enabled: f.has('enabled'),
                  revision: selected.revision,
                })
              else await api('/admin/users', 'POST', { ...base, password: str(f, 'password') })
              edit(undefined)
              refresh('Usuario guardado')
            }}
          >
            <Field label="Nombre" name="name" value={selected?.name} maxLength={80} />
            <Field
              label="Correo electrónico"
              type="email"
              name="email"
              value={selected?.email}
              maxLength={200}
            />
            <label>
              Rol
              <select name="role" defaultValue={selected?.role ?? 'CUSTOMER'}>
                <option value="CUSTOMER">Cliente</option>
                <option value="ADMIN">Administrador</option>
              </select>
            </label>
            {selected ? (
              <>
                <Switch label="Usuario activo" name="enabled" checked={selected.enabled} />
                <small>Los cambios cierran las sesiones del usuario en su siguiente solicitud.</small>
              </>
            ) : (
              <Field
                label="Contraseña inicial"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder="Mínimo 12 caracteres"
                minLength={12}
                maxLength={128}
              />
            )}
          </Form>
        </Modal>
      )}
    </>
  )
}

export function Promotion({ profile, refresh }: Screen) {
  const c = profile.campaign
  return (
    <div className="panels">
      <section className="panel">
        <h2>Ventana de descuentos</h2>
        <p>Horario local · {Intl.DateTimeFormat().resolvedOptions().timeZone}</p>
        <Form
          label="Guardar promoción"
          save={async (f) => {
            const startsAt = new Date(str(f, 'startsAt')).toISOString()
            const endsAt = new Date(str(f, 'endsAt')).toISOString()
            await api('/admin/campaign', 'PUT', {
              startsAt,
              endsAt,
              enabled: f.has('enabled'),
              threshold: Number(f.get('threshold')),
            })
            refresh('Promoción guardada')
          }}
        >
          <Field
            label="Inicio incluido"
            name="startsAt"
            type="datetime-local"
            value={dateInput(c.startsAt)}
          />
          <Field label="Fin excluido" name="endsAt" type="datetime-local" value={dateInput(c.endsAt)} />
          <Field
            label="Compras previas para ser frecuente"
            name="threshold"
            type="number"
            min={1}
            max={1000}
            value={c.threshold}
          />
          <Switch label="Habilitar promoción" name="enabled" checked={c.enabled} />
        </Form>
      </section>
      <section className="panel">
        <h2>Reglas de la tienda</h2>
        <p>
          <span className={'tag ' + (profile.inWindow ? '' : 'off')}>
            {profile.inWindow ? 'Vigente ahora' : 'Sin descuento ahora'}
          </span>
        </p>
        <h3>10% en pedidos normales</h3>
        <p>Se calcula con la hora de registro en el servidor.</p>
        <h3>50% en pedidos aleatorios</h3>
        <p>Reemplaza el 10% y el sistema elige un producto disponible.</p>
        <h3>5% adicional por fidelidad</h3>
        <p>
          Se suma al descuento vigente. Solo cuentan pedidos anteriores sin anular. Fuera del intervalo se
          cobra el precio completo.
        </p>
      </section>
    </div>
  )
}

function Ranking({ title, list, unit }: { title: string; list: Rank[]; unit: string }) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {!list.length && <Empty>Aún no hay compras.</Empty>}
      {list.map((r, i) => (
        <div key={r.id} className="rank">
          <div className="row between">
            <b>
              {i + 1}. {r.label}
            </b>
            <small>
              {r.value} {unit}
            </small>
          </div>
          <progress max={list[0].value} value={r.value} aria-label={r.label} />
        </div>
      ))}
    </section>
  )
}
export function Reports({ revision }: { revision: number }) {
  const { data, error } = useData<Report>('/admin/reports', revision)
  if (error) return <ErrorNotice error={error} />
  if (!data) return <Loading />
  return (
    <>
      <p>Acumulado histórico de pedidos registrados y entregados. Se excluyen anulaciones.</p>
      <div className="panels">
        <Ranking title="Top 5 más vendidos" list={data.products} unit="uds." />
        <Ranking title="Top 5 clientes frecuentes" list={data.customers} unit="pedidos" />
      </div>
      <h2 className="row section-title">
        <PackageOpen />
        Productos activos ({data.active.length})
      </h2>
      {data.active.length ? (
        <Table columns={['SKU', 'Producto', 'Categoría', 'Stock', 'Precio']}>
          {data.active.map((p) => (
            <tr key={p.id}>
              <td>{p.sku}</td>
              <td>
                <b>{p.name}</b>
              </td>
              <td>{p.category}</td>
              <td>{p.stock}</td>
              <td>{money(p.price)}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>Sin productos activos.</Empty>
      )}
    </>
  )
}

const actions: Record<string, string> = {
  LOGIN: 'Inicio de sesión',
  LOGOUT: 'Cierre de sesión',
  LOGIN_FAILED: 'Acceso fallido',
  USER_CREATED: 'Alta de usuario',
  USER_UPDATED: 'Cambio de usuario',
  PRODUCT_CREATED: 'Alta de producto',
  PRODUCT_UPDATED: 'Cambio de producto',
  ORDER_PLACED: 'Pedido registrado',
  ORDER_FULFILLED: 'Pedido entregado',
  ORDER_CANCELLED: 'Pedido anulado',
  ORDER_EDITED: 'Pedido editado',
  STOCK_ADJUSTED: 'Ajuste de stock',
  CAMPAIGN_UPDATED: 'Promoción editada',
  ADMIN_BOOTSTRAP: 'Configuración inicial',
}
export function Journal({ revision }: { revision: number }) {
  const [page, set] = useState(0)
  const { data, error } = useData<Audit[]>('/admin/audit?page=' + page, revision)
  if (error) return <ErrorNotice error={error} />
  if (!data) return <Loading />
  return (
    <>
      <p>Historial de accesos y operaciones, del más reciente al más antiguo.</p>
      {data.length ? (
        <Table columns={['Fecha', 'Usuario', 'Acción', 'Recurso', 'Detalle']}>
          {data.map((e) => (
            <tr key={e.id}>
              <td>{when(e.time)}</td>
              <td>{e.actor}</td>
              <td>
                <b>{actions[e.action] ?? e.action}</b>
              </td>
              <td>{e.subject}</td>
              <td>{e.detail || '—'}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>Fin del historial.</Empty>
      )}
      <Pages page={page} set={set} more={data.length === 25} />
    </>
  )
}
