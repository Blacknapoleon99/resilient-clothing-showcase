import { FlashList } from '@shopify/flash-list'
import { useQuery } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { useDeferredValue, useMemo, useState } from 'react'
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { AppHeader } from '@/components/app-header'
import { ProductCard } from '@/components/product-card'
import { api } from '@/lib/api'
import { COLORS, RADIUS, SITE_BASE, TYPE } from '@/lib/config'
import { triggerLightImpact, triggerSelectionFeedback } from '@/lib/feedback'
import { useAutoHidingNavbar } from '@/lib/useAutoHidingNavbar'
import type { Product } from '@/lib/types'

type SortOption = 'newest' | 'price-low' | 'price-high'

const VINTAGE_WEB_URL = `${SITE_BASE}/vintage-tees`

export default function VintageTeesScreen({ isTab = false }: { isTab?: boolean }) {
  const { onScroll } = useAutoHidingNavbar()
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<SortOption>('newest')
  const deferredSearch = useDeferredValue(search)

  const productsQuery = useQuery({
    queryKey: ['products'],
    queryFn: api.fetchProducts,
  })

  const vintageProducts = useMemo(() => {
    const all = productsQuery.data || []
    return all.filter(
      (p) =>
        p.category === 'VINTAGE_TEES' ||
        p.category.toLowerCase().includes('vintage') ||
        p.name.toLowerCase().includes('artboard') ||
        p.name.toLowerCase().includes('tee') ||
        p.name.toLowerCase().includes('shirt')
    )
  }, [productsQuery.data])

  const filteredProducts = useMemo(() => {
    const list = vintageProducts.filter((p) => {
      if (!deferredSearch.trim()) return true
      const query = deferredSearch.toLowerCase()
      return (
        p.name.toLowerCase().includes(query) ||
        (p.description && p.description.toLowerCase().includes(query)) ||
        p.category.toLowerCase().includes(query)
      )
    })

    if (sort === 'price-low') {
      return [...list].sort((a, b) => Number(a.price) - Number(b.price))
    }
    if (sort === 'price-high') {
      return [...list].sort((a, b) => Number(b.price) - Number(a.price))
    }
    return [...list].sort((a, b) => {
      const aDate = a.createdAt ? Date.parse(a.createdAt) : 0
      const bDate = b.createdAt ? Date.parse(b.createdAt) : 0
      return bDate - aDate
    })
  }, [vintageProducts, deferredSearch, sort])

  const openLiveWebsite = async () => {
    void triggerLightImpact()
    await WebBrowser.openBrowserAsync(VINTAGE_WEB_URL)
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <AppHeader
        title="Vintage Tees"
        showBack={!isTab}
        rightAction={
          <Pressable style={styles.cartIconBtn} onPress={() => router.push('/cart')}>
            <Ionicons name="bag-outline" size={22} color={COLORS.text} />
          </Pressable>
        }
      />

      <FlashList
        data={filteredProducts}
        keyExtractor={(item) => item.id}
        numColumns={2}
        estimatedItemSize={260}
        contentContainerStyle={styles.listContent}
        onScroll={onScroll}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={productsQuery.isRefetching}
            onRefresh={() => void productsQuery.refetch()}
            tintColor={COLORS.gold}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerHero}>
            <View style={styles.badgeRow}>
              <View style={styles.tagBadge}>
                <Text style={styles.tagBadgeText}>RACE-NIGHT HERITAGE</Text>
              </View>
              <Text style={styles.countText}>{vintageProducts.length} DESIGNS</Text>
            </View>

            <Text style={styles.heroTitle}>VINTAGE TEES</Text>
            <Text style={styles.heroSubtitle}>
              Limited RESILIENT vintage tees built around race-night graphics, worn cotton texture, and clean everyday fits.
            </Text>

            <Pressable style={styles.webLinkBanner} onPress={openLiveWebsite}>
              <Ionicons name="globe-outline" size={16} color={COLORS.gold} />
              <Text style={styles.webLinkText}>View collection on stay-resilient.com</Text>
              <Ionicons name="arrow-forward" size={14} color={COLORS.textMuted} />
            </Pressable>

            {/* Search input */}
            <View style={styles.searchWrap}>
              <Ionicons name="search" size={18} color={COLORS.textSoft} style={styles.searchIcon} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search vintage tees..."
                placeholderTextColor={COLORS.textSoft}
                style={styles.searchInput}
                autoCorrect={false}
              />
              {search.length > 0 ? (
                <Pressable onPress={() => setSearch('')} hitSlop={10}>
                  <Ionicons name="close-circle" size={18} color={COLORS.textSoft} />
                </Pressable>
              ) : null}
            </View>

            {/* Sort pills */}
            <View style={styles.sortRow}>
              <Text style={styles.sortLabel}>SORT:</Text>
              {(
                [
                  { key: 'newest', label: 'Newest' },
                  { key: 'price-low', label: '$: Low - High' },
                  { key: 'price-high', label: '$: High - Low' },
                ] as const
              ).map((item) => (
                <Pressable
                  key={item.key}
                  style={[styles.sortPill, sort === item.key ? styles.sortPillActive : null]}
                  onPress={() => {
                    void triggerSelectionFeedback()
                    setSort(item.key)
                  }}
                >
                  <Text style={[styles.sortPillText, sort === item.key ? styles.sortPillTextActive : null]}>
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.gridItem}>
            <ProductCard product={item} />
          </View>
        )}
        ListEmptyComponent={
          productsQuery.isLoading ? (
            <View style={styles.emptyWrap}>
              <ActivityIndicator size="large" color={COLORS.gold} />
              <Text style={styles.emptyText}>Loading vintage collection...</Text>
            </View>
          ) : (
            <View style={styles.emptyWrap}>
              <Ionicons name="shirt-outline" size={44} color={COLORS.textSoft} />
              <Text style={styles.emptyTitle}>No products found</Text>
              <Text style={styles.emptyText}>
                {search ? `No vintage tees matched "${search}".` : 'The vintage collection is updating. Check back soon.'}
              </Text>
            </View>
          )
        }
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  cartIconBtn: {
    padding: 6,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  headerHero: {
    paddingVertical: 14,
    gap: 12,
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.hairline,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tagBadge: {
    backgroundColor: 'rgba(214, 171, 98, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(214, 171, 98, 0.28)',
  },
  tagBadgeText: {
    color: COLORS.gold,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.6,
  },
  countText: {
    color: COLORS.textSoft,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -1.2,
  },
  heroSubtitle: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  webLinkBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.button,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  webLinkText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '600',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.input,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  searchIcon: {
    marginRight: 2,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    padding: 0,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    paddingTop: 4,
  },
  sortLabel: {
    color: COLORS.textSoft,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  sortPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sortPillActive: {
    backgroundColor: COLORS.text,
    borderColor: COLORS.text,
  },
  sortPillText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  sortPillTextActive: {
    color: '#050505',
    fontWeight: '800',
  },
  gridItem: {
    flex: 1,
    paddingHorizontal: 6,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '700',
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 14,
    textAlign: 'center',
    maxWidth: 260,
    lineHeight: 20,
  },
})
