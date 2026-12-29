import { useState } from 'react'
import { Modal, Pressable, Text, View } from 'react-native'

const diasSemana = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do']
const dosDigitos = (numero: number) => String(numero).padStart(2, '0')

function fechaAValor(fecha: Date) {
  return `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`
}

function valorAFecha(valor: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null
  const [anio, mes, dia] = valor.split('-').map(Number)
  return new Date(anio, mes - 1, dia, 12)
}

export default function FechaCampo({
  etiqueta,
  value,
  onChange,
  opcional = false,
}: {
  etiqueta: string
  value: string
  onChange: (fecha: string) => void
  opcional?: boolean
}) {
  const [visible, setVisible] = useState(false)
  const [mesVisible, setMesVisible] = useState(() => {
    const fecha = valorAFecha(value) ?? new Date()
    return new Date(fecha.getFullYear(), fecha.getMonth(), 1)
  })
  const seleccionada = valorAFecha(value)
  const primerDia = (mesVisible.getDay() + 6) % 7
  const cantidadDias = new Date(mesVisible.getFullYear(), mesVisible.getMonth() + 1, 0).getDate()
  const casillas = Array.from({ length: primerDia + cantidadDias }, (_, indice) =>
    indice < primerDia ? null : indice - primerDia + 1,
  )
  const tituloMes = mesVisible.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })

  function abrir() {
    const fecha = valorAFecha(value) ?? new Date()
    setMesVisible(new Date(fecha.getFullYear(), fecha.getMonth(), 1))
    setVisible(true)
  }

  function moverMes(delta: number) {
    setMesVisible((actual) => new Date(actual.getFullYear(), actual.getMonth() + delta, 1))
  }

  return (
    <View style={{ gap: 4 }}>
      <Text style={{ fontWeight: '600', color: '#0b2a6f' }}>{etiqueta}</Text>
      <Pressable
        onPress={abrir}
        accessibilityRole="button"
        accessibilityLabel={`${etiqueta}: ${value || (opcional ? 'sin fecha final' : 'seleccionar fecha')}`}
        style={{ minHeight: 44, borderWidth: 1, borderColor: '#c5d2ee', borderRadius: 10, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: 'white' }}>
        <Text style={{ color: value ? '#12203f' : '#8a94a8' }}>
          {seleccionada ? seleccionada.toLocaleDateString('es-CO', { dateStyle: 'long' }) : opcional ? 'Sin fecha final' : 'Selecciona una fecha'}
        </Text>
      </Pressable>

      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(8,22,54,0.45)', justifyContent: 'center', padding: 22 }}>
          <View style={{ backgroundColor: 'white', borderRadius: 18, padding: 18, gap: 14 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: '#0b2a6f' }}>{etiqueta}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Pressable onPress={() => moverMes(-1)} accessibilityRole="button" accessibilityLabel="Mes anterior" hitSlop={10} style={{ padding: 8 }}>
                <Text style={{ color: '#1d4ed8', fontSize: 22, fontWeight: '700' }}>‹</Text>
              </Pressable>
              <Text style={{ color: '#12203f', fontSize: 16, fontWeight: '600', textTransform: 'capitalize' }}>{tituloMes}</Text>
              <Pressable onPress={() => moverMes(1)} accessibilityRole="button" accessibilityLabel="Mes siguiente" hitSlop={10} style={{ padding: 8 }}>
                <Text style={{ color: '#1d4ed8', fontSize: 22, fontWeight: '700' }}>›</Text>
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
              {diasSemana.map((diaSemana, indice) => (
                <Text key={`${diaSemana}-${indice}`} style={{ width: '13%', textAlign: 'center', color: '#5b6784', fontWeight: '600' }}>{diaSemana}</Text>
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {casillas.map((diaDelMes, indice) => {
                const activo = diaDelMes !== null && seleccionada?.getFullYear() === mesVisible.getFullYear()
                  && seleccionada.getMonth() === mesVisible.getMonth() && seleccionada.getDate() === diaDelMes
                return (
                  <View key={indice} style={{ width: '14.2857%', height: 42, alignItems: 'center', justifyContent: 'center' }}>
                    {diaDelMes !== null && (
                      <Pressable
                        onPress={() => {
                          onChange(fechaAValor(new Date(mesVisible.getFullYear(), mesVisible.getMonth(), diaDelMes)))
                          setVisible(false)
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`${diaDelMes} de ${tituloMes}`}
                        style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: activo ? '#1d4ed8' : 'transparent' }}>
                        <Text style={{ color: activo ? 'white' : '#12203f', fontWeight: activo ? '700' : '400' }}>{diaDelMes}</Text>
                      </Pressable>
                    )}
                  </View>
                )
              })}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: opcional ? 'space-between' : 'flex-end', borderTopWidth: 1, borderTopColor: '#e4eaf5', paddingTop: 12 }}>
              {opcional && (
                <Pressable onPress={() => { onChange(''); setVisible(false) }} style={{ paddingVertical: 8, paddingRight: 12 }}>
                  <Text style={{ color: '#5b6784', fontWeight: '600' }}>Quitar fecha</Text>
                </Pressable>
              )}
              <Pressable onPress={() => setVisible(false)} style={{ paddingVertical: 8, paddingHorizontal: 12 }}>
                <Text style={{ color: '#1d4ed8', fontWeight: '600' }}>Cerrar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  )
}
