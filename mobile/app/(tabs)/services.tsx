import { useQuery } from '@tanstack/react-query'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { AppHeader } from '@/components/app-header'
import { PageTurnScene } from '@/components/page-turn-scene'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS, RADIUS, TYPE } from '@/lib/config'
import { webPortfolioContent } from '@/lib/webPortfolio'

function StudioRow({
  title,
  body,
  onPress,
}: {
  title: string
  body: string
  onPress: () => void
}) {
  return (
    <Pressable style={styles.row} onPress={onPress}>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowBody}>{body}</Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  )
}

export default function ServicesScreen() {
  const portfolioQuery = useQuery({
    queryKey: ['graphics-portfolio'],
    queryFn: api.fetchGraphicsPortfolio,
  })

  const portfolio = portfolioQuery.data
  const featuredWebProject = webPortfolioContent.projects[0]

  return (
    <PageTurnScene>
      <Screen>
        <AppHeader title="Studio" subtitle="Custom projects, visual work, and featured digital builds." showBack={false} />

        <View style={styles.hero}>
          <View style={styles.heroImageShell}>
            <Image source={{ uri: featuredWebProject.posterUrl }} style={styles.heroImage} contentFit="cover" />
          </View>
          <Text style={styles.eyebrow}>Custom Work</Text>
          <Text style={styles.heroTitle}>Creative direction, campaign visuals, and digital builds from RESILIENT.</Text>
          <Text style={styles.heroBody}>
            Book custom work, review graphics, or browse the live Sketch web portfolio without crowding the main shopping flow.
          </Text>
        </View>

        <View style={styles.groupedBlock}>
          <StudioRow
            title="Creative Services"
            body="Share your brief, attach references, and reserve your project."
            onPress={() => router.push('/creative-services')}
          />
          <StudioRow
            title="Graphics Portfolio"
            body={`${portfolio?.items?.length || 0} campaign and visual-direction spreads.`}
            onPress={() => router.push('/graphics-portfolio')}
          />
          <StudioRow
            title="Web Portfolio"
            body={`${webPortfolioContent.projects.length} programming, website, and interaction builds.`}
            onPress={() => router.push('/web-portfolio')}
          />
        </View>
      </Screen>
    </PageTurnScene>
  )
}

const styles = StyleSheet.create({
  hero: {
    gap: 12,
  },
  heroImageShell: {
    width: '100%',
    aspectRatio: 1.06,
    borderRadius: RADIUS.panel,
    overflow: 'hidden',
    backgroundColor: COLORS.surface,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  eyebrow: {
    color: COLORS.gold,
    fontSize: TYPE.caption,
    letterSpacing: 1.8,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 28,
    lineHeight: 31,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  heroBody: {
    color: COLORS.textMuted,
    fontSize: TYPE.body,
    lineHeight: 22,
  },
  groupedBlock: {
    borderRadius: RADIUS.panel,
    overflow: 'hidden',
    backgroundColor: COLORS.surface,
  },
  row: {
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.hairline,
  },
  rowCopy: {
    flex: 1,
    gap: 4,
  },
  rowTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  rowBody: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  chevron: {
    color: COLORS.textSoft,
    fontSize: 22,
    lineHeight: 22,
  },
})
