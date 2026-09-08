import { FlashList } from '@shopify/flash-list'
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { AppHeader } from '@/components/app-header'
import { LockedState } from '@/components/locked-state'
import { PageTurnScene } from '@/components/page-turn-scene'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS, RADIUS } from '@/lib/config'
import { useAppState } from '@/providers/app-provider'

export default function OrdersScreen() {
  const { session } = useAppState()
  const ordersQuery = useQuery({
    queryKey: ['orders', session?.user.id],
    queryFn: () => api.fetchOrders(session!.accessToken),
    enabled: Boolean(session?.accessToken),
  })

  if (!session) {
    return (
      <PageTurnScene>
        <Screen>
          <AppHeader title="Orders" subtitle="Sign in to view past orders and tracking updates." showBack={false} />
          <LockedState title="Sign In Required" message="Order history becomes available as soon as you log in from the Account tab." />
        </Screen>
      </PageTurnScene>
    )
  }

  return (
    <PageTurnScene>
      <Screen scroll={false}>
        <AppHeader title="Orders" subtitle="Your live order history, tracking details, and return entry all sync from the same RESILIENT account." showBack={false} />

        <View style={styles.actionRow}>
          <Pressable style={styles.utilityCard} onPress={() => router.push('/returns')}>
            <Text style={styles.utilityTitle}>Returns</Text>
            <Text style={styles.utilityBody}>Start or review a return.</Text>
          </Pressable>
          <Pressable style={styles.utilityCard} onPress={() => router.push('/track-order')}>
            <Text style={styles.utilityTitle}>Tracking</Text>
            <Text style={styles.utilityBody}>Run a public lookup.</Text>
          </Pressable>
        </View>

        <FlashList
          data={ordersQuery.data || []}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => router.push({ pathname: '/order/[id]', params: { id: item.id } })}>
              <Text style={styles.orderNumber}>{item.orderNumber}</Text>
              <Text style={styles.meta}>{item.status.toUpperCase()} | {item.paymentStatus.toUpperCase()}</Text>
              <Text style={styles.total}>${item.total.toFixed(2)}</Text>
              <Text style={styles.date}>{new Date(item.createdAt).toLocaleDateString()}</Text>
              <Text style={styles.itemPreview}>
                {(item.items || []).slice(0, 2).map((entry) => entry.name).join(', ') || 'Order items'}
              </Text>
            </Pressable>
          )}
          ListEmptyComponent={
            ordersQuery.isPending ? (
              <Text style={styles.empty}>Loading your live order history...</Text>
            ) : (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No orders yet.</Text>
                <Text style={styles.empty}>When your first checkout completes, it will appear here automatically.</Text>
                <Pressable style={styles.emptyButton} onPress={() => router.push('/shop')}>
                  <Text style={styles.emptyButtonLabel}>Shop The Collection</Text>
                </Pressable>
              </View>
            )
          }
        />
      </Screen>
    </PageTurnScene>
  )
}

const styles = StyleSheet.create({
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  utilityCard: {
    flex: 1,
    borderRadius: RADIUS.card,
    backgroundColor: COLORS.surface,
    padding: 16,
    gap: 6,
  },
  utilityTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  utilityBody: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  card: {
    borderRadius: RADIUS.card,
    backgroundColor: COLORS.surface,
    padding: 18,
    gap: 6,
    marginBottom: 12,
  },
  orderNumber: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  meta: {
    color: COLORS.gold,
    fontSize: 11,
    letterSpacing: 1.6,
    fontWeight: '700',
  },
  total: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  date: {
    color: COLORS.textSoft,
    fontSize: 13,
  },
  itemPreview: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  empty: {
    color: COLORS.textMuted,
    fontSize: 15,
    paddingTop: 18,
  },
  emptyCard: {
    borderRadius: RADIUS.card,
    backgroundColor: COLORS.surface,
    padding: 18,
    gap: 8,
    marginTop: 6,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  emptyButton: {
    alignSelf: 'flex-start',
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.text,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 4,
  },
  emptyButtonLabel: {
    color: '#050505',
    fontSize: 13,
    fontWeight: '800',
  },
})
