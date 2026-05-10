import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { AppHeader } from '@/components/app-header'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS } from '@/lib/config'

export default function TrackOrderScreen() {
  const [lookup, setLookup] = useState('')
  const [result, setResult] = useState<any>(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLookup = async () => {
    try {
      setLoading(true)
      setMessage('')
      const data = await api.trackOrder(lookup.trim())
      setResult(data)
    } catch (error: any) {
      setResult(null)
      setMessage(error.message || 'Order lookup failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Screen>
      <AppHeader title="Track Order" subtitle="Paste the public lookup code from the order confirmation email." />
      <View style={styles.helperCard}>
        <Text style={styles.helperTitle}>Need the code?</Text>
        <Text style={styles.helperBody}>Use the order number, tracking code, or the public lookup from your confirmation email.</Text>
      </View>
      <TextInput
        value={lookup}
        onChangeText={setLookup}
        placeholder="Order lookup"
        placeholderTextColor={COLORS.textSoft}
        style={styles.input}
        autoCapitalize="characters"
        autoCorrect={false}
      />
      <Pressable style={[styles.button, !lookup.trim() ? styles.buttonDisabled : null]} onPress={() => void handleLookup()} disabled={!lookup.trim() || loading}>
        <Text style={styles.buttonLabel}>{loading ? 'Checking...' : 'Track'}</Text>
      </Pressable>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {result ? (
        <View style={styles.card}>
          <Text style={styles.order}>{result.orderNumber}</Text>
          <Text style={styles.meta}>{String(result.status || '').toUpperCase()} | {String(result.paymentStatus || '').toUpperCase()}</Text>
          <Text style={styles.meta}>Tracking: {result.trackingNumber || 'Pending'}</Text>
          {result.trackingCarrier ? <Text style={styles.meta}>Carrier: {result.trackingCarrier}</Text> : null}
          {result.total ? <Text style={styles.meta}>Total: ${Number(result.total).toFixed(2)}</Text> : null}
        </View>
      ) : null}
      <Pressable style={styles.supportButton} onPress={() => router.push('/support')}>
        <Text style={styles.supportButtonLabel}>Need Help With An Order?</Text>
      </Pressable>
    </Screen>
  )
}

const styles = StyleSheet.create({
  helperCard: {
    borderRadius: 24,
    padding: 18,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  helperTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  helperBody: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  input: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.card,
    color: COLORS.text,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
  },
  button: {
    borderRadius: 999,
    backgroundColor: COLORS.text,
    paddingVertical: 14,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  buttonLabel: {
    color: '#050505',
    fontSize: 14,
    fontWeight: '800',
  },
  message: {
    color: COLORS.textMuted,
    fontSize: 14,
  },
  card: {
    borderRadius: 24,
    padding: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  order: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
  },
  meta: {
    color: COLORS.textMuted,
    fontSize: 14,
  },
  supportButton: {
    borderRadius: 999,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingVertical: 14,
    alignItems: 'center',
  },
  supportButtonLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
})
