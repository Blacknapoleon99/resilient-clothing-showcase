import { Ionicons } from '@expo/vector-icons'
import { useQuery } from '@tanstack/react-query'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native'
import { BrandMark, BrandWordmark } from '@/components/brand'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS } from '@/lib/config'
import { triggerHeavyImpact, triggerLightImpact, triggerMediumImpact, triggerSuccessFeedback } from '@/lib/feedback'
import type { ShopSegmentKey } from '@/lib/types'
import { useAppState } from '@/providers/app-provider'

type StepKey = 'privacy' | 'notifications' | 'tracking' | 'segment'

const STEPS: StepKey[] = ['privacy', 'notifications', 'tracking', 'segment']

function StepProgress({ index }: { index: number }) {
  return (
    <View style={styles.progressRow}>
      {STEPS.map((step, stepIndex) => (
        <View key={step} style={[styles.progressDot, stepIndex <= index ? styles.progressDotActive : null]} />
      ))}
    </View>
  )
}

function ActionButton({
  label,
  onPress,
  variant = 'primary',
}: {
  label: string
  onPress: () => void
  variant?: 'primary' | 'secondary'
}) {
  return (
    <Pressable
      onPressIn={() => {
        void triggerMediumImpact()
      }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionButton,
        variant === 'primary' ? styles.primaryButton : styles.secondaryButton,
        pressed ? styles.buttonPressed : null,
      ]}
    >
      <Text style={variant === 'primary' ? styles.primaryButtonLabel : styles.secondaryButtonLabel}>{label}</Text>
    </Pressable>
  )
}

function StatusNote({ text, tone = 'muted' }: { text: string; tone?: 'muted' | 'success' | 'warning' }) {
  return (
    <Text style={[
      styles.statusNote,
      tone === 'success' ? styles.statusNoteSuccess : null,
      tone === 'warning' ? styles.statusNoteWarning : null,
    ]}
    >
      {text}
    </Text>
  )
}

function PermissionStateLabel({
  label,
  status,
}: {
  label: string
  status: string
}) {
  return (
    <View style={styles.permissionRow}>
      <Text style={styles.permissionLabel}>{label}</Text>
      <View style={[styles.permissionBadge, status === 'granted' ? styles.permissionBadgeSuccess : null]}>
        <Text style={[styles.permissionBadgeLabel, status === 'granted' ? styles.permissionBadgeLabelSuccess : null]}>
          {status}
        </Text>
      </View>
    </View>
  )
}

export default function OnboardingScreen() {
  const {
    privacyConsent,
    notificationPreference,
    trackingPreference,
    savePrivacyConsent,
    requestNotificationPreference,
    refreshNotificationPreference,
    requestTrackingPreference,
    refreshTrackingPreference,
    completeOnboarding,
    previewUnlocked,
    launched,
    preferredShopSegment,
    setPreferredShopSegment,
  } = useAppState()
  const [stepIndex, setStepIndex] = useState(0)
  const [analyticsEnabled, setAnalyticsEnabled] = useState(Boolean(privacyConsent?.analytics))
  const [marketingEnabled, setMarketingEnabled] = useState(Boolean(privacyConsent?.marketing))
  const productsQuery = useQuery({ queryKey: ['products'], queryFn: api.fetchProducts })
  const products = useMemo(() => productsQuery.data || [], [productsQuery.data])
  const shopSegmentsQuery = useQuery({
    queryKey: ['shop-segments', products.map((product) => product.id).join('|')],
    queryFn: () => api.fetchShopSegments(products),
  })

  useEffect(() => {
    if (!privacyConsent) return
    setAnalyticsEnabled(privacyConsent.analytics)
    setMarketingEnabled(privacyConsent.marketing)
  }, [privacyConsent])

  const nextStep = () => {
    setStepIndex((current) => Math.min(current + 1, STEPS.length - 1))
  }

  const finish = async (segment: ShopSegmentKey) => {
    await setPreferredShopSegment(segment)
    await completeOnboarding()
    void triggerSuccessFeedback()

    if (previewUnlocked || launched) {
      router.replace({ pathname: '/shop', params: segment === 'all' ? {} : { segment } })
      return
    }

    router.replace('/')
  }

  const currentStep = STEPS[stepIndex]

  return (
    <Screen scroll={false} contentContainerStyle={styles.screenContent}>
      <View style={styles.header}>
        <BrandWordmark width={260} height={34} />
        <StepProgress index={stepIndex} />
      </View>

      {currentStep === 'privacy' ? (
        <View style={styles.stage}>
          <View style={styles.visualWrap}>
            <BrandMark width={140} height={140} />
          </View>

          <View style={styles.copyBlock}>
            <Text style={styles.title}>Privacy Notice</Text>
            <Text style={styles.body}>
              By continuing, you agree to essential app storage that keeps checkout, account state, and onboarding preferences working on your device.
            </Text>
            <Text style={styles.body}>
              Optional analytics and marketing preferences help us understand usage and tailor launch communication, but you can keep those off and still use the store.
            </Text>
          </View>

          <View style={styles.preferenceCard}>
            <View style={styles.toggleRow}>
              <View style={styles.toggleCopy}>
                <Text style={styles.toggleTitle}>Essential Storage</Text>
                <Text style={styles.toggleBody}>Required for account sessions, cart persistence, and checkout return handling.</Text>
              </View>
              <View style={styles.requiredBadge}>
                <Text style={styles.requiredBadgeLabel}>Required</Text>
              </View>
            </View>

            <View style={styles.toggleRow}>
              <View style={styles.toggleCopy}>
                <Text style={styles.toggleTitle}>Analytics</Text>
                <Text style={styles.toggleBody}>Help improve the app experience and understand which merchandising surfaces are working.</Text>
              </View>
              <Switch
                value={analyticsEnabled}
                onValueChange={(value) => {
                  void triggerLightImpact()
                  setAnalyticsEnabled(value)
                }}
                trackColor={{ true: COLORS.gold, false: '#2a2a2a' }}
                thumbColor="#f7f7f5"
              />
            </View>

            <View style={styles.toggleRow}>
              <View style={styles.toggleCopy}>
                <Text style={styles.toggleTitle}>Marketing</Text>
                <Text style={styles.toggleBody}>Allow launch reminders, drop updates, and future merchandising messages.</Text>
              </View>
              <Switch
                value={marketingEnabled}
                onValueChange={(value) => {
                  void triggerLightImpact()
                  setMarketingEnabled(value)
                }}
                trackColor={{ true: COLORS.gold, false: '#2a2a2a' }}
                thumbColor="#f7f7f5"
              />
            </View>
          </View>

          <View style={styles.linkRow}>
            <Pressable onPress={() => router.push('/privacy')}>
              <Text style={styles.inlineLink}>Privacy Policy</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/terms')}>
              <Text style={styles.inlineLink}>Terms</Text>
            </Pressable>
          </View>

          <View style={styles.actionRow}>
            <ActionButton
              label="Continue With Selected"
              onPress={() => {
                void savePrivacyConsent({ analytics: analyticsEnabled, marketing: marketingEnabled }).then(() => {
                  void triggerSuccessFeedback()
                  nextStep()
                })
              }}
            />
            <ActionButton
              label="Accept All"
              variant="secondary"
              onPress={() => {
                setAnalyticsEnabled(true)
                setMarketingEnabled(true)
                void savePrivacyConsent({ analytics: true, marketing: true }).then(() => {
                  void triggerSuccessFeedback()
                  nextStep()
                })
              }}
            />
          </View>
        </View>
      ) : null}

      {currentStep === 'notifications' ? (
        <View style={styles.stage}>
          <View style={styles.permissionHero}>
            <Ionicons name="notifications-outline" size={88} color={COLORS.text} />
          </View>

          <View style={styles.copyBlock}>
            <Text style={styles.title}>Stay In The Loop</Text>
            <Text style={styles.body}>
              Enable notifications to be first to know about release news, collaborations, exclusives, and order updates.
            </Text>
          </View>

          <View style={styles.preferenceCard}>
            <PermissionStateLabel label="Notifications" status={notificationPreference?.status || 'undetermined'} />
            {notificationPreference?.status === 'granted' ? (
              <StatusNote text="Notifications are already enabled on this device." tone="success" />
            ) : (
              <StatusNote text="You can enable this now or revisit it later in Settings." />
            )}
          </View>

          <View style={styles.actionRow}>
            <ActionButton
              label="Enable Notifications"
              onPress={() => {
                void requestNotificationPreference().then(() => {
                  void triggerSuccessFeedback()
                  nextStep()
                }).catch(() => {
                  void triggerHeavyImpact()
                  nextStep()
                })
              }}
            />
            <ActionButton
              label="Not Now"
              variant="secondary"
              onPress={() => {
                void refreshNotificationPreference().finally(() => nextStep())
              }}
            />
          </View>
        </View>
      ) : null}

      {currentStep === 'tracking' ? (
        <View style={styles.stage}>
          <View style={styles.permissionHero}>
            <Ionicons name="pulse-outline" size={88} color={COLORS.text} />
          </View>

          <View style={styles.copyBlock}>
            <Text style={styles.title}>App Tracking</Text>
            <Text style={styles.body}>
              Tracking permission is optional. It helps measure campaign performance and understand which discovery moments bring people into the app.
            </Text>
          </View>

          <View style={styles.preferenceCard}>
            <PermissionStateLabel label="Tracking" status={trackingPreference?.status || 'undetermined'} />
            {trackingPreference?.status === 'granted' ? (
              <StatusNote text="Tracking permission is already enabled." tone="success" />
            ) : (
              <StatusNote text="You can skip this and manage it later in Settings." />
            )}
          </View>

          <View style={styles.actionRow}>
            <ActionButton
              label="Allow Tracking"
              onPress={() => {
                void requestTrackingPreference().then(() => {
                  void triggerSuccessFeedback()
                  nextStep()
                }).catch(() => {
                  void triggerHeavyImpact()
                  nextStep()
                })
              }}
            />
            <ActionButton
              label="Not Now"
              variant="secondary"
              onPress={() => {
                void refreshTrackingPreference().finally(() => nextStep())
              }}
            />
          </View>
        </View>
      ) : null}

      {currentStep === 'segment' ? (
        <View style={styles.stage}>
          <View style={styles.copyBlock}>
            <Text style={styles.title}>Choose Your Shop</Text>
            <Text style={styles.body}>Start with a curated entrance and we will keep that preference ready the next time you open the app.</Text>
          </View>

          <View style={styles.segmentStack}>
            {(['men', 'women'] as const).map((segmentKey) => {
              const segment = shopSegmentsQuery.data?.[segmentKey]

              return (
                <Pressable
                  key={segmentKey}
                  style={({ pressed }) => [styles.segmentCard, pressed ? styles.buttonPressed : null]}
                  onPressIn={() => {
                    void triggerMediumImpact()
                  }}
                  onPress={() => void finish(segmentKey)}
                >
                  {segment?.imageUrl ? <Image source={{ uri: segment.imageUrl }} style={StyleSheet.absoluteFillObject} contentFit="cover" transition={180} /> : null}
                  <View style={styles.segmentOverlay} />
                  <View style={styles.segmentCopy}>
                    <Text style={styles.segmentTitle}>{segment?.title || (segmentKey === 'men' ? 'Shop Men' : 'Shop Women')}</Text>
                    <Text style={styles.segmentSubtitle}>{segment?.subtitle || 'A curated edit of current RESILIENT releases.'}</Text>
                  </View>
                  {preferredShopSegment === segmentKey ? (
                    <View style={styles.segmentBadge}>
                      <Text style={styles.segmentBadgeLabel}>Current</Text>
                    </View>
                  ) : null}
                </Pressable>
              )
            })}
          </View>
        </View>
      ) : null}
    </Screen>
  )
}

const styles = StyleSheet.create({
  screenContent: {
    paddingBottom: 24,
    justifyContent: 'space-between',
  },
  header: {
    gap: 18,
    alignItems: 'center',
    paddingTop: 6,
  },
  progressRow: {
    flexDirection: 'row',
    gap: 8,
  },
  progressDot: {
    width: 28,
    height: 4,
    borderRadius: 999,
    backgroundColor: COLORS.borderStrong,
  },
  progressDotActive: {
    backgroundColor: COLORS.gold,
  },
  stage: {
    flex: 1,
    gap: 18,
    justifyContent: 'center',
  },
  visualWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 180,
  },
  permissionHero: {
    minHeight: 180,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyBlock: {
    gap: 10,
    alignItems: 'center',
  },
  title: {
    color: COLORS.text,
    fontSize: 34,
    lineHeight: 36,
    fontWeight: '900',
    letterSpacing: -1.2,
    textAlign: 'center',
  },
  body: {
    color: COLORS.textMuted,
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
    maxWidth: 340,
  },
  preferenceCard: {
    borderRadius: 28,
    padding: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 16,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  toggleCopy: {
    flex: 1,
    gap: 4,
  },
  toggleTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  toggleBody: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 20,
  },
  requiredBadge: {
    borderRadius: 999,
    backgroundColor: 'rgba(214,171,98,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(214,171,98,0.28)',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  requiredBadgeLabel: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 18,
  },
  inlineLink: {
    color: COLORS.gold,
    fontSize: 13,
    fontWeight: '700',
  },
  actionRow: {
    gap: 12,
  },
  actionButton: {
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    backgroundColor: COLORS.text,
  },
  secondaryButton: {
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  primaryButtonLabel: {
    color: '#050505',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  secondaryButtonLabel: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  buttonPressed: {
    transform: [{ scale: 0.975 }],
    opacity: 0.94,
  },
  permissionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  permissionLabel: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  permissionBadge: {
    borderRadius: 999,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  permissionBadgeSuccess: {
    backgroundColor: 'rgba(139,208,139,0.14)',
    borderColor: 'rgba(139,208,139,0.28)',
  },
  permissionBadgeLabel: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  permissionBadgeLabelSuccess: {
    color: COLORS.success,
  },
  statusNote: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 20,
  },
  statusNoteSuccess: {
    color: COLORS.success,
  },
  statusNoteWarning: {
    color: COLORS.gold,
  },
  segmentStack: {
    gap: 14,
  },
  segmentCard: {
    minHeight: 250,
    borderRadius: 30,
    overflow: 'hidden',
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'flex-end',
  },
  segmentOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  segmentCopy: {
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 22,
  },
  segmentTitle: {
    color: COLORS.text,
    fontSize: 28,
    lineHeight: 30,
    fontWeight: '900',
    letterSpacing: -1,
  },
  segmentSubtitle: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 14,
    lineHeight: 21,
    maxWidth: 280,
  },
  segmentBadge: {
    position: 'absolute',
    top: 18,
    right: 18,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.72)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  segmentBadgeLabel: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
})
