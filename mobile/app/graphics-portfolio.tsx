import { Ionicons } from '@expo/vector-icons'
import { FlashList } from '@shopify/flash-list'
import { useQuery } from '@tanstack/react-query'
import { Image as ExpoImage } from 'expo-image'
import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Image as NativeImage, Pressable, StyleSheet, Text, View } from 'react-native'
import { AppHeader } from '@/components/app-header'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS, RADIUS } from '@/lib/config'
import type { GraphicsPortfolioItem } from '@/lib/types'

function useRemoteAspectRatio(uri: string, fallback = 1.42) {
  const [aspectRatio, setAspectRatio] = useState(fallback)

  useEffect(() => {
    if (!uri) return

    let cancelled = false
    NativeImage.getSize(
      uri,
      (width, height) => {
        if (cancelled || !width || !height) return
        setAspectRatio(width / height)
      },
      () => {
        if (!cancelled) {
          setAspectRatio(fallback)
        }
      },
    )

    return () => {
      cancelled = true
    }
  }, [fallback, uri])

  return aspectRatio
}

function ArtworkFrame({
  item,
  featured = false,
}: {
  item: GraphicsPortfolioItem
  featured?: boolean
}) {
  const aspectRatio = useRemoteAspectRatio(item.imageUrl, featured ? 1.2 : 1.42)
  const clampedAspectRatio = Math.min(Math.max(aspectRatio, 0.82), 2.25)

  return (
    <Pressable
      style={[styles.frameShell, featured ? styles.heroShell : null]}
      onPress={() => router.push({ pathname: '/graphics-portfolio-viewer', params: { id: item.id } })}
    >
      <View style={[styles.frameCanvas, { aspectRatio: clampedAspectRatio }]}>
        <ExpoImage
          source={{ uri: item.imageUrl }}
          style={styles.frameImage}
          contentFit="contain"
          transition={200}
        />
      </View>
      <Text style={styles.zoomHint}>Tap to view full screen</Text>
    </Pressable>
  )
}

function alignmentStyles(alignment: GraphicsPortfolioItem['alignment']) {
  if (alignment === 'center') {
    return {
      wrapper: styles.alignCenter,
      details: styles.detailsCenter,
      textAlign: 'center' as const,
    }
  }

  if (alignment === 'right') {
    return {
      wrapper: styles.alignRight,
      details: styles.detailsRight,
      textAlign: 'right' as const,
    }
  }

  return {
    wrapper: styles.alignLeft,
    details: styles.detailsLeft,
    textAlign: 'left' as const,
  }
}

function widthStyle(width: GraphicsPortfolioItem['width']) {
  switch (width) {
    case 'compact':
      return styles.widthCompact
    case 'standard':
      return styles.widthStandard
    case 'wide':
      return styles.widthWide
    case 'full':
    default:
      return styles.widthFull
  }
}

export default function GraphicsPortfolioScreen() {
  const portfolioQuery = useQuery({ queryKey: ['graphics-portfolio'], queryFn: api.fetchGraphicsPortfolio })
  const content = portfolioQuery.data
  const heroItem = useMemo(() => content?.items?.[0] || null, [content?.items])

  if (!content || !heroItem) {
    return (
      <Screen>
        <Text style={{ color: COLORS.textMuted }}>Loading portfolio...</Text>
      </Screen>
    )
  }

  return (
    <Screen scroll={false}>
      <FlashList
        data={content.items.slice(1)}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={(
          <View style={styles.header}>
            <AppHeader title="Graphics Portfolio" subtitle="Campaign boards, poster work, and visual direction." />

            <View style={styles.heroCard}>
              <ArtworkFrame item={heroItem} featured />
              <Text style={styles.badge}>{content.badge}</Text>
              <Text style={styles.title}>{content.title}</Text>
              <Text style={styles.subtitle}>{content.subtitle}</Text>

              <View style={styles.overviewCard}>
                <Text style={styles.overviewLabel}>Overview</Text>
                <Text style={styles.overviewCopy}>{content.intro}</Text>
                <Pressable style={styles.ctaButton} onPress={() => router.push('/creative-services')}>
                  <Text style={styles.ctaButtonLabel}>{content.ctaLabel || 'Start A Creative Project'}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}
        renderItem={({ item, index }) => {
          const alignment = alignmentStyles(item.alignment)

          return (
            <View style={[styles.spreadSection, alignment.wrapper]}>
              <View style={[styles.spreadCard, widthStyle(item.width)]}>
                <ArtworkFrame item={item} />
                <View style={[styles.spreadDetails, alignment.details]}>
                  <Text style={[styles.cardMeta, { textAlign: alignment.textAlign }]}>
                    {item.client} | {item.year}
                  </Text>
                  <Text style={[styles.cardTitle, { textAlign: alignment.textAlign }]}>
                    {item.title || `Portfolio Spread ${String(index + 2).padStart(2, '0')}`}
                  </Text>
                  <Text style={[styles.cardBody, { textAlign: alignment.textAlign }]}>{item.description}</Text>
                </View>
              </View>
            </View>
          )
        }}
        ListFooterComponent={(
          <View style={styles.footerWrap}>
            <Pressable
              style={styles.returnStoreBtn}
              onPress={() => {
                if (router.canGoBack()) {
                  router.back()
                } else {
                  router.replace('/')
                }
              }}
            >
              <Ionicons name="arrow-back" size={18} color="#050505" />
              <Text style={styles.returnStoreBtnText}>Back to Store Home</Text>
            </Pressable>

            <Pressable style={styles.returnShopBtn} onPress={() => router.push('/shop')}>
              <Ionicons name="bag-outline" size={18} color={COLORS.text} />
              <Text style={styles.returnShopBtnText}>Shop Collection</Text>
            </Pressable>
          </View>
        )}
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  header: {
    gap: 14,
    paddingBottom: 10,
  },
  heroCard: {
    gap: 10,
    paddingBottom: 8,
  },
  heroShell: {
    gap: 12,
  },
  badge: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2.2,
  },
  title: {
    color: COLORS.text,
    fontSize: 32,
    lineHeight: 34,
    fontWeight: '900',
    letterSpacing: -1.2,
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  overviewCard: {
    borderRadius: 26,
    padding: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  overviewLabel: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2.2,
    textTransform: 'uppercase',
  },
  overviewCopy: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 21,
  },
  ctaButton: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    backgroundColor: COLORS.text,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  ctaButtonLabel: {
    color: '#050505',
    fontSize: 13,
    fontWeight: '800',
  },
  spreadSection: {
    marginBottom: 22,
  },
  spreadCard: {
    gap: 12,
  },
  widthCompact: {
    width: '84%',
  },
  widthStandard: {
    width: '92%',
  },
  widthWide: {
    width: '100%',
  },
  widthFull: {
    width: '100%',
  },
  alignLeft: {
    alignItems: 'flex-start',
  },
  alignCenter: {
    alignItems: 'center',
  },
  alignRight: {
    alignItems: 'flex-end',
  },
  frameShell: {
    gap: 10,
  },
  frameCanvas: {
    width: '100%',
    borderRadius: 30,
    backgroundColor: '#121214',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 12,
    overflow: 'hidden',
  },
  frameImage: {
    width: '100%',
    height: '100%',
    borderRadius: 22,
    backgroundColor: '#0c0c0c',
  },
  zoomHint: {
    color: COLORS.textSoft,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  spreadDetails: {
    gap: 6,
  },
  detailsLeft: {
    alignItems: 'flex-start',
  },
  detailsCenter: {
    alignItems: 'center',
  },
  detailsRight: {
    alignItems: 'flex-end',
  },
  cardMeta: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '800',
  },
  cardBody: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 21,
  },
  footerWrap: {
    paddingVertical: 24,
    gap: 12,
    marginBottom: 40,
  },
  returnStoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.text,
    paddingVertical: 14,
    borderRadius: RADIUS.button,
    gap: 8,
  },
  returnStoreBtnText: {
    color: '#050505',
    fontSize: 14,
    fontWeight: '800',
  },
  returnShopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingVertical: 14,
    borderRadius: RADIUS.button,
    gap: 8,
  },
  returnShopBtnText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
})
