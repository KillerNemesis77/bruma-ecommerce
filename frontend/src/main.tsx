import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Store,
  PackageOpen,
  Users,
  SlidersHorizontal,
  ClipboardList,
  ShoppingBag,
  LogOut,
  ChartNoAxesColumn,
  History,
  Boxes,
  Menu,
  X,
  CheckCircle2,
  ArrowUpRight,
} from 'lucide-react'
import { api, ApiError, errorText } from './api'
import { Brand, ErrorNotice, Loading, Form, Field, str } from './ui'
import { Valley } from './art'
import type { Profile, Cart } from './model'
import { Shop, Basket, HistoryView } from './shop'
import { Inventory, Accounts, Reports, Promotion, Journal } from './admin'
import './style.css'

function Login({ start }: { start: () => Promise<void> }) {
  const [create, toggle] = useState(false)
  const [visible, show] = useState(false)
  return (
    <main className="auth">
      <section>
        <Brand />
        <div className="signin">
          <span className="eyebrow">Café de origen · Colombia</span>
          <h1>{create ? 'Crea tu cuenta' : 'Bienvenido'}</h1>
          <p>
            {create ? 'Regístrate para hacer tu primer pedido.' : 'Inicia sesión para continuar a la tienda.'}
          </p>
          <Form
            key={String(create)}
            label={create ? 'Crear cuenta' : 'Iniciar sesión'}
            save={async (f) => {
              const email = str(f, 'email'),
                password = str(f, 'password')
              if (create) await api('/register', 'POST', { email, password, name: str(f, 'name') })
              await api('/login', 'POST', new URLSearchParams({ email, password }))
              await start()
            }}
          >
            {create && <Field label="Nombre" name="name" autoComplete="name" maxLength={80} />}
            <Field
              label="Correo electrónico"
              name="email"
              type="email"
              placeholder="tu@correo.com"
              autoComplete="email"
              maxLength={200}
            />
            <div className="password">
              <Field
                label="Contraseña"
                name="password"
                placeholder={create ? 'Mínimo 12 caracteres' : 'Tu contraseña'}
                type={visible ? 'text' : 'password'}
                minLength={create ? 12 : undefined}
                maxLength={128}
                autoComplete={create ? 'new-password' : 'current-password'}
              />
              <button type="button" className="link" onClick={() => show(!visible)}>
                {visible ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
          </Form>
          <div className="switch">
            {create ? '¿Ya tienes cuenta?' : '¿Primera vez en Bruma?'}{' '}
            <button
              className="link"
              onClick={() => {
                toggle(!create)
                show(false)
              }}
            >
              {create ? 'Inicia sesión' : 'Crea una cuenta'}
              <ArrowUpRight size={15} />
            </button>
          </div>
        </div>
        <small>Prueba de Arquictectura - Giovanni Mateo Cruz Oviedo | Bruma · Café de especialidad</small>
      </section>
      <div className="poster">
        <Valley />
        <div>
          <span className="eyebrow">De la montaña a tu taza</span>
          <h2>
            El sabor de
            <br />
            nuestro origen.
          </h2>
        </div>
      </div>
    </main>
  )
}

const pages = [
  ['Tienda', Store],
  ['Pedidos', ClipboardList],
  ['Productos', PackageOpen],
  ['Inventario', Boxes],
  ['Usuarios', Users],
  ['Reportes', ChartNoAxesColumn],
  ['Promociones', SlidersHorizontal],
  ['Auditoría', History],
] as const
type Page = (typeof pages)[number][0]

function Workspace({ initial, logout }: { initial: Profile; logout: () => void }) {
  const [profile, setProfile] = useState(initial)
  const [page, navigate] = useState<Page>('Tienda')
  const [menu, toggle] = useState(false)
  const [cart, setCart] = useState<Cart>([])
  const [drawer, open] = useState(false)
  const [revision, update] = useState(0)
  const [notice, say] = useState('')
  const { user } = profile
  const admin = user.role === 'ADMIN'
  const refresh = (message?: string) => {
    update((n) => n + 1)
    if (message) say(message)
  }
  useEffect(() => {
    let alive = true
    const load = () =>
      api<Profile>('/me')
        .then((data) => {
          if (alive) setProfile(data)
        })
        .catch(() => {})
    void load()
    const timer = setInterval(load, 30000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [revision])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => say(''), 3200)
    return () => clearTimeout(timer)
  }, [notice])
  const props = { profile, revision, refresh }
  const shop = { ...props, cart, setCart }
  return (
    <div className="app">
      {menu && <button aria-label="Cerrar navegación" className="scrim" onClick={() => toggle(false)} />}
      <aside className={menu ? 'open' : ''}>
        <div className="row between">
          <Brand />
          <button aria-label="Cerrar menú" className="icon mobile" onClick={() => toggle(false)}>
            <X />
          </button>
        </div>
        <nav>
          {pages.slice(0, admin ? 8 : 2).map(([label, Icon], i) => (
            <div key={label}>
              {i === 2 && <div className="eyebrow">Administración</div>}
              <button
                aria-current={page === label ? 'page' : undefined}
                onClick={() => {
                  navigate(label)
                  toggle(false)
                  window.scrollTo(0, 0)
                }}
              >
                <Icon />
                {label === 'Pedidos' && !admin ? 'Mis pedidos' : label}
              </button>
            </div>
          ))}
        </nav>
        <div className="account">
          <div className="avatar">{user.name[0].toUpperCase()}</div>
          <div>
            <b>{user.name}</b>
            <small>{admin ? 'Administrador' : 'Cliente'}</small>
          </div>
          <button
            className="icon"
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            onClick={async () => {
              try {
                await api('/logout', 'POST')
                logout()
              } catch (e) {
                say(errorText(e))
              }
            }}
          >
            <LogOut />
          </button>
        </div>
      </aside>
      <main className="workspace">
        <header>
          <div className="row">
            <button className="icon mobile" aria-label="Abrir menú" onClick={() => toggle(true)}>
              <Menu />
            </button>
            <h1>{page === 'Pedidos' && !admin ? 'Mis pedidos' : page}</h1>
          </div>
          <button className="cartbutton" onClick={() => open(true)} aria-label="Abrir carrito">
            <ShoppingBag /> <span>Carrito</span>
            <b>{cart.reduce((n, i) => n + i.quantity, 0)}</b>
          </button>
        </header>
        {page === 'Tienda' && <Shop {...shop} notify={say} />}
        {page === 'Pedidos' && <HistoryView {...props} />}
        {admin && (
          <>
            {(page === 'Productos' || page === 'Inventario') && (
              <Inventory key={page} {...props} stock={page === 'Inventario'} />
            )}
            {page === 'Usuarios' && <Accounts {...props} />}
            {page === 'Reportes' && <Reports revision={revision} />}
            {page === 'Promociones' && <Promotion key={JSON.stringify(profile.campaign)} {...props} />}
            {page === 'Auditoría' && <Journal revision={revision} />}
          </>
        )}
      </main>
      {drawer && <Basket {...shop} close={() => open(false)} />}
      {notice && (
        <div className="toast" role="status">
          <CheckCircle2 />
          {notice}
        </div>
      )}
    </div>
  )
}

function App() {
  const [profile, set] = useState<Profile | null>()
  const [error, fail] = useState('')
  const start = async () => {
    set(await api<Profile>('/me'))
    fail('')
  }
  useEffect(() => {
    const clear = () => set(null)
    window.addEventListener('session-expired', clear)
    start().catch((e) => {
      if (!(e instanceof ApiError && e.status === 401)) fail(errorText(e))
    })
    return () => window.removeEventListener('session-expired', clear)
  }, [])
  if (error)
    return (
      <div className="empty">
        <ErrorNotice error={error} />
        <button onClick={() => location.reload()}>Reintentar</button>
      </div>
    )
  if (profile === undefined) return <Loading />
  return profile ? <Workspace initial={profile} logout={() => set(null)} /> : <Login start={start} />
}
createRoot(document.getElementById('root')!).render(<App />)
