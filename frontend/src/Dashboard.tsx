import { useEffect, useState, type FormEvent } from 'react'
import type { Usuario } from './App'
import Marca from './Marca'
import Medicamentos from './medicamentos'

type Cita = { id: number; especialidad: string; lugar: string; fecha: string; recordatorios: string[] }

const formatear = (f?: string) =>
  f ? new Date(f).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : 'Ninguno'

export default function Dashboard({ usuario, salir }: { usuario: Usuario; salir: () => void }) {
  const [citas, setCitas] = useState<Cita[]>([])
  const [error, setError] = useState('')
  const [pestana, setPestana] = useState('citas')

  async function api(ruta: string, opciones: RequestInit = {}) {
    const res = await fetch(`/api${ruta}`, {
      ...opciones,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${usuario.token}` },
    })
    if (res.status === 401) salir()
    if (!res.ok) throw new Error()
    return res
  }

  async function cargar() {
    try {
      setCitas(await (await api('/citas')).json())
    } catch {
      setError('No se pudieron cargar las citas')
    }
  }

  useEffect(() => {
    cargar()
  }, [])

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    setError('')
    try {
      await api('/citas', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) })
      form.reset()
      cargar()
    } catch {
      setError('No se pudo guardar. Revisa que la fecha sea futura.')
    }
  }

  async function borrar(id: number) {
    if (!confirm('¿Borrar esta cita?')) return
    try {
      await api(`/citas/${id}`, { method: 'DELETE' })
      cargar()
    } catch {
      setError('No se pudo borrar')
    }
  }

  async function cerrar() {
    await api('/auth/logout', { method: 'POST' }).catch(() => {})
    salir()
  }

  const proximas = citas.filter((c) => new Date(c.fecha) > new Date())
  const aviso = proximas.flatMap((c) => c.recordatorios).sort()[0]

    return (
    <>
      <header>
        <Marca />
        <button className="secundario" onClick={cerrar}>Cerrar sesión</button>
      </header>

      <main>
        <h1>Hola, {usuario.nombre}</h1>
                <nav>
          <button className={pestana === 'citas' ? '' : 'secundario'} onClick={() => setPestana('citas')}>Citas</button>
          <button className={pestana === 'meds' ? '' : 'secundario'} onClick={() => setPestana('meds')}>Medicamentos</button>
        </nav>

        {pestana === 'meds' ? <Medicamentos api={api} /> : (
          <>
            <section className="resumen">
              <article className="destacada"><p>Citas pendientes</p><h2>{proximas.length}</h2></article>
              <article><p>Próxima cita</p><h2>{formatear(proximas[0]?.fecha)}</h2></article>
              <article><p>Próximo recordatorio</p><h2>{formatear(aviso)}</h2></article>
            </section>

            <div className="columnas">
              <form className="tarjeta" onSubmit={guardar}>
                <h3>Nueva cita</h3>
                <label>Especialidad<input name="especialidad" required /></label>
                <label>Lugar<input name="lugar" required /></label>
                <label>Fecha y hora<input name="fecha" type="datetime-local" required /></label>
                {error && <p className="error">{error}</p>}
                <button>Guardar cita</button>
              </form>

              <section>
                <h3>Mis citas</h3>
                {citas.length === 0 && <p className="suave">Todavía no tienes citas.</p>}
                {citas.map((c) => (
                  <article className="cita" key={c.id}>
                    <div>
                      <strong>{c.especialidad}</strong>
                      <p className="suave">{c.lugar} · {formatear(c.fecha)}</p>
                    </div>
                    <button className="secundario" onClick={() => borrar(c.id)}>Borrar</button>
                  </article>
                ))}
              </section>
            </div>
          </>
        )}
      </main>
    </>
  )
}