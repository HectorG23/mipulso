import { useEffect, useState, type FormEvent } from 'react'

type Api = (ruta: string, opciones?: RequestInit) => Promise<Response>
type Med = { id: number; nombre: string; dosis: string; horas: string; cada_horas: number | null; fin: string | null }
type Toma = { medicamento_id: number; nombre: string; dosis: string; programada: string; tomada: boolean }

const hora = (f: string) => new Date(f).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })

export default function Medicamentos({ api }: { api: Api }) {
  const [meds, setMeds] = useState<Med[]>([])
  const [tomas, setTomas] = useState<Toma[]>([])
  const [modo, setModo] = useState('fijo')
  const [horas, setHoras] = useState(['08:00'])
  const [error, setError] = useState('')

  async function cargar() {
    try {
      setMeds(await (await api('/medicamentos')).json())
      setTomas(await (await api('/medicamentos/hoy')).json())
    } catch {
      setError('No se pudieron cargar los medicamentos')
    }
  }

  useEffect(() => {
    cargar()
  }, [])

  async function enviar(ruta: string, opciones: RequestInit) {
    setError('')
    try {
      await api(ruta, opciones)
      await cargar()
      return true
    } catch {
      setError('No se pudo guardar el cambio. Revisa los datos.')
      return false
    }
  }

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const d = new FormData(form)
    const fijo = modo === 'fijo'
    const ok = await enviar('/medicamentos', {
      method: 'POST',
      body: JSON.stringify({
        nombre: d.get('nombre'),
        dosis: d.get('dosis'),
        horas: fijo ? horas : [],
        cada_horas: fijo ? null : Number(d.get('cada_horas')),
        inicio: fijo ? `${d.get('inicio')}T00:00` : d.get('inicio'),
        fin: d.get('fin') || null,
      }),
    })
    if (ok) {
      form.reset()
      setHoras(['08:00'])
    }
  }

  return (
    <div className="columnas">
      <form className="tarjeta" onSubmit={guardar}>
        <h3>Nuevo medicamento</h3>
        <label>Nombre<input name="nombre" required /></label>
        <label>Dosis (como la indicó tu médico)<input name="dosis" required /></label>
        <label>Frecuencia
          <select value={modo} onChange={(e) => setModo(e.target.value)}>
            <option value="fijo">Horas fijas</option>
            <option value="intervalo">Cada cierto número de horas</option>
          </select>
        </label>

        {modo === 'fijo' ? (
          <>
            {horas.map((h, i) => (
              <label key={i}>Hora {i + 1}
                <input type="time" value={h} required
                  onChange={(e) => setHoras(horas.map((x, j) => (j === i ? e.target.value : x)))} />
              </label>
            ))}
            <button type="button" className="secundario" onClick={() => setHoras([...horas, '20:00'])}>
              Agregar hora
            </button>
            {horas.length > 1 && (
              <button type="button" className="secundario" onClick={() => setHoras(horas.slice(0, -1))}>
                Quitar última hora
              </button>
            )}
            <label>Desde<input name="inicio" type="date" required /></label>
          </>
        ) : (
          <>
            <label>Cada cuántas horas<input name="cada_horas" type="number" min={1} max={72} required /></label>
            <label>Primera toma<input name="inicio" type="datetime-local" required /></label>
          </>
        )}

        <label>Hasta (opcional)<input name="fin" type="date" /></label>
        {error && <p className="error">{error}</p>}
        <button>Guardar medicamento</button>
      </form>

      <section>
        <h3>Tomas de hoy</h3>
        {tomas.length === 0 && <p className="suave">No hay tomas para hoy.</p>}
        {tomas.map((t) => (
          <article className="cita" key={`${t.medicamento_id}-${t.programada}`}>
            <div>
              <strong>{hora(t.programada)} · {t.nombre}</strong>
              <p className="suave">{t.dosis}</p>
            </div>
            <button className={t.tomada ? '' : 'secundario'}
              onClick={() => enviar(`/medicamentos/${t.medicamento_id}/tomas`,
                { method: 'POST', body: JSON.stringify({ programada: t.programada }) })}>
              {t.tomada ? '✓ Tomada' : 'Marcar'}
            </button>
          </article>
        ))}

        <h3>Mis medicamentos</h3>
        {meds.map((m) => (
          <article className="cita" key={m.id}>
            <div>
              <strong>{m.nombre}</strong>
              <p className="suave">
                {m.dosis} · {m.cada_horas ? `cada ${m.cada_horas} h` : m.horas.split(',').join(', ')}
                {m.fin && ` · hasta ${m.fin}`}
              </p>
            </div>
            <button className="secundario" onClick={() => {
              if (confirm('¿Borrar este medicamento?')) enviar(`/medicamentos/${m.id}`, { method: 'DELETE' })
            }}>Borrar</button>
          </article>
        ))}
      </section>
    </div>
  )
}