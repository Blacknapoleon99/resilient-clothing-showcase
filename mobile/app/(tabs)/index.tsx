import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { LaunchGate } from '@/components/launch-gate'
import { MarqueeBanner } from '@/components/marquee-banner'
import { PageTurnScene } from '@/components/page-turn-scene'
import { ProductCard } from '@/components/product-card'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS, RADIUS, SPACING, TYPE } from '@/lib/config'
import type { HeroContent, HomeGridTile } from '@/lib/types'
import { useAppState } from '@/providers/app-provider'

function normalizeHeroText(value?: string | null) {
  const trimmed = value?.trim() || ''
  return trimmed === '.' ? '' : trimmed
}

function resolveHomeTileImage(tile: HomeGridTile) {
  return tile.mediaUrl || tile.backMediaUrl || tile.variants?.[0] || null
}

function buildCategoryHref(category: string, segment: string) {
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

function getHeroDescription(hero?: HeroContent | null) {
  return normalizeHeroText(hero?.description) || 'Luxury streetwear, built with clean silhouettes and a sharper edge.'
}

export default function HomeScreen() {
  const { previewUnlocked, launched, preferredShopSegment } = useAppState()
  const { width } = useWindowDimensions()
  const heroQuery = useQuery({ queryKey: ['hero'], queryFn: api.fetchHero, enabled: previewUnlocked || launched })
  const productsQuery = useQuery({ queryKey: ['products'], queryFn: api.fetchProducts, enabled: previewUnlocked || launched })
  const homeGridQuery = useQuery({ queryKey: ['home-grid'], queryFn: api.fetchHomeGrid, enabled: previewUnlocked || launched })
  const bannerQuery = useQuery({ queryKey: ['mobile-home-banner'], queryFn: api.fetchHomeBanner, enabled: previewUnlocked || launched })
  const [activeHeroIndex, setActiveHeroIndex] = useState(0)

  const hero = heroQuery.data
  const heroMedia = hero?.backgroundMedia || []
  const heroDescription = getHeroDescription(hero)
  const featuredProducts = useMemo(() => (productsQuery.data || []).slice(0, 4), [productsQuery.data])
  const categories = useMemo(
    () => ['ALL', ...Array.from(new Set((productsQuery.data || []).map((product) => product.category))).sort()].slice(0, 4),
    [productsQuery.data],
  )
  const editorialTiles = useMemo(() => {
    const gridTiles = [...(homeGridQuery.data?.fixed || []), ...(homeGridQuery.data?.pool || [])]
      .map((tile) => ({ id: tile.id, imageUrl: resolveHomeTileImage(tile) }))
      .filter((tile) => Boolean(tile.imageUrl))
      .slice(0, 4)

    if (gridTiles.length > 0) {
      return gridTiles
    }

    return (productsQuery.data || [])
      .map((product) => ({ id: `product-${product.id}`, imageUrl: product.frontImage || product.images?.[0] || null }))
      .filter((tile) => Boolean(tile.imageUrl))
      .slice(0, 4)
  }, [homeGridQuery.data, productsQuery.data])

  const editorialTileWidth = Math.floor((width - (18 * 2) - 12) / 2)

  useEffect(() => {
    setActiveHeroIndex(0)
  }, [heroMedia.length])

  useEffect(() => {
    if (heroMedia.length < 2) return

    const intervalMs = Math.max(3, hero?.transitionInterval || 5) * 1000
    const timer = setInterval(() => {
      setActiveHeroIndex((current) => (current + 1) % heroMedia.length)
    }, intervalMs)

    return () => clearInterval(timer)
  }, [hero?.transitionInterval, heroMedia.length])

  if (!previewUnlocked && !launched) {
    return (
      <PageTurnScene>
        <Screen>
          <LaunchGate />
        </Screen>
      </PageTurnScene>
    )
  }

  const activeHeroMedia = heroMedia[activeHeroIndex]?.url
  const heroLogoUrl = hero?.customLogo?.url || null
  const heroTitle = normalizeHeroText(hero?.title)
  const heroSubtitle = normalizeHeroText(hero?.subtitle)
  const heroOverlayOpacity = typeof hero?.overlayOpacity === 'number' ? Math.max(0.24, Math.min(0.62, hero.overlayOpacity)) : 0.36

  return (
    <PageTurnScene>
      <Screen contentContainerStyle={styles.screenContent}>
        <View style={styles.hero}>
          {activeHeroMedia ? <Image source={{ uri: activeHeroMedia }} style={StyleSheet.absoluteFillObject} contentFit="cover" /> : null}
          <View style={[styles.heroOverlay, { backgroundColor: `rgba(0,0,0,${heroOverlayOpacity})` }]} />

          <View style={styles.heroInner}>
            <View style={styles.heroHeader}>
              {heroLogoUrl ? <Image source={{ uri: heroLogoUrl }} style={styles.heroLogo} contentFit="contain" /> : null}
              {!heroLogoUrl && heroTitle ? <Text style={styles.heroTitle}>{heroTitle}</Text> : null}
              {heroSubtitle ? <Text style={styles.heroSubtitle}>{heroSubtitle}</Text> : null}
            </View>

            <View style={styles.heroFooter}>
              <Text style={styles.heroDescription}>{heroDescription}</Text>
              <View style={styles.heroActions}>
                <Pressable
                  style={styles.primaryButton}
                  onPress={() => router.push(buildCategoryHref('ALL', preferredShopSegment))}
                >
                  <Text style={styles.primaryButtonLabel}>{hero?.ctaText || 'Shop The Collection'}</Text>
                </Pressable>
                <Pressable style={styles.secondaryTextButton} onPress={() => router.push('/track-order')}>
                  <Text style={styles.secondaryTextButtonLabel}>Track Order</Text>
                </Pressable>
              </View>

              {heroMedia.length > 1 ? (
                <View style={styles.heroDots}>
                  {heroMedia.map((media, index) => (
                    <View key={media.id} style={[styles.heroDot, index === activeHeroIndex ? styles.heroDotActive : null]} />
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        </View>

        <View style={styles.sectionShell}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Browse Collection</Text>
          </View>
          <View style={styles.categoryRow}>
            {categories.map((category) => (
              <Pressable
                key={category}
                style={styles.categoryChip}
                onPress={() => router.push(buildCategoryHref(category, preferredShopSegment))}
              >
                <Text style={styles.categoryChipLabel}>{category}</Text>
              </Pressable>
            ))}
          </View>
        </View>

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

        <View style={styles.sectionShell}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Studio</Text>
            <Pressable onPress={() => router.push('/services')}>
              <Text style={styles.linkText}>Open</Text>
            </Pressable>
          </View>

          <View style={styles.studioPanel}>
            <Text style={styles.studioLead}>Custom web, graphic, and visual work lives here.</Text>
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

        <View style={styles.sectionShell}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Featured Products</Text>
            <Pressable onPress={() => router.push('/shop')}>
              <Text style={styles.linkText}>View All</Text>
            </Pressable>
          </View>
          {featuredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </View>

        <View style={styles.bannerWrap}>
          <MarqueeBanner message={bannerQuery.data || ''} />
        </View>
      </Screen>
    </PageTurnScene>
  )
}

const styles = StyleSheet.create({
  screenContent: {
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 118,
    gap: 24,
  },
  hero: {
    minHeight: 510,
    backgroundColor: COLORS.surface,
    justifyContent: 'flex-end',
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  heroInner: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 42,
    paddingBottom: 24,
  },
  heroHeader: {
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  heroLogo: {
    width: 212,
    height: 92,
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 38,
    lineHeight: 40,
    fontWeight: '900',
    letterSpacing: -1.4,
    textAlign: 'center',
  },
  heroSubtitle: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  heroFooter: {
    gap: 14,
  },
  heroDescription: {
    color: 'rgba(255,255,255,0.86)',
    fontSize: TYPE.body,
    lineHeight: 22,
    maxWidth: 290,
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flexWrap: 'wrap',
  },
  primaryButton: {
    backgroundColor: COLORS.text,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: RADIUS.button,
  },
  primaryButtonLabel: {
    color: '#050505',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  secondaryTextButton: {
    paddingVertical: 8,
  },
  secondaryTextButtonLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  heroDots: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 2,
  },
  heroDot: {
    width: 18,
    height: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  heroDotActive: {
    backgroundColor: COLORS.text,
    width: 28,
  },
  sectionShell: {
    paddingHorizontal: 18,
    gap: 12,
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
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.chip,
    backgroundColor: COLORS.surfaceRaised,
  },
  categoryChipLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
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
  bannerWrap: {
    paddingHorizontal: 0,
  },
})
