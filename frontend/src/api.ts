import { useEffect, useState } from 'react'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function api<T>(path: string, method = 'GET', body?: unknown, key?: string): Promise<T> {
  const headers: Record<string, string> = {}
  if (method !== 'GET') {
    const csrf = await api<{ token: string }>('/csrf')
    headers['X-CSRF-TOKEN'] = csrf.token
    if (key) headers['Idempotency-Key'] = key
  }
  const form = body instanceof URLSearchParams
  if (body !== undefined && !form) headers['Content-Type'] = 'application/json'
  const response = await fetch('/api' + path, {
    method,
    headers,
    credentials: 'same-origin',
    body: form ? body : JSON.stringify(body),
  })
  if (!response.ok) {
    if (response.status === 401 && path !== '/login') window.dispatchEvent(new Event('session-expired'))
    const data = await response.json().catch(() => ({}))
    const message =
      data.message ||
      (
        {
          400: 'Verifica los datos ingresados.',
          401: 'Correo o contraseña incorrectos.',
          403: 'Acceso denegado. Vuelve a iniciar sesión.',
          404: 'Registro no encontrado.',
          429: 'Demasiados intentos. Espera un minuto.',
        } as Record<number, string>
      )[response.status] ||
      'La operación no se completó. Inténtalo de nuevo.'
    throw new ApiError(response.status, message)
  }
  return response.status === 204 ? (undefined as T) : response.json()
}

export function errorText(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : 'No se pudo conectar con la tienda. Comprueba tu conexión.'
}

export function useData<T>(path: string, revision: number) {
  const [state, set] = useState<{ data?: T; error?: string }>({})
  useEffect(() => {
    let active = true
    set({})
    api<T>(path)
      .then((data) => {
        if (active) set({ data })
      })
      .catch((e) => {
        if (active) set({ error: errorText(e) })
      })
    return () => {
      active = false
    }
  }, [path, revision])
  return state
}
