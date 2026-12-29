import { useEffect, useMemo, useState } from 'react'
import { Modal, Pressable, ScrollView, Text, View } from 'react-native'
import { Api, s } from './comun'

type Resultado = { nombre: string; valor: number; unidad: string }
type Examen = { id: number; nombre: string; fecha: string; resultados: Resultado[] }
type Fila = { nombre: string; unidad: string; valores: (number | null)[] }

const fechaCorta = (fecha: string) => new Date(`${fecha}T12:00:00`).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: '2-digit' })
const formatoNumero = (valor: number) => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(valor)
const claveResultado = (resultado: Resultado) => `${resultado.nombre.trim().toLocaleLowerCase('es-CO').replace(/\s+/g, ' ')}|${resultado.unidad.trim().toLocaleLowerCase('es-CO')}`

export default function Tendencias({ api }: { api: Api }) {
  const [examenes, setExamenes] = useState<Examen[]>([])
  const [seleccionados, setSeleccionados] = useState<number[]>([])
  const [selectorAbierto, setSelectorAbierto] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let vigente = true
    api('/examenes')
      .then((datos) => {
        if (!vigente) return
        const ordenados = (datos as Examen[]).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id)
        setExamenes(ordenados)
        setSeleccionados(ordenados.slice(0, 2).map((examen) => examen.id))
      })
      .catch((e: any) => { if (vigente) setError(e.message || 'No se pudieron cargar los resultados') })
    return () => { vigente = false }
  }, [api])

  const elegidos = useMemo(() => examenes
    .filter((examen) => seleccionados.includes(examen.id))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id), [examenes, seleccionados])

  const filas = useMemo(() => {
    const porClave = new Map<string, Fila>()
    for (const examen of elegidos) {
      for (const resultado of examen.resultados) {
        const clave = claveResultado(resultado)
        const fila = porClave.get(clave) ?? { nombre: resultado.nombre.trim(), unidad: resultado.unidad.trim(), valores: elegidos.map(() => null) }
        const indice = elegidos.findIndex((seleccionado) => seleccionado.id === examen.id)
        fila.valores[indice] = resultado.valor
        porClave.set(clave, fila)
      }
    }
    return [...porClave.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  }, [elegidos])

  function alternar(examenId: number) {
    setSeleccionados((actuales) => {
      if (actuales.includes(examenId)) return actuales.filter((id) => id !== examenId)
      if (actuales.length >= 2) return actuales
      return [...actuales, examenId]
    })
  }

  const encabezado = (examen?: Examen) => examen ? (
    <View style={{ flex: 1, alignItems: 'center', gap: 3 }}>
      <Text numberOfLines={2} style={{ color: '#0b2a6f', fontWeight: '700', textAlign: 'center' }}>{examen.nombre}</Text>
      <Text style={{ color: '#5b6784', fontSize: 11 }}>{fechaCorta(examen.fecha)}</Text>
    </View>
  ) : <View style={{ flex: 1 }} />

  return (
    <ScrollView contentContainerStyle={s.pantalla}>
      <Text style={s.titulo}>Comparar resultados</Text>
      <Text style={s.gris}>Selecciona hasta dos exámenes. Las pruebas aparecerán al centro y sus valores a los lados.</Text>

      {error ? <Text style={s.error}>{error}</Text> : null}
      {!examenes.length && !error ? <Text style={s.gris}>Aún no hay exámenes guardados para comparar.</Text> : null}

      {!!examenes.length && (
        <>
          <Pressable onPress={() => setSelectorAbierto(true)} style={[s.boton, s.botonSuave]} accessibilityRole="button">
            <Text style={[s.botonTexto, s.textoSuave]}>Elegir exámenes ({seleccionados.length}/2)</Text>
          </Pressable>

          {elegidos.length ? (
            <View style={[s.tarjeta, { paddingHorizontal: 10 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 4 }}>
                {encabezado(elegidos[0])}
                <Text style={{ width: 92, textAlign: 'center', color: '#5b6784', fontWeight: '600', fontSize: 12 }}>Prueba</Text>
                {encabezado(elegidos[1])}
              </View>
              {filas.length ? filas.map((fila, indice) => (
                <View key={`${claveResultado({ nombre: fila.nombre, unidad: fila.unidad, valor: 0 })}-${indice}`} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 58, gap: 4, borderTopWidth: 1, borderTopColor: '#e4eaf5', paddingVertical: 7 }}>
                  <View style={{ flex: 1, alignItems: 'center' }}>
                    {fila.valores[0] !== null ? <Text style={{ color: '#123a73', backgroundColor: '#e4edff', overflow: 'hidden', borderRadius: 14, paddingHorizontal: 9, paddingVertical: 5, fontWeight: '700' }}>{formatoNumero(fila.valores[0])}</Text> : <Text style={s.gris}>—</Text>}
                  </View>
                  <View style={{ width: 92, alignItems: 'center', paddingHorizontal: 2 }}>
                    <Text style={{ color: '#12203f', fontWeight: '600', textAlign: 'center', fontSize: 12 }}>{fila.nombre}</Text>
                    {fila.unidad ? <Text style={{ color: '#5b6784', textAlign: 'center', fontSize: 10 }}>{fila.unidad}</Text> : null}
                  </View>
                  <View style={{ flex: 1, alignItems: 'center' }}>
                    {fila.valores[1] !== null ? <Text style={{ color: '#124c36', backgroundColor: '#dcf5e7', overflow: 'hidden', borderRadius: 14, paddingHorizontal: 9, paddingVertical: 5, fontWeight: '700' }}>{formatoNumero(fila.valores[1])}</Text> : <Text style={s.gris}>—</Text>}
                  </View>
                </View>
              )) : <Text style={[s.gris, { paddingVertical: 14, textAlign: 'center' }]}>Los exámenes seleccionados no tienen resultados numéricos.</Text>}
              <Text style={{ color: '#5b6784', fontSize: 11, marginTop: 6 }}>— indica que esa prueba no aparece en ese examen. Compara resultados con la misma unidad.</Text>
            </View>
          ) : <Text style={s.gris}>Elige al menos un examen para ver sus resultados.</Text>}
        </>
      )}

      <Modal visible={selectorAbierto} transparent animationType="fade" onRequestClose={() => setSelectorAbierto(false)}>
        <View style={{ flex: 1, justifyContent: 'center', padding: 20, backgroundColor: 'rgba(8,22,54,0.42)' }}>
          <View style={{ maxHeight: '82%', backgroundColor: 'white', borderRadius: 16, padding: 16, gap: 10 }}>
            <Text style={s.fuerte}>Elige hasta dos exámenes</Text>
            <Text style={s.gris}>Seleccionados: {seleccionados.length} de 2</Text>
            <ScrollView>
              {examenes.map((examen) => {
                const activo = seleccionados.includes(examen.id)
                const bloqueado = !activo && seleccionados.length >= 2
                return (
                  <Pressable key={examen.id} disabled={bloqueado} onPress={() => alternar(examen.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#e4eaf5', opacity: bloqueado ? 0.45 : 1 }}>
                    <View style={{ width: 24, height: 24, borderWidth: 1, borderColor: activo ? '#1d4ed8' : '#9aa9c5', borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: activo ? '#1d4ed8' : 'white' }}>
                      {activo ? <Text style={{ color: 'white', fontWeight: '800' }}>✓</Text> : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#0b2a6f', fontWeight: '600' }}>{examen.nombre}</Text>
                      <Text style={s.gris}>{fechaCorta(examen.fecha)} · {examen.resultados.length} resultados</Text>
                    </View>
                  </Pressable>
                )
              })}
            </ScrollView>
            <Pressable onPress={() => setSelectorAbierto(false)} style={{ padding: 10, alignItems: 'center' }}>
              <Text style={{ color: '#1d4ed8', fontWeight: '700' }}>Listo</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  )
}
