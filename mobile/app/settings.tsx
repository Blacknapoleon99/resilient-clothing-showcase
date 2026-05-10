import Constants from 'expo-constants'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Linking, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native'
import { AppHeader } from '@/components/app-header'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS, RADIUS, TYPE } from '@/lib/config'
import { triggerLightImpact, triggerSuccessFeedback } from '@/lib/feedback'
import type { PermissionPreference } from '@/lib/types'
import { useAppState } from '@/providers/app-provider'

const COUNTRY_PRESETS = ['US', 'CA', 'GB', 'AU', 'SE', 'DE']

function formatPermissionLabel(preference: PermissionPreference | null) {
  if (!preference) return 'Unknown'
  if (preference.status === 'granted') return 'Enabled'
  if (preference.status === 'denied') return 'Denied'
  if (preference.status === 'undetermined') return 'Not set'
  return preference.source === 'expo-go' ? 'Manage in device settings' : 'Unavailable'
}

function SectionRow({
  label,
  value,
  onPress,
}: {
  label: string
  value?: string
  onPress: () => void
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed ? styles.rowPressed : null]}
      onPressIn={() => {
        void triggerLightImpact()
      }}
      onPress={onPress}
    >
      <View style={styles.rowCopy}>
        <Text style={styles.rowLabel}>{label}</Text>
        {value ? <Text style={styles.rowValue}>{value}</Text> : null}
      </View>
      <Text style={styles.chevron}>{'>'}</Text>
    </Pressable>
  )
}

function SectionBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.sectionBlock}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.groupedBlock}>{children}</View>
    </View>
  )
}

export default function SettingsScreen() {
  const queryClient = useQueryClient()
  const {
    session,
    privacyConsent,
    notificationPreference,
    trackingPreference,
    countryPreference,
    interactionFeedbackMode,
    setCountryPreference,
    savePrivacyConsent,
    requestNotificationPreference,
    refreshNotificationPreference,
    requestTrackingPreference,
    refreshTrackingPreference,
    replayOnboarding,
    setInteractionFeedbackMode,
  } = useAppState()

  const [countryDraft, setCountryDraft] = useState(countryPreference)
  const [analyticsEnabled, setAnalyticsEnabled] = useState(Boolean(privacyConsent?.analytics))
  const [marketingEnabled, setMarketingEnabled] = useState(Boolean(privacyConsent?.marketing))
  const [privacyMessage, setPrivacyMessage] = useState('')
  const [bannerDraft, setBannerDraft] = useState('')
  const [bannerMessage, setBannerMessage] = useState('')
  const bannerQuery = useQuery({ queryKey: ['mobile-home-banner'], queryFn: api.fetchHomeBanner })
  const isManager = session?.user.role === 'manager' || session?.user.role === 'super_admin'
  const soundEnabled = interactionFeedbackMode === 'haptics_plus_sound'

  const appVersionLabel = useMemo(() => {
    const version = Constants.expoConfig?.version || Constants.nativeAppVersion || '1.0.0'
    const build = Constants.nativeBuildVersion ? ` (${Constants.nativeBuildVersion})` : ''
    return `${version}${build}`
  }, [])

  useEffect(() => {
    setCountryDraft(countryPreference)
  }, [countryPreference])

  useEffect(() => {
    setAnalyticsEnabled(Boolean(privacyConsent?.analytics))
    setMarketingEnabled(Boolean(privacyConsent?.marketing))
  }, [privacyConsent])

  useEffect(() => {
    if (typeof bannerQuery.data === 'string') {
      setBannerDraft(bannerQuery.data)
    }
  }, [bannerQuery.data])

  const bannerMutation = useMutation({
    mutationFn: async () => {
      if (!session?.accessToken) {
        throw new Error('Sign in with a manager account before editing the home banner.')
      }
      const nextValue = bannerDraft.trim()
      if (!nextValue) {
        throw new Error('Enter banner text before saving.')
      }
      return api.updateHomeBanner(session.accessToken, nextValue)
    },
    onSuccess: async () => {
      setBannerMessage('Home banner updated.')
      await queryClient.invalidateQueries({ queryKey: ['mobile-home-banner'] })
      void triggerSuccessFeedback()
    },
    onError: (error: any) => {
      setBannerMessage(error.message || 'Could not update the home banner.')
    },
  })

  const saveCountry = async () => {
    await setCountryPreference(countryDraft)
    void triggerSuccessFeedback()
  }

  const savePrivacyPreferences = async () => {
    await savePrivacyConsent({ analytics: analyticsEnabled, marketing: marketingEnabled })
    setPrivacyMessage('Privacy preferences updated.')
    void triggerSuccessFeedback()
  }

  const replayFirstOpenFlow = async () => {
    await replayOnboarding()
    router.replace('/onboarding')
  }

  return (
    <Screen>
      <AppHeader title="Settings" subtitle="Permissions, privacy, defaults, and app behavior." />

      <SectionBlock title="Shopping Defaults">
        <View style={styles.inlineEditor}>
          <Text style={styles.inlineLabel}>Country / Region</Text>
          <View style={styles.countryPresetRow}>
            {COUNTRY_PRESETS.map((country) => (
              <Pressable
                key={country}
                style={[styles.countryChip, countryDraft === country ? styles.countryChipActive : null]}
                onPress={() => setCountryDraft(country)}
              >
                <Text style={[styles.countryChipLabel, countryDraft === country ? styles.countryChipLabelActive : null]}>{country}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={countryDraft}
            onChangeText={(value) => setCountryDraft(value.toUpperCase().slice(0, 2))}
            placeholder="Country code"
            placeholderTextColor={COLORS.textSoft}
            style={styles.input}
            autoCapitalize="characters"
            maxLength={2}
          />
          <Pressable style={styles.primaryButton} onPress={() => void saveCountry()}>
            <Text style={styles.primaryButtonLabel}>Save Country Preference</Text>
          </Pressable>
        </View>
      </SectionBlock>

      <SectionBlock title="Interaction">
        <View style={styles.toggleRow}>
          <View style={styles.rowCopy}>
            <Text style={styles.rowLabel}>Haptics</Text>
            <Text style={styles.rowValue}>Enabled by default for key actions.</Text>
          </View>
        </View>
        <View style={styles.toggleRow}>
          <View style={styles.rowCopy}>
            <Text style={styles.rowLabel}>Button And Tab Sounds</Text>
            <Text style={styles.rowValue}>Optional subtle audio paired with haptics.</Text>
          </View>
          <Switch
            value={soundEnabled}
            onValueChange={(value) => {
              void setInteractionFeedbackMode(value ? 'haptics_plus_sound' : 'haptics')
            }}
            trackColor={{ true: COLORS.gold, false: '#2a2a2a' }}
            thumbColor="#f7f7f5"
          />
        </View>
      </SectionBlock>

      <SectionBlock title="Permissions">
        <SectionRow label="Notifications" value={formatPermissionLabel(notificationPreference)} onPress={() => void requestNotificationPreference()} />
        <SectionRow label="Refresh Notifications" value="Check current status" onPress={() => void refreshNotificationPreference()} />
        <SectionRow label="App Tracking" value={formatPermissionLabel(trackingPreference)} onPress={() => void requestTrackingPreference()} />
        <SectionRow label="Refresh Tracking" value="Check current status" onPress={() => void refreshTrackingPreference()} />
        <SectionRow label="Open Device Settings" value="System permissions and app settings" onPress={() => Linking.openSettings()} />
      </SectionBlock>

      <SectionBlock title="Privacy">
        <View style={styles.privacyEditor}>
          <View style={styles.toggleRow}>
            <View style={styles.rowCopy}>
              <Text style={styles.rowLabel}>Analytics</Text>
              <Text style={styles.rowValue}>Understand usage and improve merchandising surfaces.</Text>
            </View>
            <Switch
              value={analyticsEnabled}
              onValueChange={(value) => setAnalyticsEnabled(value)}
              trackColor={{ true: COLORS.gold, false: '#2a2a2a' }}
              thumbColor="#f7f7f5"
            />
          </View>
          <View style={styles.toggleRow}>
            <View style={styles.rowCopy}>
              <Text style={styles.rowLabel}>Marketing</Text>
              <Text style={styles.rowValue}>Product releases, offers, and RESILIENT updates.</Text>
            </View>
            <Switch
              value={marketingEnabled}
              onValueChange={(value) => setMarketingEnabled(value)}
              trackColor={{ true: COLORS.gold, false: '#2a2a2a' }}
              thumbColor="#f7f7f5"
            />
          </View>
          {privacyMessage ? <Text style={styles.success}>{privacyMessage}</Text> : null}
          <Pressable style={styles.primaryButton} onPress={() => void savePrivacyPreferences()}>
            <Text style={styles.primaryButtonLabel}>Save Privacy Preferences</Text>
          </Pressable>
        </View>
      </SectionBlock>

      {isManager ? (
        <SectionBlock title="Home Banner">
          <View style={styles.inlineEditor}>
            <TextInput
              value={bannerDraft}
              onChangeText={(value) => {
                setBannerDraft(value)
                if (bannerMessage) setBannerMessage('')
              }}
              placeholder="Enter banner text"
              placeholderTextColor={COLORS.textSoft}
              style={[styles.input, styles.messageInput]}
              multiline
            />
            {bannerMessage ? <Text style={bannerMutation.isError ? styles.error : styles.success}>{bannerMessage}</Text> : null}
            <Pressable
              style={styles.primaryButton}
              onPress={() => {
                setBannerMessage('')
                bannerMutation.mutate()
              }}
              disabled={bannerMutation.isPending}
            >
              <Text style={styles.primaryButtonLabel}>{bannerMutation.isPending ? 'Saving...' : 'Save Home Banner'}</Text>
            </Pressable>
          </View>
        </SectionBlock>
      ) : null}

      <SectionBlock title="App">
        <SectionRow label="Replay First-Open Flow" value="Privacy, permissions, and entry selection" onPress={() => void replayFirstOpenFlow()} />
        <SectionRow label="Privacy Policy" value="How RESILIENT handles customer data" onPress={() => router.push('/privacy')} />
        <SectionRow label="Terms & Conditions" value="Store, account, and shipping terms" onPress={() => router.push('/terms')} />
        <SectionRow label="Support" value="Help, returns, and live chat" onPress={() => router.push('/support')} />
      </SectionBlock>

      <View style={styles.footer}>
        <Text style={styles.footerVersion}>Version {appVersionLabel}</Text>
        <Text style={styles.footerLegal}>Copyright (c) RESILIENT. All rights reserved.</Text>
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  sectionBlock: {
    gap: 8,
  },
  sectionTitle: {
    color: COLORS.textSoft,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  groupedBlock: {
    borderRadius: RADIUS.panel,
    overflow: 'hidden',
    backgroundColor: COLORS.surface,
  },
  row: {
    minHeight: 58,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.hairline,
  },
  rowPressed: {
    backgroundColor: COLORS.surfaceRaised,
  },
  rowCopy: {
    flex: 1,
    gap: 3,
  },
  rowLabel: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  rowValue: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  chevron: {
    color: COLORS.textSoft,
    fontSize: 22,
    lineHeight: 22,
  },
  inlineEditor: {
    padding: 16,
    gap: 12,
  },
  inlineLabel: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  countryPresetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  countryChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.chip,
    backgroundColor: COLORS.surfaceRaised,
  },
  countryChipActive: {
    backgroundColor: COLORS.text,
  },
  countryChipLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  countryChipLabelActive: {
    color: '#050505',
  },
  input: {
    borderRadius: RADIUS.input,
    backgroundColor: COLORS.surfaceRaised,
    color: COLORS.text,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: TYPE.body,
  },
  messageInput: {
    minHeight: 104,
    textAlignVertical: 'top',
  },
  primaryButton: {
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.text,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryButtonLabel: {
    color: '#050505',
    fontSize: 14,
    fontWeight: '800',
  },
  toggleRow: {
    minHeight: 58,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.hairline,
  },
  privacyEditor: {
    gap: 0,
  },
  footer: {
    gap: 6,
    paddingTop: 4,
    paddingBottom: 16,
  },
  footerVersion: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  footerLegal: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  success: {
    color: COLORS.success,
    fontSize: 13,
    lineHeight: 19,
  },
  error: {
    color: COLORS.danger,
    fontSize: 13,
    lineHeight: 19,
  },
})
