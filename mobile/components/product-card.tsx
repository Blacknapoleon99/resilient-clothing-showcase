import { Image } from 'expo-image'
import { router } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { COLORS, RADIUS, TYPE } from '@/lib/config'
import { triggerLightImpact } from '@/lib/feedback'
import type { Product } from '@/lib/types'

export function ProductCard({ product }: { product: Product }) {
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
          source={{ uri: product.frontImage || product.images?.[0] || undefined }}
          style={styles.image}
          contentFit="contain"
          transition={160}
        />
      </View>

      <View style={styles.copy}>
        <Text style={styles.meta}>{product.category}</Text>
        <Text style={styles.title} numberOfLines={2}>
          {product.name}
        </Text>
        <View style={styles.priceRow}>
          <Text style={styles.price}>${Number(product.price).toFixed(2)}</Text>
          {product.hasVariants ? (
            <Text style={styles.supporting}>{product.variantCount} options</Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    marginBottom: 18,
  },
  cardPressed: {
    transform: [{ scale: 0.987 }],
    opacity: 0.95,
  },
  imageShell: {
    width: '100%',
    aspectRatio: 0.9,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.panel,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  copy: {
    gap: 4,
    paddingHorizontal: 2,
  },
  meta: {
    color: COLORS.gold,
    fontSize: TYPE.caption,
    letterSpacing: 1.8,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  title: {
    color: COLORS.text,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  price: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
  },
  supporting: {
    color: COLORS.textSoft,
    fontSize: 12,
    fontWeight: '600',
  },
})
