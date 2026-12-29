import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native'

export const URL_API = 'http://127.0.0.1:8000/api'

export type Api = (ruta: string, metodo?: string, cuerpo?: object) => Promise<any>

export async function pedir(token: string, ruta: string, metodo = 'GET', cuerpo?: object) {
  const res = await fetch(URL_API + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: cuerpo && JSON.stringify(cuerpo),
  })
  const datos = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) {
    const error = new Error(typeof datos?.detail === 'string' ? datos.detail : 'Revisa los datos')
    throw Object.assign(error, { status: res.status })
  }
  return datos
}

export function Boton({ texto, onPress, suave }: { texto: string; onPress: () => void; suave?: boolean }) {
  return (
    <Pressable style={[s.boton, suave && s.botonSuave]} onPress={onPress}>
      <Text style={[s.botonTexto, suave && s.textoSuave]}>{texto}</Text>
    </Pressable>
  )
}

export function Campo({ etiqueta, ...props }: { etiqueta: string } & TextInputProps) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={s.etiqueta}>{etiqueta}</Text>
      <TextInput style={s.input} placeholderTextColor="#8a94a8" {...props} />
    </View>
  )
}

export const s = StyleSheet.create({
  pantalla: { padding: 14, gap: 12 },
  titulo: { fontSize: 22, fontWeight: '700', color: '#0b2a6f' },
  tarjeta: { backgroundColor: 'white', borderRadius: 16, padding: 14, gap: 10, elevation: 3 },
  etiqueta: { fontWeight: '600', color: '#0b2a6f' },
  input: { borderWidth: 1, borderColor: '#c5d2ee', borderRadius: 10, padding: 10, color: '#12203f' },
  boton: { backgroundColor: '#1d4ed8', borderRadius: 10, padding: 12, alignItems: 'center' },
  botonSuave: { backgroundColor: '#e0e9ff' },
  botonTexto: { color: 'white', fontWeight: '600' },
  textoSuave: { color: '#1e3a8a' },
  fuerte: { fontWeight: '700', fontSize: 16 },
  gris: { color: '#5b6784' },
  error: { color: '#b42318' },
  foto: { width: '100%', height: 160, borderRadius: 10 },
})