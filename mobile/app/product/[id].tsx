import { useMutation, useQuery } from '@tanstack/react-query'
import { Image } from 'expo-image'
import { useLocalSearchParams, router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { AppHeader } from '@/components/app-header'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS, RADIUS, TYPE } from '@/lib/config'
import { triggerLightImpact } from '@/lib/feedback'
import { useAppState } from '@/providers/app-provider'

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { addToCart, session } = useAppState()
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null)
  const [stockEmail, setStockEmail] = useState(session?.user.email || '')
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null)

  const productQuery = useQuery({ queryKey: ['product', id], queryFn: () => api.fetchProduct(id), enabled: Boolean(id) })
  const variantsQuery = useQuery({ queryKey: ['variants', id], queryFn: () => api.fetchProductVariants(id), enabled: Boolean(id) })
  const reviewsQuery = useQuery({ queryKey: ['reviews', id], queryFn: () => api.fetchReviews(id), enabled: Boolean(id) })
  const relatedProductsQuery = useQuery({ queryKey: ['products'], queryFn: api.fetchProducts, enabled: Boolean(id) })

  const wishlistMutation = useMutation({
    mutationFn: async () => {
      if (!session?.accessToken) throw new Error('Sign in to use wishlist.')
      await api.addWishlist(session.accessToken, id)
    },
  })

  const stockMutation = useMutation({
    mutationFn: async () => {
      const email = stockEmail.trim()
      if (!email) throw new Error('Enter an email address for stock alerts.')
      await api.subscribeToStockNotifications({
        email,
        productId: id,
        variantId: selectedVariant?.id || undefined,
      })
    },
  })

  const product = productQuery.data
  const variants = useMemo(() => variantsQuery.data || [], [variantsQuery.data])

  useEffect(() => {
    if (!variants.length) {
      setSelectedVariantId(null)
      return
    }

    setSelectedVariantId((current) => {
      if (current && variants.some((variant) => variant.id === current)) {
        return current
      }

      return variants.find((variant) => variant.stockQuantity > 0)?.id || variants[0].id
    })
  }, [variants])

  useEffect(() => {
    setStockEmail(session?.user.email || '')
  }, [session?.user.email])

  const selectedVariant = variants.find((variant) => variant.id === selectedVariantId) || variants[0] || null
  const selectedInStock = selectedVariant ? selectedVariant.stockQuantity > 0 : product?.inStock
  const reviewSummary = reviewsQuery.data
  const reviews = reviewSummary?.reviews || []
  const relatedProducts = useMemo(() => {
    if (!product || !relatedProductsQuery.data) return []
    return relatedProductsQuery.data
      .filter((candidate) => candidate.id !== product.id && candidate.category === product.category)
      .slice(0, 2)
  }, [product, relatedProductsQuery.data])

  const gallery = useMemo(() => {
    if (!product) return []
    const candidates = [
      selectedVariant?.imageUrl,
      product.frontImage,
      product.backImage,
      ...(product.images || []),
    ].filter(Boolean) as string[]

    return Array.from(new Set(candidates))
  }, [product, selectedVariant?.imageUrl])

  useEffect(() => {
    setSelectedImageUrl(gallery[0] || null)
  }, [gallery])

  if (!product) {
    return (
      <Screen>
        <Text style={{ color: COLORS.textMuted }}>Loading product...</Text>
      </Screen>
    )
  }

  return (
    <Screen scroll={false} contentContainerStyle={styles.screenContent}>
      <AppHeader title="Product" subtitle={product.category} showBack={true} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.galleryShell}>
          <Image
            source={{ uri: selectedImageUrl || undefined }}
            style={styles.heroImage}
            contentFit="contain"
            transition={160}
          />
        </View>

        {gallery.length > 1 ? (
          <View style={styles.thumbnailRow}>
            {gallery.slice(0, 4).map((imageUrl) => {
              const active = selectedImageUrl === imageUrl
              return (
                <Pressable
                  key={imageUrl}
                  style={[styles.thumbnail, active ? styles.thumbnailActive : null]}
                  onPress={() => setSelectedImageUrl(imageUrl)}
                >
                  <Image source={{ uri: imageUrl }} style={styles.thumbnailImage} contentFit="contain" />
                </Pressable>
              )
            })}
          </View>
        ) : null}

        <View style={styles.copy}>
          <Text style={styles.category}>{product.category}</Text>
          <Text style={styles.title}>{product.name}</Text>
          <View style={styles.priceRow}>
            <Text style={styles.price}>${Number(product.price).toFixed(2)}</Text>
            <Text style={styles.status}>{selectedInStock ? 'Ready to ship' : 'Back soon'}</Text>
          </View>
          <Text style={styles.description}>{product.description}</Text>
        </View>

        {variants.length > 0 ? (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Select Variant</Text>
            <View style={styles.variantGrid}>
              {variants.map((variant) => {
                const active = selectedVariantId === variant.id
                return (
                  <Pressable
                    key={variant.id}
                    style={[styles.variantChip, active ? styles.variantChipActive : null]}
                    onPress={() => {
                      void triggerLightImpact()
                      setSelectedVariantId(variant.id)
                      if (variant.imageUrl) {
                        setSelectedImageUrl(variant.imageUrl)
                      }
                    }}
                  >
                    <Text style={[styles.variantChipTitle, active ? styles.variantChipTitleActive : null]}>
                      {variant.color} / {variant.size}
                    </Text>
                    <Text style={[styles.variantChipMeta, active ? styles.variantChipMetaActive : null]}>
                      {variant.stockQuantity > 0 ? `${variant.stockQuantity} available` : 'Notify me'}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>
        ) : null}

        <View style={styles.actionPanel}>
          <View style={styles.actionButtons}>
            <Pressable
              style={[styles.primaryButton, !selectedInStock ? styles.disabledButton : null]}
              onPress={() => void addToCart(product, selectedVariant)}
              disabled={!selectedInStock}
            >
              <Text style={styles.primaryButtonLabel}>{selectedInStock ? 'Add to Cart' : 'Unavailable'}</Text>
            </Pressable>
            <Pressable style={styles.secondaryButton} onPress={() => wishlistMutation.mutate()}>
              <Text style={styles.secondaryButtonLabel}>Wishlist</Text>
            </Pressable>
          </View>
          {wishlistMutation.error ? <Text style={styles.helper}>{(wishlistMutation.error as Error).message}</Text> : null}
        </View>

        {!selectedInStock ? (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Back In Stock</Text>
            <Text style={styles.helper}>Get an email as soon as this configuration returns.</Text>
            <TextInput
              value={stockEmail}
              onChangeText={setStockEmail}
              placeholder="Email address"
              placeholderTextColor={COLORS.textSoft}
              style={styles.input}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Pressable style={styles.secondaryButtonWide} onPress={() => stockMutation.mutate()}>
              <Text style={styles.secondaryButtonLabel}>{stockMutation.isPending ? 'Saving Alert...' : 'Notify Me'}</Text>
            </Pressable>
            {stockMutation.isSuccess ? <Text style={styles.success}>We will email you when it is back.</Text> : null}
            {stockMutation.error ? <Text style={styles.helper}>{(stockMutation.error as Error).message}</Text> : null}
          </View>
        ) : null}

        {product.features?.length ? (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Details</Text>
            {product.features.map((feature) => (
              <Text key={feature} style={styles.feature}>
                {feature}
              </Text>
            ))}
          </View>
        ) : null}

        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Reviews</Text>
          {reviewSummary?.averageRating ? (
            <Text style={styles.meta}>
              {reviewSummary.averageRating.toFixed(1)}/5 from {reviewSummary.totalReviews} review{reviewSummary.totalReviews === 1 ? '' : 's'}
            </Text>
          ) : null}
          {reviews.slice(0, 3).map((review) => (
            <View key={review.id} style={styles.review}>
              <Text style={styles.reviewTitle}>
                {review.reviewerName} · {review.rating}/5
              </Text>
              {review.content ? <Text style={styles.reviewBody}>{review.content}</Text> : null}
            </View>
          ))}
          {!reviews.length ? <Text style={styles.helper}>No reviews yet.</Text> : null}
        </View>

        {relatedProducts.length > 0 ? (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>You May Also Like</Text>
            {relatedProducts.map((related) => (
              <Pressable
                key={related.id}
                style={styles.relatedItem}
                onPress={() => router.push({ pathname: '/product/[id]', params: { id: related.id } })}
              >
                <Text style={styles.relatedTitle}>{related.name}</Text>
                <Text style={styles.relatedMeta}>${Number(related.price).toFixed(2)}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  screenContent: {
    paddingBottom: 0,
  },
  scrollContent: {
    gap: 18,
    paddingBottom: 128,
  },
  galleryShell: {
    width: '100%',
    aspectRatio: 0.9,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.panel,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    padding: 12,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  thumbnailRow: {
    flexDirection: 'row',
    gap: 10,
  },
  thumbnail: {
    width: 72,
    height: 88,
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.surface,
    padding: 8,
  },
  thumbnailActive: {
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  copy: {
    gap: 6,
  },
  category: {
    color: COLORS.gold,
    fontSize: TYPE.caption,
    letterSpacing: 1.8,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  title: {
    color: COLORS.text,
    fontSize: 32,
    lineHeight: 34,
    fontWeight: '900',
    letterSpacing: -1,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  price: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
  },
  status: {
    color: COLORS.textSoft,
    fontSize: 13,
    fontWeight: '700',
  },
  description: {
    color: COLORS.textMuted,
    fontSize: TYPE.body,
    lineHeight: 22,
  },
  panel: {
    gap: 10,
    paddingTop: 4,
  },
  panelTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  variantGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  variantChip: {
    minWidth: '47%',
    borderRadius: RADIUS.button,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: COLORS.surface,
    gap: 4,
  },
  variantChipActive: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.gold,
  },
  variantChipTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  variantChipTitleActive: {
    color: COLORS.text,
  },
  variantChipMeta: {
    color: COLORS.textSoft,
    fontSize: 12,
  },
  variantChipMetaActive: {
    color: COLORS.gold,
  },
  actionPanel: {
    gap: 10,
    paddingTop: 6,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryButton: {
    flex: 1,
    borderRadius: RADIUS.button,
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
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  secondaryButtonWide: {
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  secondaryButtonLabel: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.42,
  },
  feature: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  helper: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 20,
  },
  success: {
    color: COLORS.success,
    fontSize: 13,
    lineHeight: 20,
  },
  meta: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
  review: {
    gap: 4,
    paddingTop: 4,
  },
  reviewTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  reviewBody: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  input: {
    borderRadius: RADIUS.input,
    backgroundColor: COLORS.surface,
    color: COLORS.text,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: TYPE.body,
  },
  relatedItem: {
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.hairline,
    gap: 4,
  },
  relatedTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  relatedMeta: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
})
