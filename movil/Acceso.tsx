import { Image, ScrollView, Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { Boton, Campo, s } from './comun'

type Form = { nombre: string; correo: string; clave: string }
type Props = {
  registro: boolean
  form: Form
  setForm: (f: Form) => void
  error: string
  entrar: () => void
  cambiarModo: () => void
}

export default function Acceso({ registro, form, setForm, error, entrar, cambiarModo }: Props) {
  return (
    <ScrollView style={{ backgroundColor: 'white' }} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ flexGrow: 1, paddingBottom: 32 }}>
      <LinearGradient colors={['#1d4ed8', '#0b2a6f']}
        style={{ alignItems: 'center', paddingTop: 40, paddingBottom: 80, paddingHorizontal: 24, gap: 12,
          borderBottomLeftRadius: 32, borderBottomRightRadius: 32 }}>
        <Image source={require('./assets/logo.png')} style={{ width: 80, height: 80, borderRadius: 18 }} />
        <Text style={{ color: 'white', fontSize: 30, fontWeight: '800' }}>MiPulso</Text>
        <Text style={{ color: '#dbe7ff', textAlign: 'center' }}>Tu salud, organizada en un solo lugar.</Text>
      </LinearGradient>

      <View style={{ marginTop: -48, marginHorizontal: 20, padding: 22, gap: 16,
        backgroundColor: 'white', borderRadius: 24, elevation: 8 }}>
        <View style={{ alignItems: 'center', gap: 4 }}>
          <Text style={s.titulo}>{registro ? 'Crea tu cuenta' : 'Bienvenido de nuevo'}</Text>
          <Text style={s.gris}>{registro ? 'Solo toma un minuto.' : 'Ingresa para ver tus citas.'}</Text>
        </View>

        {registro && <Campo etiqueta="Nombre" value={form.nombre}
          onChangeText={(nombre) => setForm({ ...form, nombre })} />}
        <Campo etiqueta="Correo" value={form.correo} autoCapitalize="none" keyboardType="email-address"
          onChangeText={(correo) => setForm({ ...form, correo })} />
        <Campo etiqueta="Contraseña" value={form.clave} secureTextEntry placeholder="Mínimo 8 caracteres"
          onChangeText={(clave) => setForm({ ...form, clave })} />

        {!!error && <Text style={s.error}>{error}</Text>}
        <Boton texto={registro ? 'Registrarme' : 'Entrar'} onPress={entrar} />

        <Text onPress={cambiarModo}
          style={{ color: '#1d4ed8', fontWeight: '600', textAlign: 'center', paddingVertical: 6 }}>
          {registro ? '¿Ya tienes cuenta? Inicia sesión' : '¿No tienes cuenta? Regístrate'}
        </Text>
      </View>
    </ScrollView>
  )
}