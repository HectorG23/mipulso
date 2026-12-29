import { useEffect, useState } from 'react'
import { Modal, Pressable, Text, View } from 'react-native'
import * as SecureStore from 'expo-secure-store'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { Api, pedir } from './comun'
import Citas from './Citas'
import Medicamentos from './Medicamentos'
import Acceso from './Acceso'
import Inicio from './Inicio'
import Examenes from './Examenes'
import Tendencias from './Tendencias'
import ResultadosExamenes from './ResultadosExamenes'

type Usuario = { token: string; nombre: string }

export default function App() {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [registro, setRegistro] = useState(false)
  const [form, setForm] = useState({ nombre: '', correo: '', clave: '' })
  const [error, setError] = useState('')
  const [pestana, setPestana] = useState('inicio')
  const [menuAbierto, setMenuAbierto] = useState(false)

  useEffect(() => {
    SecureStore.getItemAsync('usuario').then((u) => u && setUsuario(JSON.parse(u)))
  }, [])

  async function salir() {
    await SecureStore.deleteItemAsync('usuario')
    setUsuario(null)
  }

  async function entrar() {
    setError('')
    try {
      const u = await pedir('', `/auth/${registro ? 'registro' : 'login'}`, 'POST', form)
      await SecureStore.setItemAsync('usuario', JSON.stringify(u))
      setUsuario(u)
      setForm({ nombre: '', correo: '', clave: '' })
    } catch (e: any) {
      setError(e.message)
    }
  }

  const api: Api = async (ruta, metodo, cuerpo) => {
    try {
      return await pedir(usuario!.token, ruta, metodo, cuerpo)
    } catch (e: any) {
      if (e.status === 401) await salir()
      throw e
    }
  }

  const cambiarPestana = (nueva: string) => {
    setPestana(nueva)
    setMenuAbierto(false)
  }
  const titulosPestana: Record<string, string> = {
    inicio: 'Inicio', citas: 'Citas', meds: 'Medicamentos', examenes: 'Añadir examen', tendencias: 'Comparar exámenes', resultados: 'Resultados de exámenes',
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#0b2a6f' }}>
        {!usuario ? (
                   <Acceso registro={registro} form={form} setForm={setForm} error={error} entrar={entrar}
            cambiarModo={() => { setRegistro(!registro); setError('') }} />
        ) : (
          <View style={{ flex: 1, backgroundColor: '#eef3ff' }}>
            <View style={{ minHeight: 58, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#0b2a6f' }}>
              <Pressable
                onPress={() => setMenuAbierto(true)}
                accessibilityRole="button"
                accessibilityLabel="Abrir menú de navegación"
                hitSlop={10}
                style={{ width: 42, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)' }}>
                <View style={{ gap: 5 }}>
                  <View style={{ width: 20, height: 2, backgroundColor: 'white' }} />
                  <View style={{ width: 20, height: 2, backgroundColor: 'white' }} />
                  <View style={{ width: 20, height: 2, backgroundColor: 'white' }} />
                </View>
              </Pressable>
              <Text style={{ color: 'white', fontWeight: '700', fontSize: 18 }}>
                {titulosPestana[pestana] ?? 'MiPulso'}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              {pestana === 'inicio' && <Inicio api={api} nombre={usuario.nombre} abrir={cambiarPestana} />}
              {pestana === 'citas' && <Citas api={api} nombre={usuario.nombre} />}
              {pestana === 'meds' && <Medicamentos api={api} />}
              {pestana === 'examenes' && <Examenes api={api} token={usuario.token} />}
              {pestana === 'tendencias' && <Tendencias api={api} />}
              {pestana === 'resultados' && <ResultadosExamenes api={api} abrir={cambiarPestana} />}
            </View>
            <Modal visible={menuAbierto} transparent animationType="fade" onRequestClose={() => setMenuAbierto(false)}>
              <View style={{ flex: 1, flexDirection: 'row', backgroundColor: 'rgba(8,22,54,0.42)' }}>
                <View style={{ width: 280, maxWidth: '82%', flexShrink: 0, backgroundColor: 'white', paddingTop: 22, paddingHorizontal: 16, paddingBottom: 18 }}>
                  <View style={{ paddingHorizontal: 8, paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: '#e4eaf5' }}>
                    <Text style={{ color: '#0b2a6f', fontSize: 22, fontWeight: '800' }}>MiPulso</Text>
                    <Text style={{ color: '#5b6784', marginTop: 4 }}>{usuario.nombre}</Text>
                  </View>
                  {[
                    ['inicio', 'Inicio'],
                    ['citas', 'Citas médicas'],
                    ['meds', 'Medicamentos'],
                    ['examenes', 'Añadir examen'],
                    ['resultados', 'Resultados de exámenes'],
                    ['tendencias', 'Comparar exámenes'],
                  ].map(([id, titulo]) => (
                    <Pressable key={id} onPress={() => cambiarPestana(id)} style={{ marginTop: 8, borderRadius: 10, paddingVertical: 13, paddingHorizontal: 12, backgroundColor: pestana === id ? '#e8efff' : 'transparent' }}>
                      <Text style={{ color: '#0b2a6f', fontSize: 16, fontWeight: pestana === id ? '700' : '500' }}>{titulo}</Text>
                    </Pressable>
                  ))}
                  <View style={{ flex: 1 }} />
                  <Pressable
                    onPress={async () => {
                      setMenuAbierto(false)
                      await api('/auth/logout', 'POST').catch(() => {})
                      await salir()
                    }}
                    style={{ borderTopWidth: 1, borderTopColor: '#e4eaf5', paddingTop: 16, paddingHorizontal: 12 }}>
                    <Text style={{ color: '#b42318', fontSize: 16, fontWeight: '600' }}>Cerrar sesión</Text>
                  </Pressable>
                </View>
                <Pressable onPress={() => setMenuAbierto(false)} accessibilityRole="button" accessibilityLabel="Cerrar menú" style={{ flex: 1 }} />
              </View>
            </Modal>
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  )
}
