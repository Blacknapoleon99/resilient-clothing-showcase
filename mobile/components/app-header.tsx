import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { BrandWordmark } from '@/components/brand'
import { COLORS, RADIUS, TYPE } from '@/lib/config'
import { triggerSelectionFeedback } from '@/lib/feedback'
import { useAppState } from '@/providers/app-provider'

export type AppHeaderProps = {
  title?: string
  subtitle?: string
  showBack?: boolean
  showWordmark?: boolean
  showCart?: boolean
  showSearch?: boolean
  rightAction?: React.ReactNode
}

export function AppHeader({
  title,
  subtitle,
  showBack = true,
  showWordmark = true,
  showCart = true,
  showSearch = false,
  rightAction,
}: AppHeaderProps) {
  const { cart } = useAppState()
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  const handleBack = () => {
    void triggerSelectionFeedback()
    if (router.canGoBack()) {
      router.back()
    } else {
      router.replace('/')
    }
  }

  return (
    <View style={styles.container}>
      {(showWordmark || showBack) ? (
        <View style={styles.logoRow}>
          {showBack ? (
            <Pressable
              style={styles.backBtn}
              onPress={handleBack}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <Ionicons name="arrow-back" size={20} color={COLORS.text} />
            </Pressable>
          ) : null}
          {showWordmark ? (
            <BrandWordmark width={184} height={24} style={styles.wordmark} />
          ) : null}
        </View>
      ) : null}

      {(title || rightAction || showCart) ? (
        <View style={styles.row}>
          <View style={styles.copy}>
            {title ? <Text style={styles.title}>{title}</Text> : null}
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>

          <View style={styles.actionsRow}>
            {showSearch ? (
              <Pressable
                style={({ pressed }) => [styles.actionBtn, pressed ? styles.cartPressed : null]}
                onPress={() => {
                  void triggerSelectionFeedback()
                  router.push('/shop')
                }}
              >
                <Ionicons name="search-outline" size={19} color={COLORS.text} />
              </Pressable>
            ) : null}

            {rightAction || (showCart ? (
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
            ) : null)}
          </View>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 60, // Room for iOS Expo Go blue gear
  },
  actionBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.icon,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    alignItems: 'center',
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
