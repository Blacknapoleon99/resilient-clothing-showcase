import { router } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { COLORS } from '@/lib/config'
import { triggerMediumImpact } from '@/lib/feedback'
import { useAppState } from '@/providers/app-provider'

export function LockedState({ title, message }: { title: string; message: string }) {
  const { clearPreviewUnlock } = useAppState()

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      <Pressable
        style={({ pressed }) => [styles.button, pressed ? styles.buttonPressed : null]}
        onPressIn={() => {
          void triggerMediumImpact()
        }}
        onPress={async () => {
          await clearPreviewUnlock()
          router.replace('/(tabs)')
        }}
      >
        <Text style={styles.buttonLabel}>Back To Launch Gate</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 28,
    padding: 22,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  title: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  message: {
    color: COLORS.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  button: {
    marginTop: 8,
    alignSelf: 'flex-start',
    borderRadius: 999,
    backgroundColor: COLORS.text,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  buttonPressed: {
    transform: [{ scale: 0.97 }],
    opacity: 0.94,
  },
  buttonLabel: {
    color: '#050505',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
})
