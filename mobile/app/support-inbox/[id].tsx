import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { AppHeader } from '@/components/app-header'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS } from '@/lib/config'
import { triggerLightImpact, triggerSuccessFeedback } from '@/lib/feedback'
import { formatSupportChatStatus, formatSupportChatTimestamp, isSupportStaff } from '@/lib/support-chat'
import type { SupportChatMessage } from '@/lib/types'
import { useAppState } from '@/providers/app-provider'

function ChatBubble({
  message,
  mine,
}: {
  message: SupportChatMessage
  mine: boolean
}) {
  return (
    <View style={[styles.bubbleWrap, mine ? styles.bubbleWrapMine : styles.bubbleWrapOther]}>
      <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}>
        <Text style={[styles.bubbleSender, mine ? styles.bubbleSenderMine : null]}>
          {mine ? 'You' : message.senderDisplayName}
        </Text>
        <Text style={[styles.bubbleBody, mine ? styles.bubbleBodyMine : null]}>{message.body}</Text>
        <Text style={[styles.bubbleMeta, mine ? styles.bubbleMetaMine : null]}>
          {formatSupportChatTimestamp(message.createdAt)}
        </Text>
      </View>
    </View>
  )
}

export default function SupportInboxThreadScreen() {
  const queryClient = useQueryClient()
  const scrollRef = useRef<ScrollView | null>(null)
  const { id } = useLocalSearchParams<{ id: string }>()
  const { session, user } = useAppState()
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!session?.accessToken || !isSupportStaff(user)) {
      router.replace('/support')
    }
  }, [session?.accessToken, user])

  const threadQuery = useQuery({
    queryKey: ['support-inbox-thread', session?.accessToken, id],
    queryFn: () => api.fetchSupportInboxThread(session!.accessToken, String(id)),
    enabled: Boolean(session?.accessToken && id && isSupportStaff(user)),
    refetchInterval: (query) => query.state.data?.thread.status === 'closed' ? false : 4000,
  })

  useEffect(() => {
    if (!threadQuery.data?.messages.length) return
    const timeout = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true })
    }, 60)
    return () => clearTimeout(timeout)
  }, [threadQuery.data?.messages.length])

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['support-inbox-thread', session?.accessToken, id] }),
      queryClient.invalidateQueries({ queryKey: ['support-inbox', session?.accessToken] }),
      queryClient.invalidateQueries({ queryKey: ['support-inbox-preview', session?.accessToken] }),
      queryClient.invalidateQueries({ queryKey: ['support-threads'] }),
    ])
  }

  const claimMutation = useMutation({
    mutationFn: () => api.claimSupportInboxThread(session!.accessToken, String(id)),
    onSuccess: async () => {
      await invalidate()
      void triggerSuccessFeedback()
    },
    onError: (mutationError: any) => {
      setError(mutationError.message || 'Could not claim support chat.')
    },
  })

  const sendMutation = useMutation({
    mutationFn: () => api.sendSupportInboxMessage(session!.accessToken, String(id), draft),
    onSuccess: async (result) => {
      setDraft('')
      setError('')
      queryClient.setQueryData(['support-inbox-thread', session?.accessToken, id], result)
      await invalidate()
      void triggerSuccessFeedback()
    },
    onError: (mutationError: any) => {
      setError(mutationError.message || 'Could not send reply.')
    },
  })

  const closeMutation = useMutation({
    mutationFn: () => api.closeSupportInboxThread(session!.accessToken, String(id)),
    onSuccess: async (result) => {
      setError('')
      queryClient.setQueryData(['support-inbox-thread', session?.accessToken, id], result)
      await invalidate()
      void triggerSuccessFeedback()
    },
    onError: (mutationError: any) => {
      setError(mutationError.message || 'Could not close support chat.')
    },
  })

  const thread = threadQuery.data?.thread
  const messages = threadQuery.data?.messages || []
  const isClosed = thread?.status === 'closed'
  const isMine = (message: SupportChatMessage) => message.senderUserId === user?.id || message.senderEmail === user?.email

  return (
    <Screen scroll={false} contentContainerStyle={styles.screenContent}>
      <AppHeader
        title={thread?.subject || 'Support Inbox'}
        subtitle={thread ? `${thread.customerName || thread.customerEmail} · ${formatSupportChatStatus(thread.status)}` : 'Loading live support thread...'}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.select({ ios: 'padding', default: undefined })}
        keyboardVerticalOffset={Platform.select({ ios: 12, default: 0 })}
      >
        <View style={styles.threadCard}>
          <View style={styles.threadTopRow}>
            <View style={styles.threadMetaCopy}>
              <Text style={styles.threadStatus}>{thread ? formatSupportChatStatus(thread.status) : 'Loading...'}</Text>
              <Text style={styles.threadSubtle}>
                {thread?.assignedStaffEmail ? `Assigned to ${thread.assignedStaffEmail}` : 'Unassigned'} · {thread ? formatSupportChatTimestamp(thread.lastMessageAt) : ''}
              </Text>
            </View>
            <View style={styles.staffActions}>
              {!thread?.assignedStaffEmail || thread.assignedStaffEmail !== user?.email ? (
                <Pressable
                  style={({ pressed }) => [styles.secondaryButton, pressed ? styles.buttonPressed : null]}
                  onPressIn={() => {
                    void triggerLightImpact()
                  }}
                  onPress={() => claimMutation.mutate()}
                  disabled={claimMutation.isPending}
                >
                  <Text style={styles.secondaryButtonLabel}>{claimMutation.isPending ? 'Claiming...' : 'Claim'}</Text>
                </Pressable>
              ) : null}
              {!isClosed ? (
                <Pressable
                  style={({ pressed }) => [styles.closeButton, pressed ? styles.buttonPressed : null]}
                  onPressIn={() => {
                    void triggerLightImpact()
                  }}
                  onPress={() => closeMutation.mutate()}
                  disabled={closeMutation.isPending}
                >
                  <Text style={styles.closeButtonLabel}>{closeMutation.isPending ? 'Closing...' : 'Close'}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          <ScrollView ref={scrollRef} style={styles.messages} contentContainerStyle={styles.messagesContent} showsVerticalScrollIndicator={false}>
            {messages.map((message) => (
              <ChatBubble key={message.id} message={message} mine={isMine(message)} />
            ))}
          </ScrollView>

          {error ? <Text style={styles.error}>{error}</Text> : null}
          {isClosed ? (
            <View style={styles.closedState}>
              <Text style={styles.closedTitle}>This chat is closed.</Text>
              <Text style={styles.closedBody}>A transcript stays saved for support history, and the customer receives a copy by email.</Text>
            </View>
          ) : (
            <View style={styles.composer}>
              <TextInput
                value={draft}
                onChangeText={(value) => {
                  setDraft(value)
                  if (error) setError('')
                }}
                placeholder="Reply to the customer"
                placeholderTextColor={COLORS.textSoft}
                multiline
                style={styles.composerInput}
              />
              <Pressable
                style={({ pressed }) => [styles.sendButton, pressed ? styles.buttonPressed : null]}
                onPressIn={() => {
                  void triggerLightImpact()
                }}
                onPress={() => {
                  if (!draft.trim()) {
                    setError('Write a reply before sending.')
                    return
                  }
                  sendMutation.mutate()
                }}
                disabled={sendMutation.isPending}
              >
                <Text style={styles.sendButtonLabel}>{sendMutation.isPending ? 'Sending...' : 'Send'}</Text>
              </Pressable>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  screenContent: {
    flex: 1,
    gap: 16,
  },
  flex: {
    flex: 1,
  },
  threadCard: {
    flex: 1,
    borderRadius: 28,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  threadTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  threadMetaCopy: {
    flex: 1,
    gap: 4,
  },
  threadStatus: {
    color: COLORS.gold,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 2.2,
    textTransform: 'uppercase',
  },
  threadSubtle: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  staffActions: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryButton: {
    borderRadius: 999,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  secondaryButtonLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  closeButton: {
    borderRadius: 999,
    backgroundColor: COLORS.text,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  closeButtonLabel: {
    color: '#050505',
    fontSize: 12,
    fontWeight: '800',
  },
  messages: {
    flex: 1,
  },
  messagesContent: {
    paddingHorizontal: 14,
    paddingVertical: 16,
    gap: 10,
  },
  bubbleWrap: {
    width: '100%',
  },
  bubbleWrapMine: {
    alignItems: 'flex-end',
  },
  bubbleWrapOther: {
    alignItems: 'flex-start',
  },
  bubble: {
    maxWidth: '88%',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 6,
  },
  bubbleMine: {
    backgroundColor: COLORS.text,
  },
  bubbleOther: {
    backgroundColor: '#101010',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  bubbleSender: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: '800',
  },
  bubbleSenderMine: {
    color: '#050505',
  },
  bubbleBody: {
    color: COLORS.text,
    fontSize: 15,
    lineHeight: 22,
  },
  bubbleBodyMine: {
    color: '#050505',
  },
  bubbleMeta: {
    color: COLORS.textSoft,
    fontSize: 11,
    fontWeight: '600',
  },
  bubbleMetaMine: {
    color: 'rgba(5,5,5,0.62)',
  },
  composer: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: '#0a0a0a',
    alignItems: 'flex-end',
  },
  composerInput: {
    flex: 1,
    minHeight: 54,
    maxHeight: 124,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.cardAlt,
    color: COLORS.text,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 15,
    textAlignVertical: 'top',
  },
  sendButton: {
    borderRadius: 999,
    backgroundColor: COLORS.text,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  sendButtonLabel: {
    color: '#050505',
    fontSize: 13,
    fontWeight: '800',
  },
  error: {
    color: COLORS.danger,
    fontSize: 13,
    lineHeight: 19,
    paddingHorizontal: 14,
    paddingBottom: 8,
  },
  closedState: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 4,
    backgroundColor: '#0a0a0a',
  },
  closedTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
  },
  closedBody: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  buttonPressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.94,
  },
})
