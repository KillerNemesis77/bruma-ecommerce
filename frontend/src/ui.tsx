import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Search, X, ArrowRight, Coffee, LoaderCircle } from 'lucide-react'
import { errorText } from './api'

export function Brand() {
  return (
    <div className="brand">
      <Coffee size={30} strokeWidth={2.2} />
      bruma<span>.</span>
    </div>
  )
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}
export function ErrorNotice({ error }: { error?: string }) {
  return error ? (
    <div role="alert" className="error">
      {error}
    </div>
  ) : null
}
export function Loading() {
  return (
    <div className="empty">
      <LoaderCircle className="spin" /> Cargando…
    </div>
  )
}
export function SearchBox({
  value,
  onChange,
  placeholder = 'Buscar por nombre, SKU o notas',
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
}) {
  return (
    <label className="search">
      <Search size={18} />
      <input
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}
export function Pages({ page, set, more }: { page: number; set: (n: number) => void; more: boolean }) {
  if (!page && !more) return null
  return (
    <div className="pages">
      <button className="outline" disabled={!page} onClick={() => set(page - 1)}>
        <ChevronLeft />
        Anterior
      </button>
      Página {page + 1}
      <button className="outline" disabled={!more} onClick={() => set(page + 1)}>
        Siguiente
        <ChevronRight />
      </button>
    </div>
  )
}
export function Modal({
  title,
  close,
  children,
  drawer = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  drawer?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={drawer ? 'drawer' : ''}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <div className="row between">
        <h2>{title}</h2>
        <button aria-label="Cerrar" className="icon" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function Form({
  children,
  label,
  save,
  danger = false,
}: {
  children?: ReactNode
  label: string
  save: (data: FormData) => Promise<void>
  danger?: boolean
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault()
        if (busy) return
        setBusy(true)
        setError('')
        try {
          await save(new FormData(e.currentTarget))
        } catch (e) {
          setError(errorText(e))
        } finally {
          setBusy(false)
        }
      }}
    >
      {children}
      <ErrorNotice error={error} />
      <button className={danger ? 'danger' : ''} disabled={busy}>
        {busy ? 'Procesando…' : label} <ArrowRight size={17} />
      </button>
    </form>
  )
}
export function Field({
  label,
  name,
  type = 'text',
  value,
  ...extra
}: { label: string; name: string; type?: string; value?: string | number } & Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'value'
>) {
  return (
    <label>
      {label}
      <input required name={name} type={type} defaultValue={value} {...extra} />
    </label>
  )
}
export function Switch({ label, name, checked }: { label: string; name: string; checked: boolean }) {
  return (
    <label className="row check">
      <input type="checkbox" name={name} defaultChecked={checked} />
      {label}
    </label>
  )
}
export function Table({ columns, children }: { columns: string[]; children: ReactNode }) {
  return (
    <div className="tablebox">
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}
export function Status({ active }: { active: boolean }) {
  return <span className={'tag ' + (active ? '' : 'off')}>{active ? 'Activo' : 'Inactivo'}</span>
}
export const str = (form: FormData, key: string) => String(form.get(key) ?? '')
