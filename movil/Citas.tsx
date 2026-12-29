import { useEffect, useState } from 'react'
import { Alert, ScrollView, Text, View } from 'react-native'
import { Api, Boton, Campo, s } from './comun'

type Cita = { id: number; especialidad: string; lugar: string; fecha: string; recordatorios: string[] }
const formatear = (f: string) => new Date(f).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
const vacio = { especialidad: '', lugar: '', dia: '', hora: '' }

export default function Citas({ api, nombre }: { api: Api; nombre: string }) {
  const [citas, setCitas] = useState<Cita[]>([])
  const [form, setForm] = useState(vacio)
  const [error, setError] = useState('')

  const cargar = () => api('/citas').then(setCitas).catch((e) => setError(e.message))
  useEffect(() => {
    let vigente = true
    api('/citas')
      .then((datos) => { if (vigente) setCitas(datos) })
      .catch((e: any) => { if (vigente) setError(e.message) })
    return () => { vigente = false }
  }, [api])

  async function guardar() {
    setError('')
    try {
      await api('/citas', 'POST', {
        especialidad: form.especialidad, lugar: form.lugar,
        fecha: `${form.dia}T${form.hora.padStart(5, '0')}`,
      })
      setForm(vacio)
      cargar()
    } catch (e: any) {
      setError(e.message)
    }
  }

  const borrar = (id: number) => Alert.alert('¿Borrar esta cita?', '', [
    { text: 'Cancelar' },
    { text: 'Borrar', onPress: () => api(`/citas/${id}`, 'DELETE').then(cargar).catch((e) => setError(e.message)) },
  ])

  return (
    <ScrollView contentContainerStyle={s.pantalla} keyboardShouldPersistTaps="handled">
      <Text style={s.titulo}>Hola, {nombre}</Text>
      <View style={s.tarjeta}>
        <Text style={s.fuerte}>Nueva cita</Text>
        <Campo etiqueta="Especialidad" value={form.especialidad}
          onChangeText={(especialidad) => setForm({ ...form, especialidad })} />
        <Campo etiqueta="Lugar" value={form.lugar} onChangeText={(lugar) => setForm({ ...form, lugar })} />
        <Campo etiqueta="Fecha" placeholder="2027-01-20" value={form.dia}
          onChangeText={(dia) => setForm({ ...form, dia })} />
        <Campo etiqueta="Hora (24 h)" placeholder="14:30" value={form.hora}
          onChangeText={(hora) => setForm({ ...form, hora })} />
        {!!error && <Text style={s.error}>{error}</Text>}
        <Boton texto="Guardar cita" onPress={guardar} />
      </View>

      {citas.map((c) => (
        <View style={s.tarjeta} key={c.id}>
          <Text style={s.fuerte}>{c.especialidad}</Text>
          <Text style={s.gris}>{c.lugar} · {formatear(c.fecha)}</Text>
          {c.recordatorios[0] && <Text style={s.gris}>Aviso: {formatear(c.recordatorios[0])}</Text>}
          <Boton suave texto="Borrar" onPress={() => borrar(c.id)} />
        </View>
      ))}
    </ScrollView>
  )
}
