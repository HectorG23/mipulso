import { useEffect, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { Api, s } from './comun'

type Resultado = { nombre: string; valor: number; unidad: string }
type Examen = { id: number; nombre: string; fecha: string; resultados: Resultado[] }

const fechaLarga = (fecha: string) => new Date(`${fecha}T12:00:00`).toLocaleDateString('es-CO', { dateStyle: 'long' })

export default function ResultadosExamenes({ api, abrir }: { api: Api; abrir: (pestana: string) => void }) {
  const [examenes, setExamenes] = useState<Examen[]>([])
  const [error, setError] = useState('')
  const [abierto, setAbierto] = useState<number | null>(null)

  useEffect(() => {
    let vigente = true
    api('/examenes')
      .then((datos) => {
        if (vigente) setExamenes((datos as Examen[]).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id))
      })
      .catch((e: any) => { if (vigente) setError(e.message || 'No se pudieron cargar los exámenes') })
    return () => { vigente = false }
  }, [api])

  return (
    <ScrollView contentContainerStyle={s.pantalla}>
      <Text style={s.titulo}>Resultados de exámenes</Text>
      <Text style={s.gris}>Tus exámenes están agrupados por registro y ordenados desde el más reciente. Toca una tarjeta para ver sus resultados.</Text>

      {error ? <Text style={s.error}>{error}</Text> : null}
      {!examenes.length && !error ? <Text style={s.gris}>Aún no hay exámenes guardados.</Text> : null}

      {examenes.map((examen) => {
        const expandido = abierto === examen.id
        return (
          <View style={s.tarjeta} key={examen.id}>
            <Pressable onPress={() => setAbierto(expandido ? null : examen.id)} accessibilityRole="button" accessibilityState={{ expanded: expandido }}>
              <Text style={s.fuerte}>{examen.nombre}</Text>
              <Text style={s.gris}>{fechaLarga(examen.fecha)}</Text>
              <Text style={{ color: '#1d4ed8', fontWeight: '600', marginTop: 4 }}>
                {examen.resultados.length} {examen.resultados.length === 1 ? 'resultado' : 'resultados'} · {expandido ? 'Ocultar' : 'Ver resultados'} {expandido ? '⌃' : '⌄'}
              </Text>
            </Pressable>
            {expandido ? (
              <View style={{ borderTopWidth: 1, borderTopColor: '#e4eaf5', paddingTop: 10, gap: 8 }}>
                {examen.resultados.map((resultado, indice) => (
                  <View key={`${resultado.nombre}-${indice}`} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                    <Text style={{ flex: 1, color: '#12203f' }}>{resultado.nombre}</Text>
                    <Text style={{ color: '#0b2a6f', fontWeight: '700' }}>{resultado.valor}{resultado.unidad ? ` ${resultado.unidad}` : ''}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        )
      })}

      {!!examenes.length && (
        <Pressable onPress={() => abrir('tendencias')} style={[s.boton, { backgroundColor: '#e0e9ff' }]}>
          <Text style={[s.botonTexto, { color: '#1e3a8a' }]}>Comparar exámenes</Text>
        </Pressable>
      )}
    </ScrollView>
  )
}
