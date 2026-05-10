import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import * as Linking from 'expo-linking'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { AppHeader } from '@/components/app-header'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS } from '@/lib/config'
import { triggerLightImpact } from '@/lib/feedback'
import { formatSupportChatStatus, formatSupportChatTimestamp, isSupportStaff, sortSupportThreads } from '@/lib/support-chat'
import { useAppState } from '@/providers/app-provider'

const SUPPORT_EMAIL = 'support@example.com'

function ActionCard({
  eyebrow,
  title,
  body,
  primaryLabel,
  onPrimaryPress,
  secondaryLabel,
  onSecondaryPress,
}: {
  eyebrow: string
  title: string
  body: string
  primaryLabel: string
  onPrimaryPress: () => void
  secondaryLabel?: string
  onSecondaryPress?: () => void
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={styles.cardBody}>{body}</Text>
      <View style={styles.buttonRow}>
        <Pressable
          style={({ pressed }) => [styles.primaryButton, pressed ? styles.buttonPressed : null]}
          onPressIn={() => {
            void triggerLightImpact()
          }}
          onPress={onPrimaryPress}
        >
          <Text style={styles.primaryButtonLabel}>{primaryLabel}</Text>
        </Pressable>
        {secondaryLabel && onSecondaryPress ? (
          <Pressable
            style={({ pressed }) => [styles.secondaryButton, pressed ? styles.buttonPressed : null]}
            onPressIn={() => {
              void triggerLightImpact()
            }}
            onPress={onSecondaryPress}
          >
            <Text style={styles.secondaryButtonLabel}>{secondaryLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  )
}

export default function SupportScreen() {
  const { session, user } = useAppState()
  const staffUser = isSupportStaff(user)

  const threadQuery = useQuery({
    queryKey: ['support-threads', session?.accessToken],
    queryFn: () => api.fetchSupportThreads(session!.accessToken),
    enabled: Boolean(session?.accessToken),
    refetchInterval: 8000,
  })

  const inboxQuery = useQuery({
    queryKey: ['support-inbox-preview', session?.accessToken],
    queryFn: () => api.fetchSupportInbox(session!.accessToken, 'open'),
    enabled: Boolean(session?.accessToken && staffUser),
    refetchInterval: 8000,
  })

  const threads = sortSupportThreads(threadQuery.data || [])
  const inboxThreads = sortSupportThreads(inboxQuery.data || [])

  return (
    <Screen>
      <AppHeader title="Support" subtitle="Live support, order help, and secure chat transcripts inside the app." />

      {session?.accessToken ? (
        <ActionCard
          eyebrow="Live Support"
          title={threads.length ? 'Continue your support chat' : 'Start a secure support chat'}
          body={threads.length
            ? `${threads.filter((thread) => thread.status !== 'closed').length} active chat${threads.filter((thread) => thread.status !== 'closed').length === 1 ? '' : 's'} waiting inside your account.`
            : 'Talk to RESILIENT support in-app. Chats stay tied to your account, and a transcript is sent to your email when the conversation closes.'}
          primaryLabel={threads.length ? 'Open Live Support' : 'Start Live Support'}
          onPrimaryPress={() => router.push('/support-chat')}
          secondaryLabel="Email Support"
          onSecondaryPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
        />
      ) : (
        <ActionCard
          eyebrow="Live Support"
          title="Sign in to use secure live chat"
          body="Live support is tied to your RESILIENT account so orders, returns, and transcripts stay private and easy to follow."
          primaryLabel="Sign In"
          onPrimaryPress={() => router.push('/login')}
          secondaryLabel="Email Support"
          onSecondaryPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
        />
      )}

      {staffUser ? (
        <ActionCard
          eyebrow="Staff Inbox"
          title={inboxThreads.length ? `${inboxThreads.length} active support chat${inboxThreads.length === 1 ? '' : 's'} in the inbox` : 'Support inbox is quiet right now'}
          body="Managers and admins with 2FA can claim, answer, and close secure support chats directly from the mobile app."
          primaryLabel="Open Support Inbox"
          onPrimaryPress={() => router.push('/support-inbox')}
        />
      ) : null}

      {threads.length ? (
        <View style={styles.listCard}>
          <Text style={styles.sectionTitle}>Recent Chats</Text>
          <View style={styles.threadList}>
            {threads.slice(0, 3).map((thread) => (
              <Pressable
                key={thread.id}
                style={({ pressed }) => [styles.threadRow, pressed ? styles.buttonPressed : null]}
                onPressIn={() => {
                  void triggerLightImpact()
                }}
                onPress={() => router.push(`/support-chat/${thread.id}`)}
              >
                <View style={styles.threadCopy}>
                  <Text style={styles.threadTitle}>{thread.subject}</Text>
                  <Text style={styles.threadMeta}>
                    {formatSupportChatStatus(thread.status)} · {formatSupportChatTimestamp(thread.lastMessageAt)}
                  </Text>
                </View>
                <Text style={styles.threadLink}>Open</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.linkGrid}>
        <Pressable style={styles.linkCard} onPress={() => router.push('/track-order')}>
          <Text style={styles.linkTitle}>Track Order</Text>
          <Text style={styles.linkBody}>Run a public order lookup without leaving the app.</Text>
        </Pressable>
        <Pressable style={styles.linkCard} onPress={() => router.push('/returns')}>
          <Text style={styles.linkTitle}>Returns</Text>
          <Text style={styles.linkBody}>Start a return or check the status of one already in progress.</Text>
        </Pressable>
        <Pressable style={styles.linkCard} onPress={() => router.push('/privacy')}>
          <Text style={styles.linkTitle}>Privacy Policy</Text>
          <Text style={styles.linkBody}>Review how RESILIENT handles customer, order, and support data.</Text>
        </Pressable>
        <Pressable style={styles.linkCard} onPress={() => router.push('/terms')}>
          <Text style={styles.linkTitle}>Terms Of Service</Text>
          <Text style={styles.linkBody}>Review store, shipping, returns, and account terms.</Text>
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
    gap: 10,
  },
  eyebrow: {
    color: COLORS.gold,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 2.2,
    textTransform: 'uppercase',
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.9,
  },
  cardBody: {
    color: COLORS.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  buttonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingTop: 6,
  },
  primaryButton: {
    borderRadius: 999,
    backgroundColor: COLORS.text,
    paddingHorizontal: 18,
    paddingVertical: 13,
  },
  primaryButtonLabel: {
    color: '#050505',
    fontSize: 13,
    fontWeight: '800',
  },
  secondaryButton: {
    borderRadius: 999,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 18,
    paddingVertical: 13,
  },
  secondaryButtonLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  listCard: {
    borderRadius: 28,
    padding: 20,
    backgroundColor: COLORS.cardAlt,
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
    borderRadius: 20,
    padding: 16,
    backgroundColor: '#0d0d0d',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  threadLink: {
    color: COLORS.gold,
    fontSize: 13,
    fontWeight: '800',
  },
  linkGrid: {
    gap: 12,
  },
  linkCard: {
    borderRadius: 24,
    padding: 18,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  linkTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  linkBody: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  buttonPressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.94,
  },
})
