import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { AppHeader } from '@/components/app-header'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS } from '@/lib/config'
import { useAppState } from '@/providers/app-provider'

export default function CheckoutReturnScreen() {
  const { status, session_id: sessionId } = useLocalSearchParams<{ status?: string; session_id?: string }>()
  const { clearCart } = useAppState()
  const orderQuery = useQuery({
    queryKey: ['checkout-order', sessionId],
    queryFn: () => api.fetchOrderBySession(sessionId as string),
    enabled: status === 'success' && Boolean(sessionId),
  })

  useEffect(() => {
    if (status === 'success') {
      void clearCart()
    }
  }, [clearCart, status])

  return (
    <Screen>
      <AppHeader
        title={status === 'success' ? 'Checkout Complete' : 'Checkout Update'}
        subtitle={status === 'success'
          ? 'Your order is confirmed and details are on the way.'
          : 'Checkout was interrupted, and your bag is still waiting for you.'}
      />

      <View style={styles.card}>
        <Text style={styles.title}>{status === 'success' ? 'Payment Received' : 'Checkout Cancelled'}</Text>
        <Text style={styles.subtitle}>
          {status === 'success'
            ? 'We are loading your order details now.'
            : 'Checkout was cancelled before payment completed.'}
        </Text>
        {status === 'success' && orderQuery.isPending ? (
          <Text style={styles.meta}>Loading your order record...</Text>
        ) : null}
        {orderQuery.error ? (
          <Text style={styles.error}>{(orderQuery.error as Error).message || 'Could not load the order details yet.'}</Text>
        ) : null}
        {orderQuery.data ? (
          <>
            <Text style={styles.summary}>{orderQuery.data.orderNumber}</Text>
            <Text style={styles.summary}>${orderQuery.data.total.toFixed(2)}</Text>
            <Text style={styles.meta}>{orderQuery.data.status.toUpperCase()} | {orderQuery.data.paymentStatus.toUpperCase()}</Text>
            <Text style={styles.meta}>{new Date(orderQuery.data.createdAt).toLocaleString()}</Text>
          </>
        ) : null}
      </View>

      <View style={styles.actions}>
        {status === 'success' && orderQuery.data ? (
          <Pressable
            style={styles.primaryButton}
            onPress={() => router.push({ pathname: '/order/[id]', params: { id: orderQuery.data!.id } })}
          >
            <Text style={styles.primaryButtonLabel}>View Order Detail</Text>
          </Pressable>
        ) : null}

        <Pressable
          style={status === 'success' ? styles.secondaryButton : styles.primaryButton}
          onPress={() => router.push(status === 'success' ? '/orders' : '/cart')}
        >
          <Text style={status === 'success' ? styles.secondaryButtonLabel : styles.primaryButtonLabel}>
            {status === 'success' ? 'Open Orders' : 'Return To Cart'}
          </Text>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={() => router.push('/shop')}>
          <Text style={styles.secondaryButtonLabel}>Continue Shopping</Text>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={() => router.push('/track-order')}>
          <Text style={styles.secondaryButtonLabel}>Track An Order</Text>
        </Pressable>
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 28,
    padding: 22,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  title: {
    color: COLORS.text,
    fontSize: 28,
    fontWeight: '900',
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  meta: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  summary: {
    color: COLORS.gold,
    fontSize: 18,
    fontWeight: '800',
  },
  error: {
    color: COLORS.danger,
    fontSize: 14,
    lineHeight: 20,
  },
  actions: {
    gap: 10,
  },
  primaryButton: {
    borderRadius: 999,
    backgroundColor: COLORS.text,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryButtonLabel: {
    color: '#050505',
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryButton: {
    borderRadius: 999,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryButtonLabel: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
})
