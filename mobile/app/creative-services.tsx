import { Image } from 'expo-image'
import * as ImagePicker from 'expo-image-picker'
import * as Linking from 'expo-linking'
import { router } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { z } from 'zod'
import { AppHeader } from '@/components/app-header'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS } from '@/lib/config'
import type { CreativeReferenceUpload } from '@/lib/types'

const MAX_REFERENCE_FILES = 6
const MAX_REFERENCE_SIZE_BYTES = 10 * 1024 * 1024
const ACCEPTED_REFERENCE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const schema = z.object({
  fullName: z.string().trim().min(2, 'Enter the client name.'),
  email: z.string().trim().email('Enter a valid email address.'),
  phone: z.string().trim().min(7, 'Enter a phone number.'),
  serviceType: z.enum(['web_design', 'graphic_design']),
  depositTier: z.enum(['small', 'medium', 'large']),
  projectSummary: z.string().trim().min(20, 'Add a short project summary.'),
  projectTimeline: z.string().trim().optional(),
  companyName: z.string().trim().optional(),
  websiteUrl: z.string().trim().optional(),
  instagramHandle: z.string().trim().optional(),
  deliverables: z.string().trim().optional(),
  inspirationNotes: z.string().trim().optional(),
  additionalNotes: z.string().trim().optional(),
})

type LocalReferenceUpload = CreativeReferenceUpload & {
  localPreviewUrl: string
}

function createDraftId() {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `draft-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function inferMimeType(fileName?: string | null) {
  const normalized = fileName?.toLowerCase() || ''
  if (normalized.endsWith('.png')) return 'image/png'
  if (normalized.endsWith('.webp')) return 'image/webp'
  return 'image/jpeg'
}

const serviceTypeOptions = [
  {
    value: 'web_design',
    label: 'Web Design',
    description: 'Sites, landing pages, ecommerce builds, UX refinements, and digital layout direction.',
  },
  {
    value: 'graphic_design',
    label: 'Graphic Design',
    description: 'Campaign graphics, product visuals, social assets, print work, and brand support.',
  },
] as const

const depositTierOptions = [
  { value: 'small', label: 'Small', description: '$500 deposit' },
  { value: 'medium', label: 'Medium', description: '$1,500 deposit' },
  { value: 'large', label: 'Large', description: '$3,000 deposit' },
] as const

export default function CreativeServicesScreen() {
  const [draftId] = useState(() => createDraftId())
  const [form, setForm] = useState<z.infer<typeof schema>>({
    fullName: '',
    email: '',
    phone: '',
    serviceType: 'web_design',
    depositTier: 'small',
    projectSummary: '',
    projectTimeline: '',
    companyName: '',
    websiteUrl: '',
    instagramHandle: '',
    deliverables: '',
    inspirationNotes: '',
    additionalNotes: '',
  })
  const [references, setReferences] = useState<LocalReferenceUpload[]>([])
  const [agreementAccepted, setAgreementAccepted] = useState(false)
  const [error, setError] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploadingCount, setUploadingCount] = useState(0)

  const setField = <K extends keyof z.infer<typeof schema>>(key: K, value: z.infer<typeof schema>[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
    if (error) setError('')
  }

  const pickReferences = async () => {
    if (references.length >= MAX_REFERENCE_FILES) {
      setUploadError(`You can upload up to ${MAX_REFERENCE_FILES} reference images.`)
      return
    }

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!permission.granted) {
      setUploadError('Allow photo-library access to upload reference images.')
      return
    }

    const selectionLimit = MAX_REFERENCE_FILES - references.length
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      selectionLimit,
      quality: 1,
    })

    if (result.canceled || !result.assets?.length) {
      return
    }

    setUploadError('')
    setUploadingCount(result.assets.length)

    for (const asset of result.assets.slice(0, selectionLimit)) {
      const mimeType = asset.mimeType || inferMimeType(asset.fileName)
      if (!ACCEPTED_REFERENCE_TYPES.includes(mimeType)) {
        setUploadError(`Unsupported file type: ${asset.fileName || 'reference image'}. Use JPG, PNG, or WebP.`)
        setUploadingCount((count) => Math.max(0, count - 1))
        continue
      }

      if (asset.fileSize && asset.fileSize > MAX_REFERENCE_SIZE_BYTES) {
        setUploadError(`"${asset.fileName || 'reference image'}" is too large. Max size is 10 MB.`)
        setUploadingCount((count) => Math.max(0, count - 1))
        continue
      }

      try {
        const uploaded = await api.uploadCreativeReference(draftId, {
          uri: asset.uri,
          fileName: asset.fileName,
          mimeType,
        })

        setReferences((current) => [
          ...current,
          {
            ...uploaded,
            localPreviewUrl: asset.uri,
          },
        ])
      } catch (uploadIssue: any) {
        setUploadError(uploadIssue.message || 'Failed to upload the selected reference image.')
      } finally {
        setUploadingCount((count) => Math.max(0, count - 1))
      }
    }
  }

  const removeReference = async (reference: LocalReferenceUpload) => {
    try {
      await api.deleteCreativeReference(reference.id, draftId)
      setReferences((current) => current.filter((item) => item.id !== reference.id))
    } catch (removeIssue: any) {
      setUploadError(removeIssue.message || 'Failed to remove the reference image.')
    }
  }

  const submit = async () => {
    const parsed = schema.safeParse(form)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Check the project details and try again.')
      return
    }

    if (!agreementAccepted) {
      setError('You need to confirm the deposit terms before continuing.')
      return
    }

    setLoading(true)
    setError('')

    try {
      const successDeepLink = Linking.createURL('/checkout-return?status=success')
      const cancelDeepLink = Linking.createURL('/checkout-return?status=cancelled')
      const session = await api.createCreativeDepositSession({
        ...parsed.data,
        draftId,
        referenceIds: references.map((reference) => reference.id),
        clientContext: {
          channel: 'mobile',
          successRedirectUrl: `${api.siteUrl}/mobile/creative-services-return?deep_link=${encodeURIComponent(successDeepLink)}`,
          cancelRedirectUrl: `${api.siteUrl}/mobile/creative-services-cancel?deep_link=${encodeURIComponent(cancelDeepLink)}`,
        },
      })

      await WebBrowser.openBrowserAsync(session.url)
    } catch (submitError: any) {
      setError(submitError.message || 'Could not start the deposit checkout.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Screen>
      <AppHeader
        title="Creative Services"
        subtitle="Commission design and digital work from RESILIENT."
        showBack={true}
      />

      <View style={styles.highlightCard}>
        <Text style={styles.highlightLabel}>Deposit Required</Text>
        <Text style={styles.highlightTitle}>Reserve your project with a deposit.</Text>
        <Text style={styles.highlightBody}>
          Complete the brief, attach reference images from your phone, and continue to secure checkout to book your project.
        </Text>
      </View>

      <View style={styles.noteCard}>
        <Text style={styles.noteTitle}>Graphics Portfolio</Text>
        <Text style={styles.noteBody}>
          Explore campaign boards, poster work, and visual direction before you submit your request.
        </Text>
        <Pressable style={styles.secondaryButton} onPress={() => router.push('/graphics-portfolio')}>
          <Text style={styles.secondaryButtonLabel}>View Graphics Portfolio</Text>
        </Pressable>
      </View>

      <View style={styles.noteCard}>
        <Text style={styles.noteTitle}>Web Portfolio</Text>
        <Text style={styles.noteBody}>
          Review the live Sketch programming and website portfolio before you book a web build or interactive project.
        </Text>
        <Pressable style={styles.secondaryButton} onPress={() => router.push('/web-portfolio')}>
          <Text style={styles.secondaryButtonLabel}>View Web Portfolio</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>Service Type</Text>
        <View style={styles.optionGrid}>
          {serviceTypeOptions.map((option) => (
            <Pressable
              key={option.value}
              style={[styles.serviceCard, form.serviceType === option.value ? styles.serviceCardActive : null]}
              onPress={() => setField('serviceType', option.value)}
            >
              <Text style={[styles.serviceTitle, form.serviceType === option.value ? styles.serviceTitleActive : null]}>{option.label}</Text>
              <Text style={[styles.serviceDescription, form.serviceType === option.value ? styles.serviceDescriptionActive : null]}>
                {option.description}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionLabel}>Deposit Tier</Text>
        <View style={styles.optionsWrap}>
          {depositTierOptions.map((option) => (
            <Pressable
              key={option.value}
              style={[styles.optionChip, form.depositTier === option.value ? styles.optionChipActive : null]}
              onPress={() => setField('depositTier', option.value)}
            >
              <Text style={[styles.optionLabel, form.depositTier === option.value ? styles.optionLabelActive : null]}>{option.label}</Text>
              <Text style={[styles.optionMeta, form.depositTier === option.value ? styles.optionMetaActive : null]}>{option.description}</Text>
            </Pressable>
          ))}
        </View>

        <TextInput
          value={form.fullName}
          onChangeText={(value) => setField('fullName', value)}
          placeholder="Full name"
          placeholderTextColor={COLORS.textSoft}
          style={styles.input}
        />
        <TextInput
          value={form.email}
          onChangeText={(value) => setField('email', value)}
          placeholder="Email"
          placeholderTextColor={COLORS.textSoft}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          style={styles.input}
        />
        <TextInput
          value={form.phone}
          onChangeText={(value) => setField('phone', value)}
          placeholder="Phone"
          placeholderTextColor={COLORS.textSoft}
          style={styles.input}
        />
        <TextInput
          value={form.companyName || ''}
          onChangeText={(value) => setField('companyName', value)}
          placeholder="Company"
          placeholderTextColor={COLORS.textSoft}
          style={styles.input}
        />
        <TextInput
          value={form.websiteUrl || ''}
          onChangeText={(value) => setField('websiteUrl', value)}
          placeholder="Website URL"
          placeholderTextColor={COLORS.textSoft}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
        />
        <TextInput
          value={form.instagramHandle || ''}
          onChangeText={(value) => setField('instagramHandle', value)}
          placeholder="Instagram handle"
          placeholderTextColor={COLORS.textSoft}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
        />
        <TextInput
          value={form.projectSummary}
          onChangeText={(value) => setField('projectSummary', value)}
          placeholder="Project summary"
          placeholderTextColor={COLORS.textSoft}
          style={[styles.input, styles.multilineLarge]}
          multiline
        />
        <TextInput
          value={form.projectTimeline || ''}
          onChangeText={(value) => setField('projectTimeline', value)}
          placeholder="Timeline"
          placeholderTextColor={COLORS.textSoft}
          style={styles.input}
        />
        <TextInput
          value={form.deliverables || ''}
          onChangeText={(value) => setField('deliverables', value)}
          placeholder="Deliverables"
          placeholderTextColor={COLORS.textSoft}
          style={styles.input}
        />
        <TextInput
          value={form.inspirationNotes || ''}
          onChangeText={(value) => setField('inspirationNotes', value)}
          placeholder="Inspiration notes"
          placeholderTextColor={COLORS.textSoft}
          style={[styles.input, styles.multiline]}
          multiline
        />
        <TextInput
          value={form.additionalNotes || ''}
          onChangeText={(value) => setField('additionalNotes', value)}
          placeholder="Additional notes"
          placeholderTextColor={COLORS.textSoft}
          style={[styles.input, styles.multiline]}
          multiline
        />
      </View>

      <View style={styles.card}>
        <View style={styles.referencesHeader}>
          <View style={styles.referencesCopy}>
            <Text style={styles.sectionLabel}>Reference Uploads</Text>
            <Text style={styles.referencesHelp}>Up to 6 images, max 10 MB each, JPG, PNG, or WebP.</Text>
          </View>
          <Text style={styles.uploadCount}>{references.length}/{MAX_REFERENCE_FILES}</Text>
        </View>

        <Pressable style={styles.uploadButton} onPress={() => void pickReferences()} disabled={uploadingCount > 0 || references.length >= MAX_REFERENCE_FILES}>
          <Text style={styles.uploadButtonLabel}>
            {uploadingCount > 0 ? `Uploading ${uploadingCount} file${uploadingCount === 1 ? '' : 's'}...` : 'Upload Reference Images'}
          </Text>
        </Pressable>

        {uploadError ? <Text style={styles.error}>{uploadError}</Text> : null}

        {references.map((reference) => (
          <View key={reference.id} style={styles.referenceCard}>
            <Image source={{ uri: reference.localPreviewUrl || reference.url }} style={styles.referenceImage} contentFit="cover" />
            <View style={styles.referenceCopy}>
              <Text style={styles.referenceTitle} numberOfLines={1}>{reference.originalName}</Text>
              <Text style={styles.referenceMeta}>{Math.max(1, Math.round(reference.size / 1024))} KB</Text>
            </View>
            <Pressable style={styles.referenceRemove} onPress={() => void removeReference(reference)}>
              <Text style={styles.referenceRemoveLabel}>Remove</Text>
            </Pressable>
          </View>
        ))}
      </View>

      <Pressable style={styles.termsRow} onPress={() => setAgreementAccepted((value) => !value)}>
        <View style={[styles.checkbox, agreementAccepted ? styles.checkboxActive : null]}>
          {agreementAccepted ? <Text style={styles.checkboxMark}>✓</Text> : null}
        </View>
        <Text style={styles.termsCopy}>
          I understand that before any work begins a deposit is required, it is non-refundable, and it is applied toward the final invoice.
        </Text>
      </Pressable>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable style={styles.primaryButton} onPress={() => void submit()} disabled={loading || uploadingCount > 0}>
        <Text style={styles.primaryButtonLabel}>{loading ? 'Opening Checkout...' : 'Continue To Secure Checkout'}</Text>
      </Pressable>

      <Pressable
        style={styles.cancelReturnBtn}
        onPress={() => {
          if (router.canGoBack()) router.back()
          else router.replace('/')
        }}
      >
        <Text style={styles.cancelReturnBtnText}>Cancel & Return to Store</Text>
      </Pressable>
    </Screen>
  )
}

const styles = StyleSheet.create({
  highlightCard: {
    borderRadius: 28,
    padding: 20,
    backgroundColor: 'rgba(214,171,98,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(214,171,98,0.28)',
    gap: 8,
  },
  highlightLabel: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2.2,
    textTransform: 'uppercase',
  },
  highlightTitle: {
    color: COLORS.text,
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  highlightBody: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 21,
  },
  noteCard: {
    borderRadius: 28,
    padding: 20,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  noteTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
  },
  noteBody: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 21,
  },
  card: {
    borderRadius: 28,
    padding: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  sectionLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  optionGrid: {
    gap: 10,
  },
  serviceCard: {
    borderRadius: 22,
    padding: 16,
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  serviceCardActive: {
    backgroundColor: COLORS.text,
    borderColor: COLORS.text,
  },
  serviceTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
  },
  serviceTitleActive: {
    color: '#050505',
  },
  serviceDescription: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  serviceDescriptionActive: {
    color: 'rgba(5,5,5,0.72)',
  },
  optionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  optionChip: {
    minWidth: 98,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 3,
  },
  optionChipActive: {
    backgroundColor: COLORS.text,
  },
  optionLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
  },
  optionLabelActive: {
    color: '#050505',
  },
  optionMeta: {
    color: COLORS.textSoft,
    fontSize: 11,
  },
  optionMetaActive: {
    color: 'rgba(5,5,5,0.72)',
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
  multiline: {
    minHeight: 110,
    textAlignVertical: 'top',
  },
  multilineLarge: {
    minHeight: 140,
    textAlignVertical: 'top',
  },
  referencesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    alignItems: 'flex-start',
  },
  referencesCopy: {
    flex: 1,
    gap: 4,
  },
  referencesHelp: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  uploadCount: {
    color: COLORS.textSoft,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  uploadButton: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: '#0c0c0c',
    paddingVertical: 14,
    alignItems: 'center',
  },
  uploadButtonLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },
  referenceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    padding: 12,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  referenceImage: {
    width: 58,
    height: 58,
    borderRadius: 14,
    backgroundColor: '#141414',
  },
  referenceCopy: {
    flex: 1,
    gap: 4,
  },
  referenceTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  referenceMeta: {
    color: COLORS.textSoft,
    fontSize: 12,
  },
  referenceRemove: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  referenceRemoveLabel: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: '700',
  },
  termsRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
    borderRadius: 24,
    padding: 18,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0c0c0c',
    marginTop: 2,
  },
  checkboxActive: {
    backgroundColor: COLORS.text,
    borderColor: COLORS.text,
  },
  checkboxMark: {
    color: '#050505',
    fontSize: 14,
    fontWeight: '900',
  },
  termsCopy: {
    flex: 1,
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 21,
  },
  error: {
    color: COLORS.danger,
    fontSize: 14,
    lineHeight: 20,
  },
  primaryButton: {
    borderRadius: 999,
    backgroundColor: COLORS.text,
    paddingVertical: 15,
    alignItems: 'center',
    marginBottom: 6,
  },
  primaryButtonLabel: {
    color: '#050505',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  secondaryButton: {
    borderRadius: 999,
    backgroundColor: '#0b0b0b',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryButtonLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },
  cancelReturnBtn: {
    borderRadius: 999,
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 40,
  },
  cancelReturnBtnText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
})
