import { ComponentRef, useEffect, useRef, useState } from 'react'
import { Alert, Image, ScrollView, Text, View } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { Api, Boton, Campo, s } from './comun'
import FechaCampo from './FechaCampo'

type Med = { id: number; nombre: string; dosis: string; horas: string; cada_horas: number | null
  inicio: string; fin: string | null; foto: string | null }
type Toma = { medicamento_id: number; nombre: string; dosis: string; programada: string; tomada: boolean }

const vacio = { nombre: '', dosis: '', modo: 'fijo', horas: '08:00', cada: '8', dia: '', primera: '08:00', fin: '' }

export default function Medicamentos({ api }: { api: Api }) {
  const [meds, setMeds] = useState<Med[]>([])
  const [tomas, setTomas] = useState<Toma[]>([])
  const [form, setForm] = useState(vacio)
  const [editando, setEditando] = useState<number | null>(null)
  const [foto, setFoto] = useState<{ uri: string; base64?: string } | null>(null)
  const [error, setError] = useState('')
  const lista = useRef<ComponentRef<typeof ScrollView>>(null)
  const cambiar = (c: Partial<typeof vacio>) => setForm((f) => ({ ...f, ...c }))
  const fijo = form.modo === 'fijo'

  async function cargar() {
    try {
      setMeds(await api('/movil/medicamentos'))
      setTomas(await api('/medicamentos/hoy'))
    } catch (e: any) {
      setError(e.message)
    }
  }
  useEffect(() => {
    let vigente = true
    Promise.all([api('/movil/medicamentos'), api('/medicamentos/hoy')])
      .then(([medicamentos, tomasHoy]) => {
        if (vigente) {
          setMeds(medicamentos)
          setTomas(tomasHoy)
        }
      })
      .catch((e: any) => { if (vigente) setError(e.message) })
    return () => { vigente = false }
  }, [api])

  function limpiar() {
    setForm(vacio)
    setFoto(null)
    setEditando(null)
    setError('')
  }

  async function tomarFoto() {
    const permiso = await ImagePicker.requestCameraPermissionsAsync()
    if (!permiso.granted) return setError('Permite el uso de la cámara')
    const r = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'], allowsEditing: true, quality: 0.3, base64: true,
    })
    if (!r.canceled) setFoto({ uri: r.assets[0].uri, base64: r.assets[0].base64 ?? undefined })
  }

  async function guardar() {
    setError('')
    if (!form.dia) return setError('Selecciona la fecha de inicio')
    if (form.fin && form.fin < form.dia) return setError('La fecha final debe ser igual o posterior a la fecha de inicio')
    const horas = form.horas.split(',').map((h) => h.trim().padStart(5, '0'))
    const cuerpo = {
      nombre: form.nombre, dosis: form.dosis,
      horas: fijo ? horas : [],
      cada_horas: fijo ? null : Number(form.cada),
      inicio: `${form.dia}T${fijo ? '00:00' : form.primera.padStart(5, '0')}`,
      fin: form.fin || null,
    }
    try {
      let id = editando
      if (id) await api(`/movil/medicamentos/${id}`, 'PUT', cuerpo)
      else {
        id = (await api('/medicamentos', 'POST', cuerpo)).id
        setEditando(id)
      }
      if (foto?.base64) await api(`/movil/medicamentos/${id}/foto`, 'PUT', { foto: foto.base64 })
      limpiar()
      cargar()
    } catch (e: any) {
      setError(e.message)
    }
  }

  function editar(m: Med) {
    setEditando(m.id)
    setFoto(m.foto ? { uri: m.foto } : null)
    setError('')
    setForm({
      nombre: m.nombre, dosis: m.dosis, modo: m.cada_horas ? 'intervalo' : 'fijo',
      horas: m.horas.replaceAll(',', ', ') || '08:00', cada: String(m.cada_horas ?? 8),
      dia: m.inicio.slice(0, 10), primera: m.inicio.slice(11, 16), fin: m.fin ?? '',
    })
    lista.current?.scrollTo({ y: 0 })
  }

  const accion = (ruta: string, metodo: string, cuerpo?: object) =>
    api(ruta, metodo, cuerpo).then(cargar).catch((e) => setError(e.message))

  const borrar = (id: number) => Alert.alert('¿Borrar este medicamento?', '', [
    { text: 'Cancelar' },
    { text: 'Borrar', onPress: () => { if (editando === id) limpiar(); accion(`/medicamentos/${id}`, 'DELETE') } },
  ])

  return (
    <ScrollView ref={lista} contentContainerStyle={s.pantalla} keyboardShouldPersistTaps="handled">
      <View style={s.tarjeta}>
        <Text style={s.titulo}>{editando ? 'Editar medicamento' : 'Nuevo medicamento'}</Text>
        <Campo etiqueta="Nombre" value={form.nombre} onChangeText={(nombre) => cambiar({ nombre })} />
        <Campo etiqueta="Dosis indicada" placeholder="1 tableta de 400 mg" value={form.dosis}
          onChangeText={(dosis) => cambiar({ dosis })} />
        {foto && <Image source={{ uri: foto.uri }} style={s.foto} resizeMode="contain" />}
        <Boton suave texto={foto ? 'Cambiar foto' : 'Tomar foto'} onPress={tomarFoto} />
        <Boton suave texto={fijo ? 'Horas fijas (cambiar)' : 'Cada X horas (cambiar)'}
          onPress={() => cambiar({ modo: fijo ? 'intervalo' : 'fijo' })} />
        {fijo ? (
          <Campo etiqueta="Horas (24 h, separadas por coma)" placeholder="08:00, 20:00" value={form.horas}
            onChangeText={(horas) => cambiar({ horas })} />
        ) : (
          <>
            <Campo etiqueta="Cada cuántas horas" keyboardType="number-pad" value={form.cada}
              onChangeText={(cada) => cambiar({ cada })} />
            <Campo etiqueta="Hora de la primera toma" value={form.primera}
              onChangeText={(primera) => cambiar({ primera })} />
          </>
        )}
        <FechaCampo etiqueta="Desde" value={form.dia} onChange={(dia) => cambiar({ dia })} />
        <FechaCampo etiqueta="Hasta (opcional)" value={form.fin} opcional onChange={(fin) => cambiar({ fin })} />
        {!!error && <Text style={s.error}>{error}</Text>}
        <Boton texto={editando ? 'Guardar cambios' : 'Guardar'} onPress={guardar} />
        {editando && <Boton suave texto="Cancelar" onPress={limpiar} />}
      </View>

      <Text style={s.titulo}>Tomas de hoy</Text>
      {tomas.map((t) => (
        <View style={s.tarjeta} key={`${t.medicamento_id}-${t.programada}`}>
          <Text style={s.fuerte}>{t.programada.slice(11, 16)} · {t.nombre}</Text>
          <Text style={s.gris}>{t.dosis}</Text>
          <Boton suave={!t.tomada} texto={t.tomada ? '✓ Tomada' : 'Marcar como tomada'}
            onPress={() => accion(`/medicamentos/${t.medicamento_id}/tomas`, 'POST', { programada: t.programada })} />
        </View>
      ))}

      <Text style={s.titulo}>Mis medicamentos</Text>
      {meds.map((m) => (
        <View style={s.tarjeta} key={m.id}>
          {m.foto && <Image source={{ uri: m.foto }} style={s.foto} resizeMode="contain" />}
          <Text style={s.fuerte}>{m.nombre}</Text>
          <Text style={s.gris}>{m.dosis} · {m.cada_horas ? `cada ${m.cada_horas} h` : m.horas}</Text>
          <Boton suave texto="Editar" onPress={() => editar(m)} />
          <Boton suave texto="Borrar" onPress={() => borrar(m.id)} />
        </View>
      ))}
    </ScrollView>
  )
}
