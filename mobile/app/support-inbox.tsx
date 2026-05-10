import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { AppHeader } from '@/components/app-header'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS } from '@/lib/config'
import { triggerLightImpact } from '@/lib/feedback'
import { formatSupportChatStatus, formatSupportChatTimestamp, isSupportStaff, sortSupportThreads } from '@/lib/support-chat'
import { useAppState } from '@/providers/app-provider'

const FILTERS = ['open', 'waiting_for_staff', 'waiting_for_customer', 'closed', 'all'] as const

export default function SupportInboxScreen() {
  const { session, user } = useAppState()
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('open')

  useEffect(() => {
    if (!session?.accessToken || !isSupportStaff(user)) {
      router.replace('/support')
    }
  }, [session?.accessToken, user])

  const inboxQuery = useQuery({
    queryKey: ['support-inbox', session?.accessToken, filter],
    queryFn: () => api.fetchSupportInbox(session!.accessToken, filter),
    enabled: Boolean(session?.accessToken && isSupportStaff(user)),
    refetchInterval: 4000,
  })

  const threads = sortSupportThreads(inboxQuery.data || [])

  return (
    <Screen>
      <AppHeader title="Support Inbox" subtitle="Claim, answer, and close live customer chats from the RESILIENT mobile admin flow." />

      <View style={styles.filterRow}>
        {FILTERS.map((value) => (
          <Pressable
            key={value}
            style={[styles.filterChip, filter === value ? styles.filterChipActive : null]}
            onPress={() => {
              void triggerLightImpact()
              setFilter(value)
            }}
          >
            <Text style={[styles.filterLabel, filter === value ? styles.filterLabelActive : null]}>
              {value.replace(/_/g, ' ')}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{threads.length} chat{threads.length === 1 ? '' : 's'} in view</Text>
        <View style={styles.threadList}>
          {threads.map((thread) => (
            <Pressable
              key={thread.id}
              style={({ pressed }) => [styles.threadRow, pressed ? styles.buttonPressed : null]}
              onPressIn={() => {
                void triggerLightImpact()
              }}
              onPress={() => router.push(`/support-inbox/${thread.id}`)}
            >
              <View style={styles.threadCopy}>
                <Text style={styles.threadTitle}>{thread.subject}</Text>
                <Text style={styles.threadMeta}>
                  {thread.customerName || thread.customerEmail}
                </Text>
                <Text style={styles.threadSubtle}>
                  {formatSupportChatStatus(thread.status)} · {formatSupportChatTimestamp(thread.lastMessageAt)}
                </Text>
              </View>
              <View style={styles.threadAside}>
                <Text style={styles.threadAssign}>
                  {thread.assignedStaffEmail ? `Assigned: ${thread.assignedStaffEmail}` : 'Unassigned'}
                </Text>
                <Text style={styles.threadLink}>Open</Text>
              </View>
            </Pressable>
          ))}
          {!threads.length ? (
            <Text style={styles.emptyText}>No chats match this inbox filter right now.</Text>
          ) : null}
        </View>
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  filterChip: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.text,
  },
  filterLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  filterLabelActive: {
    color: '#050505',
  },
  card: {
    borderRadius: 28,
    padding: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 14,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  threadList: {
    gap: 10,
  },
  threadRow: {
    borderRadius: 22,
    padding: 16,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  threadCopy: {
    flex: 1,
    gap: 4,
  },
  threadTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  threadMeta: {
    color: COLORS.gold,
    fontSize: 13,
    fontWeight: '700',
  },
  threadSubtle: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  threadAside: {
    alignItems: 'flex-end',
    gap: 6,
  },
  threadAssign: {
    color: COLORS.textSoft,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'right',
    maxWidth: 120,
  },
  threadLink: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  buttonPressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.94,
  },
})
