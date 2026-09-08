import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import * as WebBrowser from 'expo-web-browser'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  Image as RNImage,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { BrandWordmark } from '@/components/brand'
import { MarqueeBanner } from '@/components/marquee-banner'
import { PageTurnScene } from '@/components/page-turn-scene'
import { ProductCard } from '@/components/product-card'
import { api } from '@/lib/api'
import { COLORS, RADIUS, SITE_BASE, SPACING, TYPE } from '@/lib/config'
import { triggerLightImpact, triggerSelectionFeedback } from '@/lib/feedback'
import { useAutoHidingNavbar } from '@/lib/useAutoHidingNavbar'
import type { HomeGridTile } from '@/lib/types'
import { useAppState } from '@/providers/app-provider'

const VINTAGE_TEES_URL = `${SITE_BASE}/vintage-tees`

// Guaranteed hero slides with local asset priority and remote CDN fallback
const HERO_SLIDES = [
  {
    id: 'hero-slide-1',
    localImage: require('@/assets/images/hero-1.png'),
    remoteUrl: 'https://resilient-api.druidhealer1.workers.dev/media/img-mmciq7np-17epj6pcg9mi.png',
    tag: 'NEW ARRIVAL',
    title: 'RESILIENT',
    subtitle: 'A Sharp-Edged Vision of Modern Apparel',
    description: 'Luxury streetwear, built with clean silhouettes and a sharper edge.',
    cta: 'Shop The Collection',
    action: '/shop',
  },
  {
    id: 'hero-slide-2',
    localImage: require('@/assets/images/hero-2.png'),
    remoteUrl: 'https://resilient-api.druidhealer1.workers.dev/media/img-mmciq816-7wl4xdfs9xm.png',
    tag: 'RACE-NIGHT DROP',
    title: 'VINTAGE TEES',
    subtitle: 'Heavyweight Washes & Motorsport Artboards',
    description: 'Limited 29-piece vintage graphic tee collection, unlocked and available now.',
    cta: 'Explore 29 Tees',
    action: '/vintage',
  },
  {
    id: 'hero-slide-3',
    localImage: require('@/assets/images/hero-3.png'),
    remoteUrl: 'https://resilient-api.druidhealer1.workers.dev/media/img-mmciq8dh-dqf51q78imq.png',
    tag: 'CORE ESSENTIALS',
    title: 'EVERYDAY FIT',
    subtitle: 'Structure, Heavy Fleeces, and Daily Carry',
    description: 'Premium heavyweight cottons and accessories crafted for timeless wear.',
    cta: 'Shop Essentials',
    action: '/shop?category=ESSENTIALS',
  },
]

function resolveHomeTileImage(tile: HomeGridTile) {
  return tile.mediaUrl || tile.backMediaUrl || tile.variants?.[0] || null
}

function buildCategoryHref(category: string, segment: string) {
  if (category === 'VINTAGE_TEES' || category === 'VINTAGE TEES') {
    return '/vintage'
  }
  const params = new URLSearchParams()
  if (category !== 'ALL') {
    params.set('category', category)
  }
  if (segment && segment !== 'all') {
    params.set('segment', segment)
  }
  const query = params.toString()
  return query ? `/shop?${query}` : '/shop'
}

export default function HomeScreen() {
  const { preferredShopSegment, cart } = useAppState()
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)
  const { width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const topNavHeight = 52 + insets.top

  const { isNavbarVisible, onScroll } = useAutoHidingNavbar()
  const topNavAnim = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.spring(topNavAnim, {
      toValue: isNavbarVisible ? 0 : -topNavHeight,
      useNativeDriver: true,
      bounciness: 0,
      speed: 18,
    }).start()
  }, [isNavbarVisible, topNavHeight])

  const productsQuery = useQuery({ queryKey: ['products'], queryFn: api.fetchProducts })
  const homeGridQuery = useQuery({ queryKey: ['home-grid'], queryFn: api.fetchHomeGrid })
  const bannerQuery = useQuery({ queryKey: ['mobile-home-banner'], queryFn: api.fetchHomeBanner })

  const [activeHeroIndex, setActiveHeroIndex] = useState(0)
  const [failedHeroLoads, setFailedHeroLoads] = useState<Record<string, boolean>>({})
  const [logoFailed, setLogoFailed] = useState(false)

  // Auto-advance hero slides every 5.5s
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveHeroIndex((current) => (current + 1) % HERO_SLIDES.length)
    }, 5500)

    return () => clearInterval(timer)
  }, [])

  const allProducts = useMemo(() => productsQuery.data || [], [productsQuery.data])
  const featuredProducts = useMemo(() => allProducts.slice(0, 6), [allProducts])

  const vintageProducts = useMemo(() => {
    return allProducts.filter(
      (p) =>
        p.category === 'VINTAGE_TEES' ||
        p.category.toLowerCase().includes('vintage') ||
        p.name.toLowerCase().includes('tee') ||
        p.name.toLowerCase().includes('shirt'),
    )
  }, [allProducts])

  const categories = useMemo(
    () => ['ALL', ...Array.from(new Set(allProducts.map((p) => p.category))).sort()],
    [allProducts],
  )

  const editorialTiles = useMemo(() => {
    const gridTiles = [...(homeGridQuery.data?.fixed || []), ...(homeGridQuery.data?.pool || [])]
      .map((tile) => ({ id: tile.id, imageUrl: resolveHomeTileImage(tile) }))
      .filter((tile) => Boolean(tile.imageUrl))
      .slice(0, 4)

    if (gridTiles.length > 0) {
      return gridTiles
    }

    return allProducts
      .map((product) => ({ id: `product-${product.id}`, imageUrl: product.frontImage || product.images?.[0] || null }))
      .filter((tile) => Boolean(tile.imageUrl))
      .slice(0, 4)
  }, [homeGridQuery.data, allProducts])

  const editorialTileWidth = Math.floor((width - (18 * 2) - 12) / 2)

  const openVintageWeb = async () => {
    void triggerLightImpact()
    await WebBrowser.openBrowserAsync(VINTAGE_TEES_URL)
  }

  const activeSlide = HERO_SLIDES[activeHeroIndex]

  return (
    <PageTurnScene>
      <View style={styles.rootContainer}>
        {/* UNIFIED TOP NAVBAR WITH 100% SOLID BACKGROUND & AUTO-HIDE */}
        <Animated.View
          style={[
            styles.topNavAnimatedWrap,
            {
              transform: [{ translateY: topNavAnim }],
            },
          ]}
        >
          <SafeAreaView edges={['top']} style={styles.topNavSafe}>
            <View style={styles.topNavbar}>
              <View style={styles.brandContainer}>
                <BrandWordmark width={160} height={22} />
              </View>

              <View style={styles.topNavActions}>
                <Pressable
                  style={({ pressed }) => [styles.navIconBtn, pressed ? styles.btnPressed : null]}
                  onPress={() => {
                    void triggerSelectionFeedback()
                    router.push('/shop')
                  }}
                >
                  <Ionicons name="search-outline" size={20} color={COLORS.text} />
                </Pressable>

                <Pressable
                  style={({ pressed }) => [styles.navIconBtn, pressed ? styles.btnPressed : null]}
                  onPress={() => {
                    void triggerSelectionFeedback()
                    router.push('/cart')
                  }}
                >
                  <Ionicons name="bag-handle-outline" size={20} color={COLORS.text} />
                  {cartCount > 0 ? (
                    <View style={styles.navBadge}>
                      <Text style={styles.navBadgeText}>{cartCount > 9 ? '9+' : cartCount}</Text>
                    </View>
                  ) : null}
                </Pressable>
              </View>
            </View>
          </SafeAreaView>
        </Animated.View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingTop: topNavHeight },
          ]}
        >
          {/* HERO IMAGE SECTION (SLIDESHOW WITH PINNED FOREGROUND) */}
          <View style={[styles.heroContainer, { width, height: 480 }]}>
            {/* Background Image Slide - Native RN Image with explicit width & height */}
            <RNImage
              key={`hero-${activeHeroIndex}-${failedHeroLoads[activeSlide.id] ? 'remote' : 'local'}`}
              source={
                failedHeroLoads[activeSlide.id]
                  ? { uri: activeSlide.remoteUrl }
                  : activeSlide.localImage
              }
              defaultSource={activeSlide.localImage}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width,
                height: 480,
              }}
              resizeMode="cover"
              onError={() => {
                setFailedHeroLoads((prev) => ({ ...prev, [activeSlide.id]: true }))
              }}
            />

            {/* Dark contrast overlay */}
            <View
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width,
                height: 480,
                backgroundColor: 'rgba(0,0,0,0.38)',
              }}
            />

            {/* Foreground Content - Absolute Pinned to Top */}
            <View style={[styles.heroInner, { width, height: 480 }]}>
              <View style={styles.heroHeader}>
                <RNImage
                  source={
                    logoFailed
                      ? { uri: 'https://resilient-api.druidhealer1.workers.dev/media/img-mkex3k6u-78hfj71gzxn.png' }
                      : require('@/assets/images/resilient-emblem.png')
                  }
                  style={styles.heroLogo}
                  resizeMode="contain"
                  onError={() => setLogoFailed(true)}
                />
                <View style={styles.slideTagBadge}>
                  <Text style={styles.slideTagText}>{activeSlide.tag}</Text>
                </View>
                <Text style={styles.heroTitle}>{activeSlide.title}</Text>
                <Text style={styles.heroSubtitle}>{activeSlide.subtitle}</Text>
              </View>

              <View style={styles.heroFooter}>
                <Text style={styles.heroDescription}>{activeSlide.description}</Text>
                <View style={styles.heroActions}>
                  <Pressable
                    style={styles.primaryButton}
                    onPress={() => {
                      void triggerSelectionFeedback()
                      router.push(buildCategoryHref('ALL', preferredShopSegment))
                    }}
                  >
                    <Text style={styles.primaryButtonLabel}>{activeSlide.cta}</Text>
                  </Pressable>
                  <Pressable
                    style={styles.vintageHeroButton}
                    onPress={() => {
                      void triggerSelectionFeedback()
                      router.push('/vintage')
                    }}
                  >
                    <Ionicons name="flame" size={14} color={COLORS.gold} style={{ marginRight: 5 }} />
                    <Text style={styles.vintageHeroButtonLabel}>Vintage Tees</Text>
                  </Pressable>
                </View>

                {/* Interactive Slide Indicator Dots */}
                <View style={styles.heroDots}>
                  {HERO_SLIDES.map((slide, index) => (
                    <Pressable
                      key={slide.id}
                      hitSlop={12}
                      onPress={() => {
                        void triggerSelectionFeedback()
                        setActiveHeroIndex(index)
                      }}
                      style={[
                        styles.heroDot,
                        index === activeHeroIndex ? styles.heroDotActive : null,
                      ]}
                    />
                  ))}
                </View>
              </View>
            </View>
          </View>

          {/* VINTAGE TEES SPOTLIGHT CARD */}
          <View style={styles.sectionShell}>
            <View style={styles.vintageSpotlightCard}>
              <View style={styles.spotlightBadgeRow}>
                <View style={styles.hotBadge}>
                  <Ionicons name="flame" size={12} color={COLORS.gold} style={{ marginRight: 4 }} />
                  <Text style={styles.hotBadgeText}>RACE-NIGHT HERITAGE</Text>
                </View>
                <Text style={styles.spotlightCountText}>
                  {vintageProducts.length > 0 ? `${vintageProducts.length} DESIGNS` : '29 DESIGNS'}
                </Text>
              </View>

              <Text style={styles.spotlightTitle}>VINTAGE TEES</Text>
              <Text style={styles.spotlightDescription}>
                Heavyweight washes, boxy everyday silhouettes, and iconic race-night graphics. Direct from stay-resilient.com.
              </Text>

              {/* Quick Vintage Carousel */}
              {vintageProducts.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.vintageCarouselContent}
                >
                  {vintageProducts.slice(0, 8).map((tee) => (
                    <Pressable
                      key={tee.id}
                      style={styles.vintageThumbCard}
                      onPress={() => {
                        void triggerSelectionFeedback()
                        router.push({ pathname: '/product/[id]', params: { id: tee.id } })
                      }}
                    >
                      <Image
                        source={{ uri: tee.frontImage || tee.images?.[0] || undefined }}
                        style={styles.vintageThumbImg}
                        contentFit="contain"
                      />
                      <Text style={styles.vintageThumbName} numberOfLines={1}>
                        {tee.name}
                      </Text>
                      <Text style={styles.vintageThumbPrice}>${Number(tee.price).toFixed(2)}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              ) : null}

              {/* Action Buttons */}
              <View style={styles.spotlightActions}>
                <Pressable
                  style={styles.spotlightPrimaryBtn}
                  onPress={() => {
                    void triggerLightImpact()
                    router.push('/vintage')
                  }}
                >
                  <Ionicons name="shirt-outline" size={16} color="#050505" />
                  <Text style={styles.spotlightPrimaryBtnText}>Explore Vintage Tees Drop</Text>
                </Pressable>

                <Pressable style={styles.spotlightWebBtn} onPress={openVintageWeb}>
                  <Ionicons name="open-outline" size={15} color={COLORS.textMuted} />
                  <Text style={styles.spotlightWebBtnText}>stay-resilient.com/vintage-tees</Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* BROWSE COLLECTION CATEGORIES */}
          <View style={styles.sectionShell}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Browse Collection</Text>
            </View>
            <View style={styles.categoryRow}>
              {categories.map((category) => {
                const label = category.replace(/_/g, ' ')
                const isVintage = category === 'VINTAGE_TEES'
                return (
                  <Pressable
                    key={category}
                    style={[styles.categoryChip, isVintage ? styles.categoryChipGold : null]}
                    onPress={() => {
                      void triggerSelectionFeedback()
                      if (isVintage) {
                        router.push('/vintage')
                      } else {
                        router.push(buildCategoryHref(category, preferredShopSegment))
                      }
                    }}
                  >
                    {isVintage ? (
                      <Ionicons name="flame" size={13} color={COLORS.gold} style={{ marginRight: 4 }} />
                    ) : null}
                    <Text style={[styles.categoryChipLabel, isVintage ? styles.categoryChipLabelGold : null]}>
                      {label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>

          {/* FEATURED PRODUCTS (2-COLUMN GRID) */}
          <View style={styles.sectionShell}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Featured Products</Text>
              <Pressable
                onPress={() => {
                  void triggerSelectionFeedback()
                  router.push('/shop')
                }}
              >
                <Text style={styles.linkText}>View All ({allProducts.length})</Text>
              </Pressable>
            </View>

            <View style={styles.featuredGrid}>
              {featuredProducts.map((product) => (
                <View key={product.id} style={styles.featuredGridItem}>
                  <ProductCard product={product} />
                </View>
              ))}
            </View>
          </View>

          {/* LATEST LOOKS EDITORIAL */}
          {editorialTiles.length > 0 ? (
            <View style={styles.sectionShell}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Latest Looks</Text>
                <Pressable onPress={() => router.push('/shop')}>
                  <Text style={styles.linkText}>Shop All</Text>
                </Pressable>
              </View>

              <View style={styles.editorialGrid}>
                {editorialTiles.map((tile, index) => (
                  <Pressable
                    key={tile.id}
                    style={[
                      styles.editorialTile,
                      { width: editorialTileWidth },
                      index % 3 === 0 ? styles.editorialTileTall : null,
                    ]}
                    onPress={() => router.push(buildCategoryHref('ALL', preferredShopSegment))}
                  >
                    <Image source={{ uri: tile.imageUrl || undefined }} style={styles.editorialImage} contentFit="contain" />
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {/* STUDIO SERVICES */}
          <View style={styles.sectionShell}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Studio</Text>
              <Pressable onPress={() => router.push('/services')}>
                <Text style={styles.linkText}>Open</Text>
              </Pressable>
            </View>

            <View style={styles.studioPanel}>
              <Text style={styles.studioLead}>Custom web, graphic, and visual direction for modern brands.</Text>
              <View style={styles.studioLinks}>
                <Pressable style={styles.studioLink} onPress={() => router.push('/creative-services')}>
                  <Text style={styles.studioLinkTitle}>Creative Services</Text>
                  <Text style={styles.studioLinkBody}>Submit a brief and reserve a project slot.</Text>
                </Pressable>
                <Pressable style={styles.studioLink} onPress={() => router.push('/graphics-portfolio')}>
                  <Text style={styles.studioLinkTitle}>Graphics Portfolio</Text>
                  <Text style={styles.studioLinkBody}>Campaign boards, covers, and visual direction.</Text>
                </Pressable>
                <Pressable style={styles.studioLink} onPress={() => router.push('/web-portfolio')}>
                  <Text style={styles.studioLinkTitle}>Web Portfolio</Text>
                  <Text style={styles.studioLinkBody}>Programming, websites, and interactive builds.</Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* LIVE STOREFRONT LINK */}
          <View style={styles.sectionShell}>
            <Pressable
              style={styles.liveStoreBanner}
              onPress={async () => {
                void triggerLightImpact()
                await WebBrowser.openBrowserAsync(SITE_BASE)
              }}
            >
              <View style={styles.liveStoreContent}>
                <Ionicons name="globe-outline" size={20} color={COLORS.gold} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.liveStoreTitle}>Official Web Store</Text>
                  <Text style={styles.liveStoreSubtitle}>stay-resilient.com</Text>
                </View>
                <Ionicons name="arrow-forward" size={16} color={COLORS.textMuted} />
              </View>
            </Pressable>
          </View>

          {/* MARQUEE BANNER */}
          <View style={styles.bannerWrap}>
            <MarqueeBanner message={bannerQuery.data || 'RESILIENT • OFFICIAL STREETWEAR • STAY-RESILIENT.COM'} />
          </View>
        </ScrollView>
      </View>
    </PageTurnScene>
  )
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topNavAnimatedWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    backgroundColor: '#09090b',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.12)',
  },
  topNavSafe: {
    backgroundColor: '#09090b',
  },
  topNavbar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 18,
    paddingRight: 64, // Leaves comfortable room for the iOS Expo Go blue gear button
  },
  brandContainer: {
    justifyContent: 'center',
  },
  topNavActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  navIconBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.icon,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  btnPressed: {
    transform: [{ scale: 0.96 }],
    opacity: 0.9,
  },
  navBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: COLORS.gold,
    borderRadius: 9,
    minWidth: 17,
    height: 17,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  navBadgeText: {
    color: '#080809',
    fontSize: 9,
    fontWeight: '900',
  },
  scrollContent: {
    paddingTop: 0,
    paddingBottom: 118,
    gap: 24,
  },

  /* HERO CONTAINER WITH FULL ABSOLUTE PINNING */
  heroContainer: {
    height: 480,
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#09090b',
  },
  heroInner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    height: 480,
    width: '100%',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 24,
    zIndex: 10,
  },
  heroHeader: {
    alignItems: 'center',
    gap: 6,
    width: '100%',
  },
  heroLogo: {
    width: 140,
    height: 48,
    marginBottom: 2,
  },
  slideTagBadge: {
    backgroundColor: 'rgba(214, 171, 98, 0.16)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(214, 171, 98, 0.35)',
  },
  slideTagText: {
    color: COLORS.gold,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 34,
    lineHeight: 36,
    fontWeight: '900',
    letterSpacing: -1.2,
    textAlign: 'center',
  },
  heroSubtitle: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  heroFooter: {
    gap: 12,
  },
  heroDescription: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    lineHeight: 19,
    maxWidth: 320,
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  primaryButton: {
    backgroundColor: COLORS.text,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: RADIUS.button,
  },
  primaryButtonLabel: {
    color: '#050505',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  vintageHeroButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(214, 171, 98, 0.16)',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: RADIUS.button,
    borderWidth: 1,
    borderColor: 'rgba(214, 171, 98, 0.4)',
  },
  vintageHeroButtonLabel: {
    color: COLORS.gold,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  heroDots: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 2,
  },
  heroDot: {
    width: 18,
    height: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  heroDotActive: {
    backgroundColor: COLORS.gold,
    width: 32,
  },

  /* VINTAGE SPOTLIGHT */
  vintageSpotlightCard: {
    backgroundColor: '#0e0e11',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(214, 171, 98, 0.24)',
    padding: 18,
    gap: 12,
  },
  spotlightBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hotBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(214, 171, 98, 0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(214, 171, 98, 0.35)',
  },
  hotBadgeText: {
    color: COLORS.gold,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  spotlightCountText: {
    color: COLORS.textSoft,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  spotlightTitle: {
    color: COLORS.text,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -1,
  },
  spotlightDescription: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  vintageCarouselContent: {
    gap: 12,
    paddingVertical: 6,
  },
  vintageThumbCard: {
    width: 112,
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    padding: 8,
    gap: 4,
  },
  vintageThumbImg: {
    width: 96,
    height: 96,
    backgroundColor: '#0a0a0c',
    borderRadius: 8,
  },
  vintageThumbName: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
    width: '100%',
  },
  vintageThumbPrice: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: '800',
  },
  spotlightActions: {
    flexDirection: 'column',
    gap: 8,
    marginTop: 4,
  },
  spotlightPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.text,
    paddingVertical: 12,
    borderRadius: RADIUS.button,
    gap: 8,
  },
  spotlightPrimaryBtnText: {
    color: '#050505',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  spotlightWebBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 10,
    borderRadius: RADIUS.button,
    gap: 6,
  },
  spotlightWebBtnText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },

  /* SECTIONS */
  sectionShell: {
    paddingHorizontal: 18,
    gap: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  linkText: {
    color: COLORS.gold,
    fontSize: 13,
    fontWeight: '700',
  },
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.chip,
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  categoryChipGold: {
    backgroundColor: 'rgba(214, 171, 98, 0.1)',
    borderColor: 'rgba(214, 171, 98, 0.3)',
  },
  categoryChipLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  categoryChipLabelGold: {
    color: COLORS.gold,
  },

  /* FEATURED 2-COLUMN GRID */
  featuredGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  featuredGridItem: {
    width: '48.5%',
  },

  /* EDITORIAL GRID */
  editorialGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  editorialTile: {
    aspectRatio: 0.82,
    borderRadius: RADIUS.panel,
    backgroundColor: COLORS.surface,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  editorialTileTall: {
    aspectRatio: 0.68,
  },
  editorialImage: {
    width: '100%',
    height: '100%',
  },

  /* STUDIO */
  studioPanel: {
    gap: 12,
    paddingTop: 4,
  },
  studioLead: {
    color: COLORS.textMuted,
    fontSize: TYPE.body,
    lineHeight: 22,
    maxWidth: 320,
  },
  studioLinks: {
    gap: 10,
  },
  studioLink: {
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.hairline,
    gap: 4,
  },
  studioLinkTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  studioLinkBody: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },

  /* LIVE STORE BANNER */
  liveStoreBanner: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  liveStoreContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  liveStoreTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  liveStoreSubtitle: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: '600',
  },
  bannerWrap: {
    paddingHorizontal: 0,
  },
})
