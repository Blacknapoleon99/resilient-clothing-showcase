import { BottomSheetModal, BottomSheetView } from '@gorhom/bottom-sheet'
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native'
import { z } from 'zod'
import { AppHeader } from '@/components/app-header'
import { PageTurnScene } from '@/components/page-turn-scene'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS, RADIUS, TYPE } from '@/lib/config'
import { triggerLightImpact } from '@/lib/feedback'
import { useAppState } from '@/providers/app-provider'

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
})

const registerSchema = z.object({
  firstName: z.string().trim().optional(),
  lastName: z.string().trim().optional(),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
})

const twoFactorSchema = z.object({
  code: z.string().trim().regex(/^\d{6,8}$/, 'Enter the code from your authenticator app.'),
})

const profileSchema = z.object({
  firstName: z.string().trim().optional(),
  lastName: z.string().trim().optional(),
  email: z.string().trim().email('Enter a valid email address.'),
  phone: z.string().trim().optional(),
  birthDate: z.string().trim().optional(),
  gender: z.string().trim().optional(),
  smsOptIn: z.boolean(),
})

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.'),
  confirmPassword: z.string().min(8, 'Confirm your new password.'),
}).refine((value) => value.newPassword === value.confirmPassword, {
  path: ['confirmPassword'],
  message: 'Passwords do not match.',
})

type SheetMode = 'profile' | 'password' | null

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
      style={({ pressed }) => [styles.sectionRow, pressed ? styles.sectionRowPressed : null]}
      onPressIn={() => {
        void triggerLightImpact()
      }}
      onPress={onPress}
    >
      <View style={styles.rowCopy}>
        <Text style={styles.rowLabel}>{label}</Text>
        {value ? <Text style={styles.rowValue}>{value}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={COLORS.textSoft} />
    </Pressable>
  )
}

function SectionBlock({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <View style={styles.sectionBlock}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.groupedBlock}>{children}</View>
    </View>
  )
}

export default function AccountScreen() {
  const {
    session,
    pendingTwoFactor,
    login,
    register,
    completeTwoFactor,
    clearPendingTwoFactor,
    logout,
    updateUser,
  } = useAppState()

  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [infoMessage, setInfoMessage] = useState('')
  const [resettingPassword, setResettingPassword] = useState(false)
  const [loginValues, setLoginValues] = useState({ email: '', password: '' })
  const [registerValues, setRegisterValues] = useState({ firstName: '', lastName: '', email: '', password: '' })
  const [twoFactorCode, setTwoFactorCode] = useState('')
  const [profileValues, setProfileValues] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    birthDate: '',
    gender: '',
    smsOptIn: false,
  })
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileMessage, setProfileMessage] = useState('')
  const [passwordValues, setPasswordValues] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')
  const [sheetMode, setSheetMode] = useState<SheetMode>(null)
  const bottomSheetRef = useRef<BottomSheetModal>(null)

  useEffect(() => {
    setError('')
    if (!pendingTwoFactor) {
      setTwoFactorCode('')
    }
  }, [mode, pendingTwoFactor])

  useEffect(() => {
    if (!session?.user) return
    setProfileValues({
      firstName: session.user.firstName || '',
      lastName: session.user.lastName || '',
      email: session.user.email || '',
      phone: session.user.phone || '',
      birthDate: session.user.birthDate || '',
      gender: session.user.gender || '',
      smsOptIn: Boolean(session.user.smsOptIn),
    })
    setProfileError('')
    setProfileMessage('')
  }, [session?.user])

  const openSheet = (nextMode: SheetMode) => {
    setSheetMode(nextMode)
    bottomSheetRef.current?.present()
  }

  const closeSheet = () => {
    bottomSheetRef.current?.dismiss()
    setSheetMode(null)
  }

  const handleLogin = async () => {
    const parsed = loginSchema.safeParse(loginValues)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Check your login details and try again.')
      setInfoMessage('')
      return
    }

    setLoading(true)
    setError('')
    setInfoMessage('')
    try {
      const result = await login(parsed.data.email, parsed.data.password)
      if ('requires2FA' in result && result.requires2FA) {
        setLoginValues((current) => ({ ...current, password: '' }))
        setInfoMessage(result.message)
        return
      }
      setLoginValues({ email: '', password: '' })
      setInfoMessage('You are signed in.')
    } catch (loginError: any) {
      setError(loginError.message || 'Sign-in failed.')
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async () => {
    const parsed = registerSchema.safeParse(registerValues)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Check the registration details and try again.')
      setInfoMessage('')
      return
    }

    setLoading(true)
    setError('')
    setInfoMessage('')
    try {
      await register(parsed.data)
      setRegisterValues({ firstName: '', lastName: '', email: '', password: '' })
      setInfoMessage('Account created and signed in.')
    } catch (registerError: any) {
      setError(registerError.message || 'Registration failed.')
    } finally {
      setLoading(false)
    }
  }

  const handleTwoFactor = async () => {
    const parsed = twoFactorSchema.safeParse({ code: twoFactorCode })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Enter your verification code.')
      setInfoMessage('')
      return
    }

    setLoading(true)
    setError('')
    setInfoMessage('Confirming your secure session...')
    try {
      await completeTwoFactor(parsed.data.code)
      setTwoFactorCode('')
      setInfoMessage('Two-factor verification complete.')
    } catch (twoFactorError: any) {
      setError(twoFactorError.message || '2FA verification failed.')
      setInfoMessage('')
    } finally {
      setLoading(false)
    }
  }

  const handlePasswordReset = async () => {
    const email = loginValues.email.trim()
    if (!email) {
      setError('Enter your email first so we know where to send the reset link.')
      return
    }

    setResettingPassword(true)
    setError('')
    try {
      await api.requestPasswordReset(email)
      setInfoMessage('If that email exists, a reset link has been sent.')
    } catch (resetError: any) {
      setError(resetError.message || 'Could not send the reset email.')
    } finally {
      setResettingPassword(false)
    }
  }

  const handleProfileSave = async () => {
    if (!session?.accessToken) return
    const parsed = profileSchema.safeParse(profileValues)
    if (!parsed.success) {
      setProfileError(parsed.error.issues[0]?.message || 'Check your profile details and try again.')
      setProfileMessage('')
      return
    }

    setProfileLoading(true)
    setProfileError('')
    setProfileMessage('')
    try {
      const updated = await api.updateProfile(session.accessToken, parsed.data)
      await updateUser(updated)
      setProfileMessage('Profile updated.')
      closeSheet()
    } catch (saveError: any) {
      setProfileError(saveError.message || 'Failed to update your profile.')
    } finally {
      setProfileLoading(false)
    }
  }

  const handlePasswordChange = async () => {
    if (!session?.accessToken) return
    const parsed = passwordSchema.safeParse(passwordValues)
    if (!parsed.success) {
      setPasswordError(parsed.error.issues[0]?.message || 'Check your password details and try again.')
      setPasswordMessage('')
      return
    }

    setPasswordLoading(true)
    setPasswordError('')
    setPasswordMessage('')
    try {
      await api.changePassword(session.accessToken, {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
      })
      setPasswordValues({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setPasswordMessage('Password changed. Sign in again with your new password.')
      closeSheet()
      await logout()
    } catch (changeError: any) {
      setPasswordError(changeError.message || 'Could not change your password.')
    } finally {
      setPasswordLoading(false)
    }
  }

  if (session?.user) {
    const userLabel = [session.user.firstName, session.user.lastName].filter(Boolean).join(' ') || 'RESILIENT Member'

    return (
      <PageTurnScene>
        <Screen>
          <AppHeader title="Account" subtitle="Orders, saved items, support, and account settings." showBack={false} />

          <View style={styles.profileHero}>
            <Text style={styles.profileEyebrow}>Signed in</Text>
            <Text style={styles.profileName}>{userLabel}</Text>
            <Text style={styles.profileMeta}>{session.user.email}</Text>
          </View>

          <SectionBlock title="Profile">
            <SectionRow label="Edit Profile" value="Name, email, phone, preferences" onPress={() => openSheet('profile')} />
            <SectionRow label="Security" value="Change password" onPress={() => openSheet('password')} />
            <SectionRow label="Settings" value="Permissions, privacy, country defaults" onPress={() => router.push('/settings')} />
          </SectionBlock>

          <SectionBlock title="Shopping">
            <SectionRow label="Wishlist" value="Saved products" onPress={() => router.push('/wishlist')} />
            <SectionRow label="Returns" value="Start or review a return" onPress={() => router.push('/returns')} />
            <SectionRow label="Track Order" value="Public order lookup" onPress={() => router.push('/track-order')} />
          </SectionBlock>

          <SectionBlock title="Studio">
            <SectionRow label="Creative Services" value="Book custom work" onPress={() => router.push('/creative-services')} />
            <SectionRow label="Graphics Portfolio" value="Campaign and visual direction" onPress={() => router.push('/graphics-portfolio')} />
            <SectionRow label="Web Portfolio" value="Programming and website builds" onPress={() => router.push('/web-portfolio')} />
          </SectionBlock>

          <SectionBlock title="Support and Legal">
            <SectionRow label="Support" value="Order help and live support chat" onPress={() => router.push('/support')} />
            <SectionRow label="Privacy Policy" value="How your data is handled" onPress={() => router.push('/privacy')} />
            <SectionRow label="Terms Of Service" value="Store and account terms" onPress={() => router.push('/terms')} />
          </SectionBlock>

          <Pressable style={styles.signOutButton} onPress={() => void logout()}>
            <Text style={styles.signOutButtonLabel}>Sign Out</Text>
          </Pressable>

          <BottomSheetModal
            ref={bottomSheetRef}
            snapPoints={sheetMode === 'password' ? ['70%'] : ['84%']}
            enablePanDownToClose
            backgroundStyle={styles.sheetBackground}
            handleIndicatorStyle={styles.sheetIndicator}
            onDismiss={() => setSheetMode(null)}
          >
            <BottomSheetView style={styles.sheetContent}>
              {sheetMode === 'profile' ? (
                <>
                  <Text style={styles.sheetTitle}>Edit Profile</Text>
                  <TextInput value={profileValues.firstName} onChangeText={(value) => setProfileValues((current) => ({ ...current, firstName: value }))} placeholder="First name" placeholderTextColor={COLORS.textSoft} style={styles.input} />
                  <TextInput value={profileValues.lastName} onChangeText={(value) => setProfileValues((current) => ({ ...current, lastName: value }))} placeholder="Last name" placeholderTextColor={COLORS.textSoft} style={styles.input} />
                  <TextInput value={profileValues.email} onChangeText={(value) => setProfileValues((current) => ({ ...current, email: value }))} placeholder="Email" placeholderTextColor={COLORS.textSoft} autoCapitalize="none" keyboardType="email-address" style={styles.input} />
                  <TextInput value={profileValues.phone} onChangeText={(value) => setProfileValues((current) => ({ ...current, phone: value }))} placeholder="Phone" placeholderTextColor={COLORS.textSoft} style={styles.input} />
                  <TextInput value={profileValues.birthDate} onChangeText={(value) => setProfileValues((current) => ({ ...current, birthDate: value }))} placeholder="Birth date (YYYY-MM-DD)" placeholderTextColor={COLORS.textSoft} style={styles.input} />
                  <TextInput value={profileValues.gender} onChangeText={(value) => setProfileValues((current) => ({ ...current, gender: value }))} placeholder="Gender" placeholderTextColor={COLORS.textSoft} style={styles.input} />
                  <View style={styles.toggleRow}>
                    <View style={styles.toggleCopy}>
                      <Text style={styles.sheetBodyStrong}>SMS Support Updates</Text>
                      <Text style={styles.sheetBody}>Allow phone-based updates for order issues and support replies.</Text>
                    </View>
                    <Switch
                      value={profileValues.smsOptIn}
                      onValueChange={(value) => setProfileValues((current) => ({ ...current, smsOptIn: value }))}
                      trackColor={{ true: COLORS.gold, false: '#2a2a2a' }}
                      thumbColor="#f7f7f5"
                    />
                  </View>
                  {profileError ? <Text style={styles.error}>{profileError}</Text> : null}
                  {profileMessage ? <Text style={styles.success}>{profileMessage}</Text> : null}
                  <Pressable style={styles.primaryButton} onPress={() => void handleProfileSave()} disabled={profileLoading}>
                    <Text style={styles.primaryButtonLabel}>{profileLoading ? 'Saving...' : 'Save Profile'}</Text>
                  </Pressable>
                </>
              ) : null}

              {sheetMode === 'password' ? (
                <>
                  <Text style={styles.sheetTitle}>Change Password</Text>
                  <Text style={styles.sheetBody}>You will be signed out after the password changes so you can re-enter with the new one.</Text>
                  <TextInput value={passwordValues.currentPassword} onChangeText={(value) => setPasswordValues((current) => ({ ...current, currentPassword: value }))} placeholder="Current password" placeholderTextColor={COLORS.textSoft} secureTextEntry autoCapitalize="none" style={styles.input} />
                  <TextInput value={passwordValues.newPassword} onChangeText={(value) => setPasswordValues((current) => ({ ...current, newPassword: value }))} placeholder="New password" placeholderTextColor={COLORS.textSoft} secureTextEntry autoCapitalize="none" style={styles.input} />
                  <TextInput value={passwordValues.confirmPassword} onChangeText={(value) => setPasswordValues((current) => ({ ...current, confirmPassword: value }))} placeholder="Confirm new password" placeholderTextColor={COLORS.textSoft} secureTextEntry autoCapitalize="none" style={styles.input} />
                  {passwordError ? <Text style={styles.error}>{passwordError}</Text> : null}
                  {passwordMessage ? <Text style={styles.success}>{passwordMessage}</Text> : null}
                  <Pressable style={styles.primaryButton} onPress={() => void handlePasswordChange()} disabled={passwordLoading}>
                    <Text style={styles.primaryButtonLabel}>{passwordLoading ? 'Updating...' : 'Change Password'}</Text>
                  </Pressable>
                </>
              ) : null}
            </BottomSheetView>
          </BottomSheetModal>
        </Screen>
      </PageTurnScene>
    )
  }

  return (
    <PageTurnScene>
      <Screen>
        <AppHeader title="Account" subtitle="Sign in to sync saved products, orders, support, and your account details." showBack={false} />

        <View style={styles.authModeRow}>
          <Pressable style={[styles.authModeButton, mode === 'login' ? styles.authModeButtonActive : null]} onPress={() => setMode('login')}>
            <Text style={[styles.authModeLabel, mode === 'login' ? styles.authModeLabelActive : null]}>Login</Text>
          </Pressable>
          <Pressable style={[styles.authModeButton, mode === 'register' ? styles.authModeButtonActive : null]} onPress={() => setMode('register')}>
            <Text style={[styles.authModeLabel, mode === 'register' ? styles.authModeLabelActive : null]}>Register</Text>
          </Pressable>
        </View>

        <View style={styles.authPanel}>
          {pendingTwoFactor ? (
            <>
              <Text style={styles.panelTitle}>Two-Factor Authentication</Text>
              <Text style={styles.sheetBody}>{infoMessage || pendingTwoFactor.message}</Text>
              <TextInput
                value={twoFactorCode}
                onChangeText={setTwoFactorCode}
                placeholder="Authenticator code"
                placeholderTextColor={COLORS.textSoft}
                keyboardType="number-pad"
                autoCapitalize="none"
                style={styles.input}
              />
              <Pressable style={styles.primaryButton} onPress={() => void handleTwoFactor()} disabled={loading}>
                <Text style={styles.primaryButtonLabel}>{loading ? 'Confirming...' : 'Verify & Continue'}</Text>
              </Pressable>
              <Pressable style={styles.secondaryButtonWide} onPress={clearPendingTwoFactor}>
                <Text style={styles.secondaryButtonLabel}>Use A Different Login</Text>
              </Pressable>
            </>
          ) : mode === 'login' ? (
            <>
              <Text style={styles.panelTitle}>Welcome back</Text>
              <TextInput
                value={loginValues.email}
                onChangeText={(value) => setLoginValues((current) => ({ ...current, email: value }))}
                placeholder="Email"
                placeholderTextColor={COLORS.textSoft}
                autoCapitalize="none"
                keyboardType="email-address"
                style={styles.input}
              />
              <TextInput
                value={loginValues.password}
                onChangeText={(value) => setLoginValues((current) => ({ ...current, password: value }))}
                placeholder="Password"
                placeholderTextColor={COLORS.textSoft}
                secureTextEntry
                autoCapitalize="none"
                style={styles.input}
              />
              {error ? <Text style={styles.error}>{error}</Text> : null}
              {infoMessage ? <Text style={styles.success}>{infoMessage}</Text> : null}
              <Pressable style={styles.primaryButton} onPress={() => void handleLogin()} disabled={loading}>
                <Text style={styles.primaryButtonLabel}>{loading ? 'Signing In...' : 'Sign In'}</Text>
              </Pressable>
              <Pressable style={styles.ghostTextButton} onPress={() => void handlePasswordReset()} disabled={resettingPassword}>
                <Text style={styles.ghostTextButtonLabel}>{resettingPassword ? 'Sending Reset Link...' : 'Forgot your password?'}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.panelTitle}>Create account</Text>
              <View style={styles.inlineRow}>
                <TextInput value={registerValues.firstName} onChangeText={(value) => setRegisterValues((current) => ({ ...current, firstName: value }))} placeholder="First name" placeholderTextColor={COLORS.textSoft} style={[styles.input, styles.inlineInput]} />
                <TextInput value={registerValues.lastName} onChangeText={(value) => setRegisterValues((current) => ({ ...current, lastName: value }))} placeholder="Last name" placeholderTextColor={COLORS.textSoft} style={[styles.input, styles.inlineInput]} />
              </View>
              <TextInput value={registerValues.email} onChangeText={(value) => setRegisterValues((current) => ({ ...current, email: value }))} placeholder="Email" placeholderTextColor={COLORS.textSoft} autoCapitalize="none" keyboardType="email-address" style={styles.input} />
              <TextInput value={registerValues.password} onChangeText={(value) => setRegisterValues((current) => ({ ...current, password: value }))} placeholder="Password" placeholderTextColor={COLORS.textSoft} secureTextEntry autoCapitalize="none" style={styles.input} />
              {error ? <Text style={styles.error}>{error}</Text> : null}
              {infoMessage ? <Text style={styles.success}>{infoMessage}</Text> : null}
              <Pressable style={styles.primaryButton} onPress={() => void handleRegister()} disabled={loading}>
                <Text style={styles.primaryButtonLabel}>{loading ? 'Creating Account...' : 'Create Account'}</Text>
              </Pressable>
            </>
          )}
        </View>

        <SectionBlock title="Studio and Support">
          <SectionRow label="Creative Services" value="Custom work and project briefs" onPress={() => router.push('/creative-services')} />
          <SectionRow label="Graphics Portfolio" value="Campaign and visual direction" onPress={() => router.push('/graphics-portfolio')} />
          <SectionRow label="Web Portfolio" value="Programming and website builds" onPress={() => router.push('/web-portfolio')} />
          <SectionRow label="Support" value="Order help and live chat" onPress={() => router.push('/support')} />
        </SectionBlock>
      </Screen>
    </PageTurnScene>
  )
}

const styles = StyleSheet.create({
  profileHero: {
    gap: 4,
    paddingVertical: 4,
  },
  profileEyebrow: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.8,
    textTransform: 'uppercase',
  },
  profileName: {
    color: COLORS.text,
    fontSize: TYPE.title,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  profileMeta: {
    color: COLORS.textMuted,
    fontSize: 14,
  },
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
  sectionRow: {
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
  sectionRowPressed: {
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
  signOutButton: {
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.surfaceRaised,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  signOutButtonLabel: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  authModeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  authModeButton: {
    flex: 1,
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.surfaceRaised,
    paddingVertical: 11,
    alignItems: 'center',
  },
  authModeButtonActive: {
    backgroundColor: COLORS.text,
  },
  authModeLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  authModeLabelActive: {
    color: '#050505',
  },
  authPanel: {
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.panel,
    padding: 16,
  },
  panelTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  inlineRow: {
    flexDirection: 'row',
    gap: 10,
  },
  inlineInput: {
    flex: 1,
  },
  input: {
    borderRadius: RADIUS.input,
    backgroundColor: COLORS.surfaceRaised,
    color: COLORS.text,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: TYPE.body,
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
  secondaryButtonWide: {
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.surfaceRaised,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryButtonLabel: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  ghostTextButton: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
  },
  ghostTextButtonLabel: {
    color: COLORS.gold,
    fontSize: 13,
    fontWeight: '700',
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
  sheetBackground: {
    backgroundColor: COLORS.surfaceRaised,
  },
  sheetIndicator: {
    backgroundColor: COLORS.textSoft,
  },
  sheetContent: {
    paddingHorizontal: 20,
    paddingBottom: 28,
    gap: 12,
  },
  sheetTitle: {
    color: COLORS.text,
    fontSize: TYPE.section,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  sheetBodyStrong: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  sheetBody: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toggleCopy: {
    flex: 1,
    gap: 4,
  },
})
