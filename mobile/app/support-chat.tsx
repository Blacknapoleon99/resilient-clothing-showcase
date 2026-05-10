import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { AppHeader } from '@/components/app-header'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS } from '@/lib/config'
import { triggerLightImpact, triggerSuccessFeedback } from '@/lib/feedback'
import { formatSupportChatStatus, formatSupportChatTimestamp, sortSupportThreads } from '@/lib/support-chat'
import { useAppState } from '@/providers/app-provider'

export default function SupportChatScreen() {
  const queryClient = useQueryClient()
  const { session } = useAppState()
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!session?.accessToken) {
      router.replace('/support')
    }
  }, [session?.accessToken])

  const threadsQuery = useQuery({
    queryKey: ['support-threads', session?.accessToken],
    queryFn: () => api.fetchSupportThreads(session!.accessToken),
    enabled: Boolean(session?.accessToken),
    refetchInterval: 8000,
  })

  const createMutation = useMutation({
    mutationFn: () => api.createSupportThread(session!.accessToken, { subject, message }),
    onSuccess: async (result) => {
      setSubject('')
      setMessage('')
      setError('')
      await queryClient.invalidateQueries({ queryKey: ['support-threads', session?.accessToken] })
      void triggerSuccessFeedback()
      router.push(`/support-chat/${result.thread.id}`)
    },
    onError: (mutationError: any) => {
      setError(mutationError.message || 'Could not start support chat.')
    },
  })

  const threads = sortSupportThreads(threadsQuery.data || [])

  return (
    <Screen>
      <AppHeader title="Live Support" subtitle="Secure chat tied to your account, with email transcripts sent when chats close." />

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Start a new chat</Text>
        <Text style={styles.helper}>Order issues, shipping questions, returns, sizing, or anything else you need from the RESILIENT team.</Text>
        <TextInput
          value={subject}
          onChangeText={(value) => {
            setSubject(value)
            if (error) setError('')
          }}
          placeholder="Subject"
          placeholderTextColor={COLORS.textSoft}
          style={styles.input}
        />
        <TextInput
          value={message}
          onChangeText={(value) => {
            setMessage(value)
            if (error) setError('')
          }}
          placeholder="Tell support what you need help with"
          placeholderTextColor={COLORS.textSoft}
          multiline
          style={[styles.input, styles.messageInput]}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable
          style={({ pressed }) => [styles.primaryButton, pressed ? styles.buttonPressed : null]}
          onPressIn={() => {
            void triggerLightImpact()
          }}
          onPress={() => {
            if (!message.trim()) {
              setError('Add a message so support knows how to help.')
              return
            }
            createMutation.mutate()
          }}
          disabled={createMutation.isPending}
        >
          <Text style={styles.primaryButtonLabel}>{createMutation.isPending ? 'Starting...' : 'Start Live Chat'}</Text>
        </Pressable>
      </View>

      <View style={styles.cardAlt}>
        <Text style={styles.sectionTitle}>Your chats</Text>
        {threads.length ? (
          <View style={styles.threadList}>
            {threads.map((thread) => (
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
        ) : (
          <Text style={styles.helper}>You do not have any support chats yet.</Text>
        )}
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
    gap: 12,
  },
  cardAlt: {
    borderRadius: 28,
    padding: 20,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  helper: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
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
  },
  messageInput: {
    minHeight: 120,
    textAlignVertical: 'top',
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
  error: {
    color: COLORS.danger,
    fontSize: 14,
    lineHeight: 20,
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
  buttonPressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.94,
  },
})
