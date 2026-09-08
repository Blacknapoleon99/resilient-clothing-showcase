import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { COLORS, RADIUS, TYPE } from '@/lib/config'
import { triggerLightImpact, triggerSelectionFeedback } from '@/lib/feedback'
import type { Product } from '@/lib/types'

export function ProductCard({ product }: { product: Product }) {
  const [showBack, setShowBack] = useState(false)
  const hasBack = Boolean(product.backImage && product.backImage !== product.frontImage)
  const displayImage = showBack && hasBack ? product.backImage : (product.frontImage || product.images?.[0])
  const isSoldOut = product.inStock === false || product.stockQuantity <= 0

  const toggleFlip = (e: any) => {
    e?.stopPropagation?.()
    void triggerSelectionFeedback()
    setShowBack((prev) => !prev)
  }

  return (
    <Pressable
      onPressIn={() => {
        void triggerLightImpact()
      }}
      onPress={() => router.push({ pathname: '/product/[id]', params: { id: product.id } })}
      style={({ pressed }) => [styles.card, pressed ? styles.cardPressed : null]}
    >
      <View style={styles.imageShell}>
        <Image
          source={{ uri: displayImage || undefined }}
          style={styles.image}
          contentFit="contain"
          transition={200}
        />

        {hasBack ? (
          <Pressable style={styles.flipBtn} onPress={toggleFlip} hitSlop={8}>
            <Text style={styles.flipBtnText}>{showBack ? 'FRONT' : 'BACK'}</Text>
          </Pressable>
        ) : null}

        {isSoldOut ? (
          <View style={styles.soldOutBadge}>
            <Text style={styles.soldOutText}>SOLD OUT</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.copy}>
        <Text style={styles.meta}>{product.category ? product.category.replace('_', ' ') : 'ESSENTIAL'}</Text>
        <Text style={styles.title} numberOfLines={2}>
          {product.name}
        </Text>
        <View style={styles.priceRow}>
          <Text style={styles.price}>${Number(product.price).toFixed(2)}</Text>
          {product.hasVariants && product.variantCount ? (
            <Text style={styles.supporting}>{product.variantCount} sizes</Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    gap: 8,
    marginBottom: 16,
    width: '100%',
  },
  cardPressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.92,
  },
  imageShell: {
    width: '100%',
    aspectRatio: 0.92,
    backgroundColor: '#0f0f12',
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    position: 'relative',
  },
  image: {
    width: '92%',
    height: '92%',
  },
  flipBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.72)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  flipBtnText: {
    color: COLORS.text,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  soldOutBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(255,122,122,0.18)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,122,122,0.4)',
  },
  soldOutText: {
    color: COLORS.danger,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  copy: {
    gap: 3,
    paddingHorizontal: 2,
  },
  meta: {
    color: COLORS.gold,
    fontSize: 10,
    letterSpacing: 1.4,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  title: {
    color: COLORS.text,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  price: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
  },
  supporting: {
    color: COLORS.textSoft,
    fontSize: 11,
    fontWeight: '600',
  },
})
