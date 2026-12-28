import { useState, type FormEvent } from 'react'
import Dashboard from './Dashboard'
import Marca from './Marca'

export type Usuario = { token: string; nombre: string }

export default function App() {
  const [usuario, setUsuario] = useState<Usuario | null>(() =>
    JSON.parse(localStorage.getItem('usuario') ?? 'null'))
  const [registro, setRegistro] = useState(false)
  const [error, setError] = useState('')

  function salir() {
    localStorage.removeItem('usuario')
    setUsuario(null)
  }

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    const datos = Object.fromEntries(new FormData(e.currentTarget))
    const res = await fetch(`/api/auth/${registro ? 'registro' : 'login'}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos),
    })
    if (!res.ok) {
      const cuerpo = await res.json().catch(() => null)
      setError(typeof cuerpo?.detail === 'string' ? cuerpo.detail : 'Revisa los datos e intenta de nuevo')
      return
    }
    const nuevo: Usuario = await res.json()
    localStorage.setItem('usuario', JSON.stringify(nuevo))
    setUsuario(nuevo)
  }

  if (usuario) return <Dashboard usuario={usuario} salir={salir} />

    return (
    <div className="acceso">
      <aside>
        <Marca />
        <h2>Tu salud, organizada en un solo lugar.</h2>
        <ul>
          <li>Recordatorios de tus citas médicas</li>
          <li>Control de medicamentos (próximamente)</li>
          <li>Comparación de exámenes (próximamente)</li>
        </ul>
      </aside>

      <section>
        <div className="panel">
          <h1>{registro ? 'Crea tu cuenta' : 'Bienvenido de nuevo'}</h1>
          <p className="suave">{registro ? 'Solo toma un minuto.' : 'Ingresa para ver tus citas.'}</p>
          <form onSubmit={enviar}>
            {registro && <label>Nombre<input name="nombre" autoComplete="name" required /></label>}
            <label>Correo<input name="correo" type="email" autoComplete="email" required /></label>
            <label>Contraseña<input name="clave" type="password" minLength={8} required
              placeholder="Mínimo 8 caracteres" /></label>
            {error && <p className="error">{error}</p>}
            <button>{registro ? 'Registrarme' : 'Entrar'}</button>
          </form>
          <button className="enlace" onClick={() => { setRegistro(!registro); setError('') }}>
            {registro ? '¿Ya tienes cuenta? Inicia sesión' : '¿No tienes cuenta? Regístrate'}
          </button>
        </div>
      </section>
    </div>
  )
}