import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { AppHeader } from '@/components/app-header'
import { BrandMark } from '@/components/brand'
import { Screen } from '@/components/screen'
import { COLORS, RADIUS } from '@/lib/config'
import { triggerLightImpact } from '@/lib/feedback'
import { webPortfolioContent } from '@/lib/webPortfolio'

const featuredProject = webPortfolioContent.projects[0]
const secondaryProjects = webPortfolioContent.projects.slice(1)

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  )
}

function StackChip({ value }: { value: string }) {
  return (
    <View style={styles.stackChip}>
      <Text style={styles.stackChipLabel}>{value}</Text>
    </View>
  )
}

function DetailCard({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailCard}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  )
}

function TrustNoteCard({ value }: { value: string }) {
  return (
    <View style={styles.trustCard}>
      <Text style={styles.trustCopy}>{value}</Text>
    </View>
  )
}

export default function WebPortfolioScreen() {
  const openUrl = async (url: string) => {
    await WebBrowser.openBrowserAsync(url)
  }

  return (
    <Screen scroll={false}>
      <AppHeader
        title="Web Portfolio"
        subtitle="The live Sketch programming and website portfolio."
        showBack={true}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.heroCard}>
          <View style={styles.heroVisualShell}>
            <Image source={{ uri: featuredProject.posterUrl }} style={styles.heroVisualImage} contentFit="cover" />
            <View style={styles.heroVisualOverlay} />
            <View style={styles.heroVisualTopRow}>
              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeLabel}>Signature Build</Text>
              </View>
              <BrandMark width={72} height={24} style={styles.heroMark} />
            </View>
            <View style={styles.heroVisualCopy}>
              <Text style={styles.heroVisualTitle}>{featuredProject.name}</Text>
              <Text style={styles.heroVisualTagline}>{featuredProject.tagline}</Text>
            </View>
          </View>

          <Text style={styles.eyebrow}>Programming / Websites</Text>
          <Text style={styles.heroTitle}>{webPortfolioContent.profile.displayName}</Text>
          <Text style={styles.heroSubtitle}>{webPortfolioContent.profile.roleLine}</Text>
          <Text style={styles.heroBody}>{webPortfolioContent.profile.intro}</Text>

          <View style={styles.focusWrap}>
            {webPortfolioContent.profile.focusAreas.map((area) => (
              <StackChip key={area} value={area} />
            ))}
          </View>

          <View style={styles.metricGrid}>
            {webPortfolioContent.profile.profileMetrics.map((metric) => (
              <MetricCard key={metric.label} label={metric.label} value={metric.value} />
            ))}
          </View>

          <View style={styles.availabilityCard}>
            <Text style={styles.detailLabel}>Availability</Text>
            <Text style={styles.availabilityText}>{webPortfolioContent.profile.availability}</Text>
            <Text style={styles.availabilityMeta}>
              {webPortfolioContent.profile.cityLine} · {webPortfolioContent.profile.primaryEmail}
            </Text>
          </View>

          <View style={styles.buttonRow}>
            <Pressable
              style={({ pressed }) => [styles.primaryButton, pressed ? styles.buttonPressed : null]}
              onPressIn={() => {
                void triggerLightImpact()
              }}
              onPress={() => void openUrl(webPortfolioContent.catalogUrl)}
            >
              <Text style={styles.primaryButtonLabel}>Open Full Catalog</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.secondaryButton, pressed ? styles.buttonPressed : null]}
              onPressIn={() => {
                void triggerLightImpact()
              }}
              onPress={() => void openUrl(`mailto:${webPortfolioContent.profile.primaryEmail}`)}
            >
              <Text style={styles.secondaryButtonLabel}>Contact Kevin</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.trustSection}>
          <Text style={styles.sectionTitle}>Why this feels different</Text>
          <Text style={styles.sectionBody}>
            The portfolio is built to show both the taste and the implementation, so clients can understand the visual direction and the underlying build quality quickly.
          </Text>
          <View style={styles.trustGrid}>
            {webPortfolioContent.profile.trustNotes.map((note) => (
              <TrustNoteCard key={note} value={note} />
            ))}
          </View>
        </View>

        <View style={styles.featuredCard}>
          <View style={[styles.projectAccent, { backgroundColor: featuredProject.accent }]} />
          <View style={styles.featuredImageShell}>
            <Image source={{ uri: featuredProject.posterUrl }} style={styles.featuredImage} contentFit="cover" />
          </View>
          <Text style={styles.eyebrow}>{featuredProject.category}</Text>
          <Text style={styles.projectTitle}>{featuredProject.name}</Text>
          <Text style={styles.projectTagline}>{featuredProject.tagline}</Text>
          <Text style={styles.projectBody}>{featuredProject.description}</Text>
          <View style={styles.detailGrid}>
            <DetailCard label="Role" value={featuredProject.role} />
            <DetailCard label="Scope" value={featuredProject.scope} />
            <DetailCard label="Outcome" value={featuredProject.outcome} />
          </View>
          <View style={styles.stackWrap}>
            {featuredProject.stack.map((item) => (
              <StackChip key={item} value={item} />
            ))}
          </View>
          <View style={styles.buttonRow}>
            <Pressable
              style={({ pressed }) => [styles.primaryButton, pressed ? styles.buttonPressed : null]}
              onPressIn={() => {
                void triggerLightImpact()
              }}
              onPress={() => void openUrl(featuredProject.previewUrl)}
            >
              <Text style={styles.primaryButtonLabel}>{featuredProject.launchLabel || 'Open Project'}</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.projectsSection}>
          <Text style={styles.sectionTitle}>Selected Work</Text>
          <Text style={styles.sectionBody}>
            Browse featured builds from the live portfolio, then open the full project sites or the complete catalog when you want the full experience.
          </Text>

          {secondaryProjects.map((project) => (
            <View key={project.slug} style={styles.projectCard}>
              <View style={[styles.projectAccent, { backgroundColor: project.accent }]} />
              <View style={styles.projectPosterShell}>
                <Image source={{ uri: project.posterUrl }} style={styles.projectPoster} contentFit="cover" />
              </View>
              <View style={styles.projectHeadRow}>
                <Text style={styles.projectMeta}>{project.category}</Text>
                <Text style={styles.projectYear}>{project.year}</Text>
              </View>
              <Text style={styles.projectTitle}>{project.name}</Text>
              <Text style={styles.projectTagline}>{project.tagline}</Text>
              <Text style={styles.projectBody}>{project.outcome}</Text>
              <View style={styles.stackWrap}>
                {project.stack.map((item) => (
                  <StackChip key={`${project.slug}-${item}`} value={item} />
                ))}
              </View>

              {project.gallery?.length ? (
                <View style={styles.galleryRow}>
                  {project.gallery.slice(0, 3).map((image, index) => (
                    <View key={`${project.slug}-${index}`} style={styles.galleryTile}>
                      <Image
                        source={{ uri: image }}
                        style={styles.galleryImage}
                        contentFit={project.galleryObjectFit === 'contain' ? 'contain' : 'cover'}
                      />
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={styles.buttonRow}>
                <Pressable
                  style={({ pressed }) => [styles.primaryButton, pressed ? styles.buttonPressed : null]}
                  onPressIn={() => {
                    void triggerLightImpact()
                  }}
                  onPress={() => void openUrl(project.liveUrl || project.previewUrl)}
                >
                  <Text style={styles.primaryButtonLabel}>{project.launchLabel || 'Open Project'}</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [styles.secondaryButton, pressed ? styles.buttonPressed : null]}
                  onPressIn={() => {
                    void triggerLightImpact()
                  }}
                  onPress={() => void openUrl(`${webPortfolioContent.catalogUrl.replace('project=sketch', `project=${project.slug}`)}`)}
                >
                  <Text style={styles.secondaryButtonLabel}>Open In Catalog</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.footerCard}>
          <Text style={styles.sectionTitle}>Need a RESILIENT project build?</Text>
          <Text style={styles.sectionBody}>
            Open Creative Services to brief a web build, storefront, landing page, or interactive concept from inside the app.
          </Text>
          <Pressable
            style={({ pressed }) => [styles.primaryButton, pressed ? styles.buttonPressed : null]}
            onPressIn={() => {
              void triggerLightImpact()
            }}
            onPress={() => router.push('/creative-services')}
          >
            <Text style={styles.primaryButtonLabel}>Open Creative Services</Text>
          </Pressable>
        </View>

        {/* BOTTOM RETURN NAVIGATION */}
        <View style={styles.returnCard}>
          <Pressable
            style={({ pressed }) => [styles.returnStoreBtn, pressed ? styles.buttonPressed : null]}
            onPress={() => {
              void triggerLightImpact()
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

          <Pressable
            style={({ pressed }) => [styles.returnShopBtn, pressed ? styles.buttonPressed : null]}
            onPress={() => {
              void triggerLightImpact()
              router.push('/shop')
            }}
          >
            <Ionicons name="bag-outline" size={18} color={COLORS.text} />
            <Text style={styles.returnShopBtnText}>Shop Collection</Text>
          </Pressable>
        </View>
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    paddingBottom: 32,
    gap: 18,
  },
  heroCard: {
    borderRadius: 30,
    padding: 22,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  heroVisualShell: {
    width: '100%',
    aspectRatio: 1.12,
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: '#080808',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    marginBottom: 4,
  },
  heroVisualImage: {
    width: '100%',
    height: '100%',
  },
  heroVisualOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.32)',
  },
  heroVisualTopRow: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  heroBadge: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: 'rgba(9,9,9,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  heroBadgeLabel: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  heroMark: {
    opacity: 0.96,
  },
  heroVisualCopy: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 18,
    gap: 6,
  },
  heroVisualTitle: {
    color: '#ffffff',
    fontSize: 34,
    lineHeight: 36,
    fontWeight: '900',
    letterSpacing: -1.2,
  },
  heroVisualTagline: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
  },
  eyebrow: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2.4,
    textTransform: 'uppercase',
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -1.1,
  },
  heroSubtitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  heroBody: {
    color: COLORS.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  focusWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metricCard: {
    width: '48.4%',
    borderRadius: 20,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 14,
    gap: 4,
  },
  metricLabel: {
    color: COLORS.textSoft,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  metricValue: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  availabilityCard: {
    borderRadius: 22,
    padding: 16,
    backgroundColor: '#0b0b0c',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    gap: 6,
  },
  availabilityText: {
    color: COLORS.text,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
  },
  availabilityMeta: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  trustSection: {
    gap: 12,
  },
  trustGrid: {
    gap: 10,
  },
  trustCard: {
    borderRadius: 22,
    padding: 16,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  trustCopy: {
    color: COLORS.text,
    fontSize: 14,
    lineHeight: 21,
  },
  featuredCard: {
    position: 'relative',
    borderRadius: 30,
    padding: 22,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
    overflow: 'hidden',
  },
  projectAccent: {
    position: 'absolute',
    top: 0,
    left: 22,
    right: 22,
    height: 3,
    borderBottomLeftRadius: 999,
    borderBottomRightRadius: 999,
  },
  featuredImageShell: {
    width: '100%',
    aspectRatio: 1.18,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#101010',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  featuredImage: {
    width: '100%',
    height: '100%',
  },
  projectTitle: {
    color: COLORS.text,
    fontSize: 30,
    lineHeight: 32,
    fontWeight: '900',
    letterSpacing: -1,
  },
  projectTagline: {
    color: COLORS.text,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '700',
  },
  projectBody: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 21,
  },
  detailGrid: {
    gap: 10,
  },
  detailCard: {
    borderRadius: 18,
    padding: 14,
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    gap: 6,
  },
  detailLabel: {
    color: COLORS.gold,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.8,
    textTransform: 'uppercase',
  },
  detailValue: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 19,
  },
  stackWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  stackChip: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: '#0d0d0d',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  stackChipLabel: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  projectsSection: {
    gap: 14,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.7,
  },
  sectionBody: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 21,
  },
  projectCard: {
    position: 'relative',
    borderRadius: 28,
    padding: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
    overflow: 'hidden',
  },
  projectPosterShell: {
    width: '100%',
    aspectRatio: 1.24,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#0f0f10',
  },
  projectPoster: {
    width: '100%',
    height: '100%',
  },
  projectHeadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  projectMeta: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2.2,
    textTransform: 'uppercase',
    flex: 1,
  },
  projectYear: {
    color: COLORS.textSoft,
    fontSize: 12,
    fontWeight: '700',
  },
  galleryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  galleryTile: {
    flex: 1,
    aspectRatio: 0.96,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#0f0f10',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  galleryImage: {
    width: '100%',
    height: '100%',
  },
  buttonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  primaryButton: {
    borderRadius: 999,
    backgroundColor: COLORS.text,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  primaryButtonLabel: {
    color: '#050505',
    fontSize: 13,
    fontWeight: '800',
  },
  secondaryButton: {
    borderRadius: 999,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  secondaryButtonLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  footerCard: {
    borderRadius: 30,
    padding: 22,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
    marginBottom: 12,
  },
  buttonPressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.94,
  },
  returnCard: {
    borderRadius: 24,
    padding: 18,
    backgroundColor: '#0c0c0e',
    borderWidth: 1,
    borderColor: 'rgba(214, 171, 98, 0.25)',
    gap: 10,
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
