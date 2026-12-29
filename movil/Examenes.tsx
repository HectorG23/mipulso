import { useState } from 'react'
import { Alert, Platform, Pressable, ScrollView, Text, View } from 'react-native'
import * as DocumentPicker from 'expo-document-picker'
import { File } from 'expo-file-system'
import { fetch as expoFetch } from 'expo/fetch'
import { Api, Boton, Campo, URL_API, s } from './comun'
import FechaCampo from './FechaCampo'

type Resultado = { nombre: string; valor: number; unidad: string; referencia: string }
type ArchivoExamen = { uri: string; name: string; size?: number; file?: Blob }

const hoy = () => {
  const fecha = new Date()
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`
}
export default function Examenes({ api, token }: { api: Api; token: string }) {
  const [nombre, setNombre] = useState('')
  const [fecha, setFecha] = useState(hoy())
  const [nombreResultado, setNombreResultado] = useState('')
  const [valorResultado, setValorResultado] = useState('')
  const [unidadResultado, setUnidadResultado] = useState('')
  const [resultados, setResultados] = useState<Resultado[]>([])
  const [error, setError] = useState('')
  const [leyendoPdf, setLeyendoPdf] = useState(false)
  const [archivoNombre, setArchivoNombre] = useState('')
  function agregarResultado() {
    setError('')
    const valor = Number(valorResultado.replace(',', '.'))
    if (!nombreResultado.trim() || !valorResultado.trim() || !Number.isFinite(valor)) {
      setError('Escribe el nombre del resultado y un valor numérico')
      return
    }
    setResultados((anteriores) => [...anteriores, {
      nombre: nombreResultado.trim(), valor, unidad: unidadResultado.trim(), referencia: '',
    }])
    setNombreResultado('')
    setValorResultado('')
    setUnidadResultado('')
  }

  async function importarPdf() {
    setError('')
    let archivoReal: File | Blob
    let nombreArchivo: string
    let tamanoArchivo: number | undefined

    if (Platform.OS === 'web') {
      const seleccion = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
        multiple: false,
      })
      if (seleccion.canceled) return
      const archivo = seleccion.assets[0] as ArchivoExamen
      if (!archivo.file) return setError('No se pudo acceder al archivo seleccionado')
      archivoReal = archivo.file
      nombreArchivo = archivo.name
      tamanoArchivo = archivo.size
    } else {
      const seleccion = await File.pickFileAsync({ mimeTypes: ['application/pdf'] })
      if (seleccion.canceled) return
      archivoReal = seleccion.result
      nombreArchivo = seleccion.result.name
      tamanoArchivo = seleccion.result.size
    }

    if (tamanoArchivo && tamanoArchivo > 20 * 1024 * 1024) {
      setError('El PDF supera el límite de 20 MB')
      return
    }

    const datos = new FormData()
    datos.append('archivo', archivoReal)

    setLeyendoPdf(true)
    setArchivoNombre(nombreArchivo)
    try {
      const respuesta = await expoFetch(`${URL_API}/examenes/leer-pdf`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: datos,
      })
      const cuerpo = await respuesta.json().catch(() => null)
      if (!respuesta.ok) throw new Error(typeof cuerpo?.detail === 'string' ? cuerpo.detail : 'No se pudo leer el PDF')
      const extraidos = cuerpo.resultados as Resultado[]
      if (!extraidos.length) throw new Error('No encontré resultados numéricos. Puedes capturarlos manualmente.')
      setResultados(extraidos)
      setNombre((actual) => actual || nombreArchivo.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '))
      Alert.alert('PDF leído', `Se encontraron ${extraidos.length} resultados. Revísalos antes de guardar el examen.`)
    } catch (e: any) {
      setError(e.message || 'No se pudo leer el PDF')
    } finally {
      setLeyendoPdf(false)
    }
  }

  async function guardar() {
    setError('')
    if (!nombre.trim()) return setError('Escribe el nombre del examen')
    if (!fecha) return setError('Selecciona la fecha del examen')
    if (!resultados.length) return setError('Agrega al menos un resultado')
    try {
      await api('/examenes', 'POST', { nombre: nombre.trim(), fecha, resultados })
      setNombre('')
      setFecha(hoy())
      setResultados([])
      setArchivoNombre('')
      Alert.alert('Examen guardado', 'Puedes consultar sus resultados en el apartado Resultados de exámenes.')
    } catch (e: any) {
      setError(e.message || 'No se pudo guardar el examen')
    }
  }

  function editarResultado(indice: number, cambio: Partial<Resultado>) {
    setResultados((actuales) => actuales.map((resultado, i) => i === indice ? { ...resultado, ...cambio } : resultado))
  }

  return (
    <ScrollView contentContainerStyle={s.pantalla} keyboardShouldPersistTaps="handled">
      <Text style={s.titulo}>Exámenes médicos</Text>
      <Text style={s.gris}>Añade un examen manualmente o importa sus resultados desde un PDF. Después podrás consultarlo en Resultados de exámenes.</Text>

      <View style={s.tarjeta}>
        <Text style={s.fuerte}>Nuevo examen</Text>
        <Campo etiqueta="Nombre del examen" placeholder="Hemograma, glucosa..." value={nombre} onChangeText={setNombre} />
        <FechaCampo etiqueta="Fecha del examen" value={fecha} onChange={setFecha} />
        <Boton suave texto={leyendoPdf ? 'Leyendo PDF...' : 'Importar resultados desde PDF'} onPress={importarPdf} />
        {archivoNombre ? <Text style={s.gris}>Archivo: {archivoNombre}</Text> : null}

        <View style={{ borderTopWidth: 1, borderTopColor: '#e4eaf5', paddingTop: 12, gap: 10 }}>
          <Text style={s.fuerte}>Resultados</Text>
          {resultados.map((resultado, indice) => (
            <View key={`${resultado.nombre}-${indice}`} style={{ borderWidth: 1, borderColor: '#e4eaf5', borderRadius: 10, padding: 10, gap: 8 }}>
              <Campo etiqueta="Prueba" value={resultado.nombre} onChangeText={(texto) => editarResultado(indice, { nombre: texto })} />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Campo etiqueta="Valor" keyboardType="decimal-pad" value={String(resultado.valor)}
                    onChangeText={(texto) => editarResultado(indice, { valor: Number(texto.replace(',', '.')) })} />
                </View>
                <View style={{ flex: 1 }}>
                  <Campo etiqueta="Unidad" value={resultado.unidad} onChangeText={(texto) => editarResultado(indice, { unidad: texto })} />
                </View>
              </View>
              {resultado.referencia ? <Text style={s.gris}>Referencia detectada: {resultado.referencia}</Text> : null}
              <Pressable onPress={() => setResultados((actuales) => actuales.filter((_, i) => i !== indice))}>
                <Text style={{ color: '#b42318', fontWeight: '600' }}>Quitar resultado</Text>
              </Pressable>
            </View>
          ))}
          <Campo etiqueta="Nombre de la prueba" placeholder="Glucosa" value={nombreResultado} onChangeText={setNombreResultado} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Campo etiqueta="Valor" placeholder="95" keyboardType="decimal-pad" value={valorResultado} onChangeText={setValorResultado} />
            </View>
            <View style={{ flex: 1 }}>
              <Campo etiqueta="Unidad" placeholder="mg/dL" value={unidadResultado} onChangeText={setUnidadResultado} />
            </View>
          </View>
          <Boton suave texto="Agregar resultado" onPress={agregarResultado} />
        </View>
        {!!error && <Text style={s.error}>{error}</Text>}
        <Boton texto="Guardar examen" onPress={guardar} />
      </View>

    </ScrollView>
  )
}
