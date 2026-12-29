import { useEffect, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { Api, s } from './comun'

type Cita = { id: number; especialidad: string; fecha: string }
type Resultado = { nombre: string; valor: number; unidad: string }
type Examen = { fecha: string; resultados: Resultado[] }
type Conteos = { citas: number; medicamentos: number; examenes: number; resultados: number; proxima: Cita | null }

export default function Inicio({
  api,
  nombre,
  abrir,
}: {
  api: Api
  nombre: string
  abrir: (pestana: string) => void
}) {
  const [conteos, setConteos] = useState<Conteos>({ citas: 0, medicamentos: 0, examenes: 0, resultados: 0, proxima: null })
  const [error, setError] = useState('')
  useEffect(() => {
    let vigente = true
    Promise.all([
      api('/citas') as Promise<Cita[]>,
      api('/movil/medicamentos') as Promise<unknown[]>,
      api('/examenes') as Promise<Examen[]>,
    ]).then(([citas, medicamentos, examenes]) => {
        if (!vigente) return
        const ahora = new Date()
        const proximas = citas.filter((cita) => new Date(cita.fecha) >= ahora)
          .sort((a, b) => a.fecha.localeCompare(b.fecha))
        setConteos({
          citas: citas.length,
          medicamentos: medicamentos.length,
          examenes: examenes.length,
          resultados: examenes.reduce((total, examen) => total + examen.resultados.length, 0),
          proxima: proximas[0] ?? null,
        })
      }).catch((e: any) => { if (vigente) setError(e.message || 'No se pudo cargar el resumen') })
    return () => { vigente = false }
  }, [api])

  const tarjeta = (titulo: string, total: number, pestana: string, detalle: string) => (
    <Pressable onPress={() => abrir(pestana)} style={[s.tarjeta, { flexGrow: 1, flexBasis: 145, minHeight: 132, justifyContent: 'space-between' }]}>
      <Text style={{ color: '#5b6784', fontWeight: '600' }}>{titulo}</Text>
      <Text style={{ color: '#0b2a6f', fontSize: 34, fontWeight: '800' }}>{total}</Text>
      <Text style={{ color: '#1d4ed8', fontWeight: '600' }}>{detalle}</Text>
    </Pressable>
  )

  return (
    <ScrollView contentContainerStyle={[s.pantalla, { padding: 18, gap: 18 }]}>
      <View style={{ gap: 5 }}>
        <Text style={s.titulo}>Hola, {nombre}</Text>
        <Text style={s.gris}>Tu resumen de salud</Text>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {tarjeta('Citas registradas', conteos.citas, 'citas', 'Ver citas')}
        {tarjeta('Medicamentos', conteos.medicamentos, 'meds', 'Ver medicamentos')}
        {tarjeta('Exámenes', conteos.examenes, 'examenes', 'Ver resultados')}
      </View>

      <View style={s.tarjeta}>
        <Text style={s.fuerte}>Próxima cita</Text>
        {conteos.proxima ? (
          <>
            <Text style={s.titulo}>{conteos.proxima.especialidad}</Text>
            <Text style={s.gris}>{new Date(conteos.proxima.fecha).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}</Text>
          </>
        ) : <Text style={s.gris}>No tienes citas futuras registradas.</Text>}
      </View>

      <Pressable onPress={() => abrir('resultados')} style={s.tarjeta} accessibilityRole="button">
        <Text style={s.fuerte}>Resultados de exámenes</Text>
        <Text style={s.gris}>
          {conteos.resultados
            ? `${conteos.resultados} resultados guardados · consulta el último valor y tu promedio por prueba`
            : 'Revisa el resumen de tus resultados y su evolución'}
        </Text>
        <Text style={{ color: '#1d4ed8', fontWeight: '700' }}>Ver resultados por examen →</Text>
      </Pressable>

      {error ? <Text style={s.error}>{error}</Text> : null}
      <Pressable onPress={() => abrir('examenes')} style={[s.boton, { backgroundColor: '#0b2a6f' }]}>
        <Text style={s.botonTexto}>Registrar un examen médico</Text>
      </Pressable>
    </ScrollView>
  )
}
