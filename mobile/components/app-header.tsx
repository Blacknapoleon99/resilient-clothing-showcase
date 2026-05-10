import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { BrandWordmark } from '@/components/brand'
import { COLORS, RADIUS, TYPE } from '@/lib/config'
import { triggerSelectionFeedback } from '@/lib/feedback'
import { useAppState } from '@/providers/app-provider'

export function AppHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const { cart } = useAppState()
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <View style={styles.container}>
      <View style={styles.logoRow}>
        <BrandWordmark width={184} height={24} style={styles.wordmark} />
      </View>

      <View style={styles.row}>
        <View style={styles.copy}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>

        <Pressable
          style={({ pressed }) => [styles.cart, pressed ? styles.cartPressed : null]}
          onPressIn={() => {
            void triggerSelectionFeedback()
          }}
          onPress={() => router.push('/cart')}
        >
          <Ionicons name="bag-handle-outline" size={20} color={COLORS.text} />
          {cartCount > 0 ? <Text style={styles.cartCount}>{cartCount}</Text> : null}
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  logoRow: {
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 16,
  },
  copy: {
    flex: 1,
    gap: 4,
  },
  wordmark: {
    width: 184,
    height: 24,
    opacity: 0.96,
  },
  title: {
    color: COLORS.text,
    fontSize: TYPE.title,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  cart: {
    minWidth: 40,
    height: 40,
    borderRadius: RADIUS.icon,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  cartPressed: {
    transform: [{ scale: 0.96 }],
    opacity: 0.92,
  },
  cartCount: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: COLORS.gold,
    color: '#0b0b0b',
    fontSize: 11,
    fontWeight: '800',
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    textAlign: 'center',
    textAlignVertical: 'center',
    overflow: 'hidden',
    paddingTop: 2,
  },
})
