import { FlashList } from '@shopify/flash-list'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { StyleSheet, Text } from 'react-native'
import { AppHeader } from '@/components/app-header'
import { LockedState } from '@/components/locked-state'
import { ProductCard } from '@/components/product-card'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS } from '@/lib/config'
import { useAppState } from '@/providers/app-provider'

export default function WishlistScreen() {
  const { session } = useAppState()
  const queryClient = useQueryClient()
  const wishlistQuery = useQuery({
    queryKey: ['wishlist', session?.user.id],
    queryFn: () => api.fetchWishlist(session!.accessToken),
    enabled: Boolean(session?.accessToken),
  })

  useMutation({
    mutationFn: (productId: string) => api.removeWishlist(session!.accessToken, productId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wishlist'] }),
  })

  if (!session) {
    return (
      <Screen>
        <AppHeader title="Wishlist" subtitle="Sign in to sync your saved pieces." showBack={false} />
        <LockedState title="Sign In Required" message="Wishlist sync is available once you log in from the Account tab." />
      </Screen>
    )
  }

  return (
    <Screen scroll={false}>
      <AppHeader title="Wishlist" subtitle="Your saved pieces stay tied to the current account." showBack={false} />
      <FlashList
        data={wishlistQuery.data || []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ProductCard
            product={{
              id: item.productId,
              name: item.name,
              description: '',
              price: item.price,
              category: 'Wishlist',
              stockQuantity: item.inStock ? 1 : 0,
              variantCount: 0,
              hasVariants: false,
              images: item.images,
              features: [],
              inStock: item.inStock,
            }}
          />
        )}
        ListEmptyComponent={<Text style={styles.empty}>Your wishlist is empty.</Text>}
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  empty: {
    color: COLORS.textMuted,
    fontSize: 15,
    paddingTop: 18,
  },
})
