import { BottomSheetModal, BottomSheetView } from '@gorhom/bottom-sheet'
import { FlashList } from '@shopify/flash-list'
import { useQuery } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { router, useLocalSearchParams } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { AppHeader } from '@/components/app-header'
import { PageTurnScene } from '@/components/page-turn-scene'
import { ProductCard } from '@/components/product-card'
import { api } from '@/lib/api'
import { COLORS, RADIUS, SITE_BASE, TYPE } from '@/lib/config'
import { triggerLightImpact, triggerSelectionFeedback } from '@/lib/feedback'
import { useAutoHidingNavbar } from '@/lib/useAutoHidingNavbar'
import type { ShopSegmentKey } from '@/lib/types'
import { useAppState } from '@/providers/app-provider'

type SortMode = 'newest' | 'price-low' | 'price-high' | 'in-stock'

const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'price-low', label: 'Price: Low' },
  { value: 'price-high', label: 'Price: High' },
  { value: 'in-stock', label: 'In Stock' },
]

type SheetMode = 'collections' | 'sort' | null

export default function ShopScreen() {
  const { onScroll } = useAutoHidingNavbar()
  const { previewUnlocked, launched, preferredShopSegment, setPreferredShopSegment } = useAppState()
  const { category: categoryParam, segment: segmentParam } = useLocalSearchParams<{ category?: string; segment?: string }>()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState((categoryParam || 'ALL').toUpperCase())
  const [segment, setSegment] = useState<ShopSegmentKey>(preferredShopSegment)
  const [sort, setSort] = useState<SortMode>('newest')
  const [sheetMode, setSheetMode] = useState<SheetMode>(null)
  const deferredSearch = useDeferredValue(search)
  const bottomSheetRef = useRef<BottomSheetModal>(null)

  const productsQuery = useQuery({ queryKey: ['products'], queryFn: api.fetchProducts })
  const products = useMemo(() => productsQuery.data || [], [productsQuery.data])
  const shopSegmentsQuery = useQuery({
    queryKey: ['shop-segments', products.map((product) => product.id).join('|')],
    queryFn: () => api.fetchShopSegments(products),
  })

  const segmentProducts = useMemo(() => {
    if (segment === 'all') {
      return products
    }

    const selectedSegment = shopSegmentsQuery.data?.[segment]
    if (!selectedSegment) {
      return products
    }

    const byId = products.filter((product) => selectedSegment.productIds.includes(product.id))
    if (byId.length > 0) {
      return byId
    }

    if (selectedSegment.categoryFilters?.length) {
      return products.filter((product) => selectedSegment.categoryFilters?.includes(product.category))
    }

    return products
  }, [products, segment, shopSegmentsQuery.data])

  const categories = useMemo(
    () => ['ALL', ...Array.from(new Set(segmentProducts.map((product) => product.category))).sort()],
    [segmentProducts],
  )

  const filtered = useMemo(() => {
    const base = segmentProducts
      .filter((product) => category === 'ALL' || product.category === category)
      .filter((product) => !deferredSearch || product.name.toLowerCase().includes(deferredSearch.toLowerCase()))

    if (sort === 'price-low') {
      return [...base].sort((left, right) => left.price - right.price)
    }

    if (sort === 'price-high') {
      return [...base].sort((left, right) => right.price - left.price)
    }

    if (sort === 'in-stock') {
      return [...base].sort((left, right) => Number(right.inStock) - Number(left.inStock))
    }

    return [...base].sort((left, right) => {
      const leftDate = left.createdAt ? Date.parse(left.createdAt) : 0
      const rightDate = right.createdAt ? Date.parse(right.createdAt) : 0
      return rightDate - leftDate
    })
  }, [segmentProducts, category, deferredSearch, sort])

  useEffect(() => {
    setCategory((categoryParam || 'ALL').toUpperCase())
  }, [categoryParam])

  useEffect(() => {
    if (segmentParam === 'men' || segmentParam === 'women' || segmentParam === 'all') {
      setSegment(segmentParam)
      return
    }
    setSegment(preferredShopSegment)
  }, [preferredShopSegment, segmentParam])

  useEffect(() => {
    if (category !== 'ALL' && !categories.includes(category)) {
      setCategory('ALL')
    }
  }, [categories, category])

  const openSheet = (mode: SheetMode) => {
    setSheetMode(mode)
    bottomSheetRef.current?.present()
  }

  const closeSheet = () => {
    bottomSheetRef.current?.dismiss()
    setSheetMode(null)
  }

  return (
    <PageTurnScene>
      <SafeAreaView style={styles.safe}>
        <FlashList
          data={filtered}
          keyExtractor={(item) => item.id}
          numColumns={2}
          renderItem={({ item }) => (
            <View style={styles.gridItem}>
              <ProductCard product={item} />
            </View>
          )}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          onScroll={onScroll}
          scrollEventThrottle={16}
          ListHeaderComponent={(
            <View style={styles.headerContent}>
              <AppHeader
                title="Shop"
                subtitle="Live RESILIENT collection — unlocked & ready."
                showBack={false}
                rightAction={
                  <Pressable
                    style={styles.headerBagBtn}
                    onPress={() => {
                      void triggerSelectionFeedback()
                      router.push('/cart')
                    }}
                  >
                    <Ionicons name="bag-outline" size={22} color={COLORS.text} />
                  </Pressable>
                }
              />

              {/* VINTAGE TEES SPOTLIGHT BANNER */}
              <Pressable
                style={styles.vintageShopBanner}
                onPress={() => {
                  void triggerLightImpact()
                  router.push('/vintage-tees')
                }}
              >
                <View style={styles.vintageShopBannerTop}>
                  <View style={styles.vintageShopBadge}>
                    <Ionicons name="flame" size={12} color={COLORS.gold} />
                    <Text style={styles.vintageShopBadgeText}>VINTAGE COLLECTION</Text>
                  </View>
                  <Text style={styles.vintageShopCount}>29 DESIGNS</Text>
                </View>
                <View style={styles.vintageShopBannerBody}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.vintageShopBannerTitle}>Vintage Tees Drop</Text>
                    <Text style={styles.vintageShopBannerSubtitle}>Explore race-night tees with front & back graphics</Text>
                  </View>
                  <View style={styles.vintageShopArrow}>
                    <Ionicons name="arrow-forward" size={16} color="#050505" />
                  </View>
                </View>
              </Pressable>

              {/* SEGMENT BUTTONS (ALL / MEN / WOMEN) */}
              <View style={styles.segmentedRow}>
                {([
                  { key: 'all' as const, label: 'All' },
                  { key: 'men' as const, label: shopSegmentsQuery.data?.men.title || 'Men' },
                  { key: 'women' as const, label: shopSegmentsQuery.data?.women.title || 'Women' },
                ]).map((entry) => (
                  <Pressable
                    key={entry.key}
                    style={[styles.segmentButton, segment === entry.key ? styles.segmentButtonActive : null]}
                    onPress={() => {
                      void triggerSelectionFeedback()
                      setSegment(entry.key)
                      setCategory('ALL')
                      void setPreferredShopSegment(entry.key)
                    }}
                  >
                    <Text style={[styles.segmentLabel, segment === entry.key ? styles.segmentLabelActive : null]}>{entry.label}</Text>
                  </Pressable>
                ))}
              </View>

              {/* SEARCH BAR */}
              <View style={styles.searchRow}>
                <Ionicons name="search-outline" size={18} color={COLORS.textSoft} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search products..."
                  placeholderTextColor={COLORS.textSoft}
                  style={styles.search}
                />
                {search.length > 0 ? (
                  <Pressable onPress={() => setSearch('')} hitSlop={10}>
                    <Ionicons name="close-circle" size={18} color={COLORS.textSoft} />
                  </Pressable>
                ) : null}
              </View>

              {/* FILTERS ROW */}
              <View style={styles.filterRow}>
                <Pressable style={styles.filterButton} onPress={() => openSheet('collections')}>
                  <Text style={styles.filterLabel}>Collection</Text>
                  <Text style={styles.filterValue}>
                    {category === 'ALL' ? 'All' : category.replace(/_/g, ' ')}
                  </Text>
                </Pressable>
                <Pressable style={styles.filterButton} onPress={() => openSheet('sort')}>
                  <Text style={styles.filterLabel}>Sort</Text>
                  <Text style={styles.filterValue}>{SORT_OPTIONS.find((option) => option.value === sort)?.label || 'Newest'}</Text>
                </Pressable>
              </View>
            </View>
          )}
          ListEmptyComponent={
            productsQuery.isLoading ? (
              <Text style={styles.empty}>Loading collection...</Text>
            ) : (
              <Text style={styles.empty}>No products match this filter.</Text>
            )
          }
        />

        <BottomSheetModal
          ref={bottomSheetRef}
          snapPoints={['48%', '72%']}
          enablePanDownToClose
          backgroundStyle={styles.sheetBackground}
          handleIndicatorStyle={styles.sheetIndicator}
          onDismiss={() => setSheetMode(null)}
        >
          <BottomSheetView style={styles.sheetContent}>
            <Text style={styles.sheetTitle}>{sheetMode === 'sort' ? 'Sort Products' : 'Choose Collection'}</Text>
            <View style={styles.sheetList}>
              {(sheetMode === 'sort'
                ? SORT_OPTIONS.map((option) => ({ key: option.value, label: option.label }))
                : categories.map((value) => ({
                    key: value,
                    label: value === 'ALL' ? 'All Products' : value.replace(/_/g, ' '),
                  }))
              ).map((option) => {
                const active = sheetMode === 'sort' ? sort === option.key : category === option.key
                return (
                  <Pressable
                    key={option.key}
                    style={[styles.sheetRow, active ? styles.sheetRowActive : null]}
                    onPress={() => {
                      void triggerSelectionFeedback()
                      if (sheetMode === 'sort') {
                        setSort(option.key as SortMode)
                      } else {
                        setCategory(option.key)
                      }
                      closeSheet()
                    }}
                  >
                    <Text style={[styles.sheetRowLabel, active ? styles.sheetRowLabelActive : null]}>{option.label}</Text>
                    {active ? <Ionicons name="checkmark" size={18} color={COLORS.gold} /> : null}
                  </Pressable>
                )
              })}
            </View>
          </BottomSheetView>
        </BottomSheetModal>
      </SafeAreaView>
    </PageTurnScene>
  )
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  headerBagBtn: {
    padding: 6,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 120,
  },
  headerContent: {
    gap: 14,
    paddingBottom: 16,
  },
  /* VINTAGE BANNER IN SHOP */
  vintageShopBanner: {
    backgroundColor: '#111116',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(214, 171, 98, 0.3)',
    padding: 14,
    gap: 8,
  },
  vintageShopBannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  vintageShopBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(214, 171, 98, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  vintageShopBadgeText: {
    color: COLORS.gold,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  vintageShopCount: {
    color: COLORS.textSoft,
    fontSize: 10,
    fontWeight: '700',
  },
  vintageShopBannerBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  vintageShopBannerTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  vintageShopBannerSubtitle: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  vintageShopArrow: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* SEGMENT CONTROLS */
  segmentedRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentButton: {
    flex: 1,
    borderRadius: RADIUS.button,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: COLORS.surfaceRaised,
  },
  segmentButtonActive: {
    backgroundColor: COLORS.text,
  },
  segmentLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  segmentLabelActive: {
    color: '#050505',
  },

  /* SEARCH & FILTER */
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  search: {
    flex: 1,
    color: COLORS.text,
    paddingVertical: 12,
    fontSize: TYPE.body,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 10,
  },
  filterButton: {
    flex: 1,
    borderRadius: RADIUS.card,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 2,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterLabel: {
    color: COLORS.textSoft,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  filterValue: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  gridItem: {
    flex: 1,
    paddingHorizontal: 5,
  },
  empty: {
    color: COLORS.textMuted,
    fontSize: 15,
    paddingTop: 18,
    textAlign: 'center',
  },
  sheetBackground: {
    backgroundColor: COLORS.surfaceRaised,
  },
  sheetIndicator: {
    backgroundColor: COLORS.textSoft,
  },
  sheetContent: {
    paddingHorizontal: 20,
    paddingBottom: 28,
    gap: 16,
  },
  sheetTitle: {
    color: COLORS.text,
    fontSize: TYPE.section,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  sheetList: {
    gap: 8,
  },
  sheetRow: {
    borderRadius: RADIUS.card,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetRowActive: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.gold,
  },
  sheetRowLabel: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  sheetRowLabelActive: {
    color: COLORS.gold,
  },
})
