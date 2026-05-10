import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { AppHeader } from '@/components/app-header'
import { LockedState } from '@/components/locked-state'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS } from '@/lib/config'
import { useAppState } from '@/providers/app-provider'

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { session } = useAppState()
  const orderQuery = useQuery({
    queryKey: ['order', id],
    queryFn: () => api.fetchOrder(session!.accessToken, id),
    enabled: Boolean(session?.accessToken && id),
  })

  if (!session) {
    return (
      <Screen>
        <AppHeader title="Order Detail" subtitle="Sign in to view order detail." />
        <LockedState title="Sign In Required" message="Your order detail is available once you log in." />
      </Screen>
    )
  }

  const order = orderQuery.data

  if (!order) {
    return (
      <Screen>
        <Text style={{ color: COLORS.textMuted }}>Loading order...</Text>
      </Screen>
    )
  }

  return (
    <Screen>
      <AppHeader title={order.orderNumber} subtitle="Order details, tracking, and items for this purchase." />

      <View style={styles.card}>
        <Text style={styles.meta}>{order.status.toUpperCase()} | {order.paymentStatus.toUpperCase()}</Text>
        <Text style={styles.total}>${order.total.toFixed(2)}</Text>
        <Text style={styles.body}>Placed {new Date(order.createdAt).toLocaleString()}</Text>
        {order.trackingNumber ? (
          <Text style={styles.body}>Tracking: {order.trackingCarrier || 'Carrier'} | {order.trackingNumber}</Text>
        ) : null}
      </View>

      {order.shippingAddress ? (
        <View style={styles.card}>
          <Text style={styles.title}>Shipping</Text>
          {[order.shippingAddress.name, order.shippingAddress.line1, order.shippingAddress.line2]
            .filter(Boolean)
            .map((line) => <Text key={line} style={styles.body}>{line}</Text>)}
          <Text style={styles.body}>
            {[order.shippingAddress.city, order.shippingAddress.state, order.shippingAddress.postal_code].filter(Boolean).join(', ')}
          </Text>
          {order.shippingAddress.country ? <Text style={styles.body}>{order.shippingAddress.country}</Text> : null}
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.title}>Items</Text>
        {order.items.map((item) => (
          <View key={`${item.id}-${item.variantId || 'base'}`} style={styles.lineItem}>
            <Text style={styles.lineItemTitle}>{item.name}</Text>
            <Text style={styles.body}>
              {item.color || 'Base'}{item.size ? ` / ${item.size}` : ''} x {item.quantity}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.actionRow}>
        <Pressable style={styles.buttonPrimary} onPress={() => router.push({ pathname: '/returns', params: { orderId: order.id } })}>
          <Text style={styles.buttonPrimaryLabel}>Start Return</Text>
        </Pressable>
        <Pressable style={styles.buttonSecondary} onPress={() => router.push('/track-order')}>
          <Text style={styles.buttonSecondaryLabel}>Track Order</Text>
        </Pressable>
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 28,
    padding: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  title: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
  },
  meta: {
    color: COLORS.gold,
    fontSize: 12,
    letterSpacing: 1.6,
    fontWeight: '800',
  },
  total: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: '900',
  },
  body: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  lineItem: {
    gap: 3,
    paddingTop: 4,
  },
  lineItemTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  buttonPrimary: {
    flex: 1,
    borderRadius: 999,
    backgroundColor: COLORS.text,
    alignItems: 'center',
    paddingVertical: 14,
  },
  buttonPrimaryLabel: {
    color: '#050505',
    fontSize: 14,
    fontWeight: '800',
  },
  buttonSecondary: {
    flex: 1,
    borderRadius: 999,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    paddingVertical: 14,
  },
  buttonSecondaryLabel: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
})
