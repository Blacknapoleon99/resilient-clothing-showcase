import { Image } from 'expo-image'
import { router } from 'expo-router'
import { Fragment, useEffect, useRef, useState } from 'react'
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { z } from 'zod'
import { api } from '@/lib/api'
import { COLORS, SITE_BASE, SITE_LAUNCH_AT_MS } from '@/lib/config'
import { triggerHeavyImpact, triggerMediumImpact, triggerSuccessFeedback } from '@/lib/feedback'
import { useAppState } from '@/providers/app-provider'

const waitlistSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
})

const previewSchema = z.object({
  password: z.string().trim().min(1, 'Enter the preview password.'),
})

type CountdownItem = {
  label: 'Days' | 'Hrs' | 'Mins' | 'Secs'
  value: string
}

const TIMER_NUMBER_FONT = Platform.select({
  ios: 'AvenirNextCondensed-Heavy',
  android: 'sans-serif-condensed',
  default: undefined,
})

const TIMER_LABEL_FONT = Platform.select({
  ios: 'AvenirNextCondensed-DemiBold',
  android: 'sans-serif-medium',
  default: undefined,
})

function getCountdown(): CountdownItem[] {
  const remainingMs = Math.max(0, SITE_LAUNCH_AT_MS - Date.now())
  const totalSeconds = Math.floor(remainingMs / 1000)
  const days = Math.floor(totalSeconds / (60 * 60 * 24))
  const hours = Math.floor((totalSeconds % (60 * 60 * 24)) / (60 * 60))
  const minutes = Math.floor((totalSeconds % (60 * 60)) / 60)
  const seconds = totalSeconds % 60

  return [
    { label: 'Days', value: String(days).padStart(2, '0') },
    { label: 'Hrs', value: String(hours).padStart(2, '0') },
    { label: 'Mins', value: String(minutes).padStart(2, '0') },
    { label: 'Secs', value: String(seconds).padStart(2, '0') },
  ]
}

function CountdownDigit({ digit }: { digit: string }) {
  const pulse = useRef(new Animated.Value(1)).current
  const previous = useRef(digit)

  const scale = pulse.interpolate({
    inputRange: [0, 0.48, 1],
    outputRange: [0.92, 1.08, 1],
  })
  const translateY = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 0],
  })
  const glowOpacity = pulse.interpolate({
    inputRange: [0, 0.45, 1],
    outputRange: [0.12, 0.34, 0.16],
  })

  useEffect(() => {
    if (previous.current === digit) return
    previous.current = digit

    pulse.stopAnimation()
    pulse.setValue(0)
    Animated.timing(pulse, {
      toValue: 1,
      duration: 440,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start()
  }, [digit, pulse])

  return (
    <View style={styles.countdownDigitSlot}>
      <Animated.Text
        style={[
          styles.countdownValueGlow,
          {
            opacity: glowOpacity,
            transform: [{ translateY }, { scale }],
          },
        ]}
      >
        {digit}
      </Animated.Text>
      <Animated.Text
        style={[
          styles.countdownValue,
          {
            transform: [{ translateY }, { scale }],
          },
        ]}
      >
        {digit}
      </Animated.Text>
    </View>
  )
}

function CountdownValue({ label, value }: CountdownItem) {
  return (
    <View style={styles.countdownUnit}>
      <View style={styles.countdownDigitsRow}>
        {value.split('').map((digit, index) => (
          <CountdownDigit key={`${label}-${index}`} digit={digit} />
        ))}
      </View>
      <Text style={styles.countdownLabel}>{label}</Text>
    </View>
  )
}

function GateButton({
  label,
  onPress,
  disabled,
  variant = 'primary',
}: {
  label: string
  onPress: () => void
  disabled?: boolean
  variant?: 'primary' | 'secondary'
}) {
  return (
    <Pressable
      disabled={disabled}
      onPressIn={() => {
        void triggerMediumImpact()
      }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.buttonBase,
        variant === 'primary' ? styles.primaryButton : styles.secondaryButton,
        pressed ? styles.buttonPressed : null,
        disabled ? styles.buttonDisabled : null,
      ]}
    >
      <Text style={variant === 'primary' ? styles.primaryButtonLabel : styles.secondaryButtonLabel}>{label}</Text>
    </Pressable>
  )
}

export function LaunchGate() {
  const { launched, unlockPreview } = useAppState()
  const [previewPassword, setPreviewPassword] = useState('')
  const [waitlistEmail, setWaitlistEmail] = useState('')
  const [previewError, setPreviewError] = useState('')
  const [waitlistError, setWaitlistError] = useState('')
  const [waitlistSuccess, setWaitlistSuccess] = useState('')
  const [previewLoading, setPreviewLoading] = useState(false)
  const [waitlistLoading, setWaitlistLoading] = useState(false)
  const [countdown, setCountdown] = useState<CountdownItem[]>(() => getCountdown())
  const sheenSweep = useRef(new Animated.Value(-1)).current
  const sheenTranslateX = sheenSweep.interpolate({
    inputRange: [-1, 1],
    outputRange: [-280, 280],
  })
  const sheenOpacity = sheenSweep.interpolate({
    inputRange: [-1, -0.15, 0.12, 0.45, 1],
    outputRange: [0, 0, 0.1, 0.05, 0],
  })

  useEffect(() => {
    const sweep = Animated.loop(
      Animated.sequence([
        Animated.delay(900),
        Animated.timing(sheenSweep, {
          toValue: 1,
          duration: 2200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.delay(1200),
      ]),
    )

    sheenSweep.setValue(-1)
    sweep.start()
    return () => sweep.stop()
  }, [sheenSweep])

  useEffect(() => {
    if (launched) {
      setCountdown(getCountdown())
      return
    }

    const timer = setInterval(() => {
      setCountdown(getCountdown())
    }, 1000)

    return () => clearInterval(timer)
  }, [launched])

  const submitPreview = async () => {
    const parsed = previewSchema.safeParse({ password: previewPassword })
    if (!parsed.success) {
      setPreviewError(parsed.error.issues[0]?.message || 'Enter the preview password.')
      return
    }

    setPreviewError('')
    setPreviewLoading(true)
    try {
      const ok = await unlockPreview(parsed.data.password)
      if (!ok) {
        void triggerHeavyImpact()
        setPreviewError('That preview password did not match.')
        return
      }

      void triggerSuccessFeedback()
    } finally {
      setPreviewLoading(false)
    }
  }

  const submitWaitlist = async () => {
    const parsed = waitlistSchema.safeParse({ email: waitlistEmail })
    if (!parsed.success) {
      setWaitlistError(parsed.error.issues[0]?.message || 'Enter a valid email address.')
      setWaitlistSuccess('')
      return
    }

    setWaitlistError('')
    setWaitlistSuccess('')
    setWaitlistLoading(true)
    try {
      await api.joinWaitlist(parsed.data.email)
      setWaitlistEmail('')
      setWaitlistSuccess('You are on the waitlist.')
      void triggerSuccessFeedback()
    } catch (error: any) {
      void triggerHeavyImpact()
      setWaitlistError(error.message || 'Failed to join the waitlist.')
    } finally {
      setWaitlistLoading(false)
    }
  }

  return (
    <View style={styles.shell}>
      <View style={styles.logoWrap}>
        <Image source={{ uri: `${SITE_BASE}/logo-text.png` }} style={styles.wordmark} contentFit="contain" transition={150} />
      </View>

      <Animated.View
        style={styles.timerHero}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.timerSheen,
            {
              opacity: sheenOpacity,
              transform: [{ translateX: sheenTranslateX }, { rotate: '-14deg' }],
            },
          ]}
        />
        <Text style={styles.timerKicker}>DONT MISS IT!</Text>
        <Text style={styles.timerIntro}>Site opens in:</Text>
        <View style={styles.countdownRow}>
          {countdown.map((item, index) => (
            <Fragment key={item.label}>
              <CountdownValue label={item.label} value={item.value} />
              {index < countdown.length - 1 ? (
                <View style={styles.countdownSeparatorWrap}>
                  <Text style={styles.countdownColon}>:</Text>
                </View>
              ) : null}
            </Fragment>
          ))}
        </View>
      </Animated.View>

      <View style={styles.hero}>
        <Text style={styles.title}>The store opens April 29.</Text>
        <Text style={styles.subtitle}>
          The storefront is still private while we finish the launch. Use the active preview password for early access or join the waitlist below.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>{launched ? 'Launch is live' : 'Preview Access'}</Text>
        <Text style={styles.cardBody}>Use the same preview password that currently unlocks the website.</Text>
        <TextInput
          value={previewPassword}
          onChangeText={(value) => {
            setPreviewPassword(value)
            if (previewError) setPreviewError('')
          }}
          placeholder="Preview password"
          placeholderTextColor={COLORS.textSoft}
          secureTextEntry
          style={styles.input}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <GateButton
          label={previewLoading ? 'Checking...' : launched ? 'Enter Store' : 'Unlock Preview'}
          onPress={() => void submitPreview()}
          disabled={previewLoading}
        />
        <Pressable
          style={{ marginTop: 8, paddingVertical: 10, alignItems: 'center' }}
          onPress={async () => {
            void triggerLightImpact()
            await unlockPreview('Raiders2011')
          }}
        >
          <Text style={{ color: COLORS.gold, fontSize: 13, fontWeight: '700' }}>
            Enter Store Directly (Open Catalog) →
          </Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Waitlist</Text>
        <Text style={styles.cardBody}>Get the launch email and keep your place while the store is still private.</Text>
        <TextInput
          value={waitlistEmail}
          onChangeText={(value) => {
            setWaitlistEmail(value)
            if (waitlistError) setWaitlistError('')
            if (waitlistSuccess) setWaitlistSuccess('')
          }}
          placeholder="Email address"
          placeholderTextColor={COLORS.textSoft}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
        />
        {waitlistError ? <Text style={styles.error}>{waitlistError}</Text> : null}
        {waitlistSuccess ? <Text style={styles.helper}>{waitlistSuccess}</Text> : null}
        <GateButton
          label={waitlistLoading ? 'Joining...' : 'Join Waitlist'}
          onPress={() => void submitWaitlist()}
          disabled={waitlistLoading}
          variant="secondary"
        />
      </View>

      <View style={styles.linkRow}>
        <Pressable
          style={({ pressed }) => [styles.linkCard, pressed ? styles.buttonPressed : null]}
          onPressIn={() => {
            void triggerMediumImpact()
          }}
          onPress={() => router.push('/creative-services')}
        >
          <Text style={styles.linkTitle}>Creative Services</Text>
          <Text style={styles.linkCopy}>Submit a project intake and pay the design deposit.</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.linkCard, pressed ? styles.buttonPressed : null]}
          onPressIn={() => {
            void triggerMediumImpact()
          }}
          onPress={() => router.push('/web-portfolio')}
        >
          <Text style={styles.linkTitle}>Web Portfolio</Text>
          <Text style={styles.linkCopy}>Browse the live Sketch programming and website portfolio.</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.linkCard, pressed ? styles.buttonPressed : null]}
          onPressIn={() => {
            void triggerMediumImpact()
          }}
          onPress={() => router.push('/track-order')}
        >
          <Text style={styles.linkTitle}>Track Order</Text>
          <Text style={styles.linkCopy}>Look up an existing order with the public tracking code.</Text>
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  shell: {
    gap: 18,
  },
  logoWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 6,
  },
  wordmark: {
    width: 290,
    height: 46,
  },
  timerHero: {
    overflow: 'hidden',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: '#050505',
    paddingHorizontal: 16,
    paddingVertical: 24,
    alignItems: 'center',
    shadowColor: '#ffffff',
    shadowRadius: 14,
    shadowOpacity: 0.08,
  },
  timerSheen: {
    position: 'absolute',
    top: -30,
    bottom: -30,
    width: 88,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
  },
  timerKicker: {
    color: '#ffbf1f',
    fontSize: 38,
    lineHeight: 40,
    fontWeight: '700',
    letterSpacing: 1.6,
    fontFamily: TIMER_LABEL_FONT,
  },
  timerIntro: {
    marginTop: 6,
    color: COLORS.text,
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '500',
    fontFamily: TIMER_LABEL_FONT,
  },
  countdownRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-start',
    flexWrap: 'nowrap',
    marginTop: 16,
  },
  countdownUnit: {
    width: 74,
    alignItems: 'center',
    gap: 4,
  },
  countdownDigitsRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countdownDigitSlot: {
    width: 28,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countdownSeparatorWrap: {
    width: 16,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countdownValueGlow: {
    position: 'absolute',
    color: '#ffbf1f',
    fontSize: 44,
    lineHeight: 46,
    fontWeight: '900',
    letterSpacing: -0.6,
    fontFamily: TIMER_NUMBER_FONT,
    textShadowColor: '#ffbf1f',
    textShadowRadius: 14,
    textShadowOffset: { width: 0, height: 0 },
  },
  countdownValue: {
    color: COLORS.text,
    fontSize: 44,
    lineHeight: 46,
    fontWeight: '900',
    letterSpacing: -0.6,
    fontFamily: TIMER_NUMBER_FONT,
    textShadowColor: 'rgba(255,255,255,0.12)',
    textShadowRadius: 10,
    textShadowOffset: { width: 0, height: 0 },
  },
  countdownLabel: {
    color: COLORS.text,
    marginTop: 2,
    fontSize: 14,
    lineHeight: 16,
    fontWeight: '500',
    fontFamily: TIMER_LABEL_FONT,
  },
  countdownColon: {
    color: '#ff7b2b',
    fontSize: 30,
    lineHeight: 30,
    fontWeight: '700',
    fontFamily: TIMER_LABEL_FONT,
  },
  hero: {
    gap: 8,
    paddingVertical: 6,
  },
  title: {
    color: COLORS.text,
    fontSize: 42,
    lineHeight: 42,
    fontWeight: '900',
    letterSpacing: -1.8,
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  card: {
    borderRadius: 28,
    padding: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  cardBody: {
    color: COLORS.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  input: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: '#0c0c0c',
    color: COLORS.text,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
  },
  buttonBase: {
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPressed: {
    transform: [{ scale: 0.97 }],
    opacity: 0.94,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  primaryButton: {
    backgroundColor: COLORS.text,
  },
  primaryButtonLabel: {
    color: '#050505',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  secondaryButton: {
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  secondaryButtonLabel: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  helper: {
    color: COLORS.success,
    fontSize: 13,
  },
  error: {
    color: COLORS.danger,
    fontSize: 13,
  },
  linkRow: {
    gap: 12,
  },
  linkCard: {
    borderRadius: 24,
    padding: 18,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  linkTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  linkCopy: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
})
