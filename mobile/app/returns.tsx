import { useMutation, useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { AppHeader } from '@/components/app-header'
import { LockedState } from '@/components/locked-state'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS } from '@/lib/config'
import { useAppState } from '@/providers/app-provider'

export default function ReturnsScreen() {
  const { orderId } = useLocalSearchParams<{ orderId?: string }>()
  const { session } = useAppState()
  const [selectedOrderId, setSelectedOrderId] = useState(orderId || '')
  const [reason, setReason] = useState('')
  const [notes, setNotes] = useState('')

  const ordersQuery = useQuery({
    queryKey: ['orders', session?.user.id],
    queryFn: () => api.fetchOrders(session!.accessToken),
    enabled: Boolean(session?.accessToken),
  })
  const returnsQuery = useQuery({
    queryKey: ['returns', session?.user.id],
    queryFn: () => api.fetchReturns(session!.accessToken),
    enabled: Boolean(session?.accessToken),
  })

  useEffect(() => {
    if (orderId) {
      setSelectedOrderId(orderId)
    }
  }, [orderId])

  const availableOrders = useMemo(
    () => (ordersQuery.data || []).filter((order) => !['pending', 'failed', 'cancelled'].includes(order.status)),
    [ordersQuery.data],
  )

  const submitMutation = useMutation({
    mutationFn: () => api.submitReturn(session!.accessToken, {
      orderId: selectedOrderId,
      reason: reason.trim(),
      notes: notes.trim() || undefined,
    }),
    onSuccess: () => {
      setReason('')
      setNotes('')
      returnsQuery.refetch()
    },
  })

  if (!session) {
    return (
      <Screen>
        <AppHeader title="Returns" subtitle="Sign in to manage returns." />
        <LockedState title="Sign In Required" message="Return requests are tied to your account order history." />
      </Screen>
    )
  }

  return (
    <Screen>
      <AppHeader title="Returns" subtitle="Start a return request or review current return updates." />

      <View style={styles.card}>
        <Text style={styles.title}>Start A Return</Text>
        <Text style={styles.helper}>Choose a recent order and tell us why the return is needed.</Text>
        <View style={styles.choiceWrap}>
          {availableOrders.map((order) => (
            <Pressable
              key={order.id}
              style={[styles.choiceCard, selectedOrderId === order.id ? styles.choiceCardActive : null]}
              onPress={() => setSelectedOrderId(order.id)}
            >
              <Text style={styles.choiceTitle}>{order.orderNumber}</Text>
              <Text style={styles.choiceMeta}>${order.total.toFixed(2)} | {order.status}</Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          value={reason}
          onChangeText={setReason}
          placeholder="Reason for return"
          placeholderTextColor={COLORS.textSoft}
          style={styles.input}
          multiline
        />
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Extra notes (optional)"
          placeholderTextColor={COLORS.textSoft}
          style={[styles.input, styles.notesInput]}
          multiline
        />
        <Pressable
          style={styles.primaryButton}
          onPress={() => submitMutation.mutate()}
          disabled={!selectedOrderId || reason.trim().length < 10 || submitMutation.isPending}
        >
          <Text style={styles.primaryButtonLabel}>{submitMutation.isPending ? 'Submitting...' : 'Submit Return Request'}</Text>
        </Pressable>
        {submitMutation.isSuccess ? <Text style={styles.success}>Return request submitted.</Text> : null}
        {submitMutation.error ? <Text style={styles.error}>{(submitMutation.error as Error).message}</Text> : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Existing Requests</Text>
        {(returnsQuery.data || []).length ? (
          (returnsQuery.data || []).map((request) => (
            <View key={request.id} style={styles.requestCard}>
              <Text style={styles.choiceTitle}>{request.order_number}</Text>
              <Text style={styles.choiceMeta}>{request.status.toUpperCase()}</Text>
              <Text style={styles.helper}>{request.reason}</Text>
              {request.notes ? <Text style={styles.helper}>{request.notes}</Text> : null}
            </View>
          ))
        ) : (
          <Text style={styles.helper}>No return requests yet.</Text>
        )}
      </View>

      <Pressable style={styles.secondaryButton} onPress={() => router.back()}>
        <Text style={styles.secondaryButtonLabel}>Back</Text>
      </Pressable>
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
    gap: 10,
  },
  title: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
  },
  helper: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  choiceWrap: {
    gap: 10,
  },
  choiceCard: {
    borderRadius: 18,
    padding: 14,
    backgroundColor: '#0f0f10',
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
  },
  choiceCardActive: {
    borderColor: COLORS.gold,
    backgroundColor: 'rgba(214,171,98,0.12)',
  },
  choiceTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  choiceMeta: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: '#0c0c0c',
    color: COLORS.text,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    minHeight: 64,
    textAlignVertical: 'top',
  },
  notesInput: {
    minHeight: 90,
  },
  requestCard: {
    borderRadius: 18,
    padding: 14,
    backgroundColor: '#0f0f10',
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  primaryButton: {
    borderRadius: 999,
    backgroundColor: COLORS.text,
    alignItems: 'center',
    paddingVertical: 14,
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
    alignItems: 'center',
    paddingVertical: 14,
  },
  secondaryButtonLabel: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  success: {
    color: COLORS.success,
    fontSize: 14,
  },
  error: {
    color: COLORS.danger,
    fontSize: 14,
  },
})
