import { useMutation, useQuery } from '@tanstack/react-query'
import * as Linking from 'expo-linking'
import { router } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { AppHeader } from '@/components/app-header'
import { Screen } from '@/components/screen'
import { api } from '@/lib/api'
import { COLORS } from '@/lib/config'
import { useAppState } from '@/providers/app-provider'

const SHIPPING_COUNTRY_PRESETS = ['US', 'CA', 'GB', 'AU']

export default function CartScreen() {
  const { cart, session, updateCartQuantity, removeFromCart, countryPreference, setCountryPreference } = useAppState()
  const [customerEmail, setCustomerEmail] = useState(session?.user.email || '')
  const [shippingCountry, setShippingCountry] = useState(countryPreference)
  const [shippingAddress, setShippingAddress] = useState({
    name: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postalCode: '',
  })
  const [selectedShippingRateId, setSelectedShippingRateId] = useState('')
  const [customerNote, setCustomerNote] = useState('')
  const [discountCode, setDiscountCode] = useState('')
  const [appliedDiscountCode, setAppliedDiscountCode] = useState('')
  const [discountMessage, setDiscountMessage] = useState('')
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')

  const shippingQuery = useQuery({
    queryKey: ['shipping-quote', shippingCountry],
    queryFn: () => api.fetchShippingQuote(shippingCountry),
    enabled: cart.length > 0 && shippingCountry.trim().length === 2,
  })

  const subtotal = useMemo(() => cart.reduce((sum, item) => sum + item.price * item.quantity, 0), [cart])
  const discountMutation = useMutation({
    mutationFn: () => api.validateDiscount(discountCode.trim(), Math.round(subtotal * 100)),
    onSuccess: (result) => {
      setAppliedDiscountCode(result.code)
      setDiscountMessage(result.description)
    },
  })

  useEffect(() => {
    const nextRate = shippingQuery.data?.rates?.[0]?.id || ''
    if (!shippingQuery.data?.rates?.some((rate) => rate.id === selectedShippingRateId)) {
      setSelectedShippingRateId(nextRate)
    }
  }, [selectedShippingRateId, shippingQuery.data?.rates])

  useEffect(() => {
    if (session?.user.email) {
      setCustomerEmail(session.user.email)
    }
  }, [session?.user.email])

  useEffect(() => {
    setShippingCountry(countryPreference)
  }, [countryPreference])

  useEffect(() => {
    if (appliedDiscountCode && appliedDiscountCode !== discountCode.trim().toUpperCase()) {
      setAppliedDiscountCode('')
      setDiscountMessage('')
      discountMutation.reset()
    }
  }, [appliedDiscountCode, discountCode, discountMutation])

  const selectedRate = shippingQuery.data?.rates?.find((rate) => rate.id === selectedShippingRateId)
  const shippingTotal = selectedRate ? selectedRate.priceCents / 100 : 0
  const discountTotal = discountMutation.data?.discountAmount ? discountMutation.data.discountAmount / 100 : 0
  const total = Math.max(0, subtotal + shippingTotal - discountTotal)
  const normalizedEmail = customerEmail.trim().toLowerCase()
  const hasValidEmail = /\S+@\S+\.\S+/.test(normalizedEmail)
  const hasCompleteShippingAddress = Boolean(
    shippingAddress.name.trim()
      && shippingAddress.line1.trim()
      && shippingAddress.city.trim()
      && shippingAddress.state.trim()
      && shippingAddress.postalCode.trim(),
  )
  const canCheckout = Boolean(
    selectedShippingRateId
      && cart.length > 0
      && hasValidEmail
      && shippingCountry.trim().length === 2
      && hasCompleteShippingAddress,
  )

  const updateShippingAddress = (key: keyof typeof shippingAddress, value: string) => {
    setShippingAddress((current) => ({ ...current, [key]: value }))
    if (checkoutError) setCheckoutError('')
  }

  const startCheckout = async () => {
    if (!canCheckout) {
      setCheckoutError('Add a valid email, full shipping address, supported country, and shipping option before checkout.')
      return
    }

    setCheckoutLoading(true)
    setCheckoutError('')
    try {
      const successDeepLink = Linking.createURL('/checkout-return?status=success&session_id={CHECKOUT_SESSION_ID}')
      const cancelDeepLink = Linking.createURL('/checkout-return?status=cancelled')
      const sessionData = await api.createCheckoutSession(session?.accessToken || null, {
        items: cart,
        customerEmail: normalizedEmail,
        customerNote: customerNote.trim() || undefined,
        shippingRateId: selectedShippingRateId,
        shippingCountry,
        shippingAddress: {
          name: shippingAddress.name.trim(),
          phone: shippingAddress.phone.trim() || undefined,
          line1: shippingAddress.line1.trim(),
          line2: shippingAddress.line2.trim() || undefined,
          city: shippingAddress.city.trim(),
          state: shippingAddress.state.trim(),
          postalCode: shippingAddress.postalCode.trim(),
          country: shippingCountry.trim().toUpperCase(),
        },
        discountCode: appliedDiscountCode || undefined,
        clientContext: {
          channel: 'mobile',
          successRedirectUrl: `${api.siteUrl}/mobile/checkout-return?deep_link=${encodeURIComponent(successDeepLink)}`,
          cancelRedirectUrl: `${api.siteUrl}/mobile/checkout-cancel?deep_link=${encodeURIComponent(cancelDeepLink)}`,
        },
      })

      await WebBrowser.openBrowserAsync(sessionData.url)
    } catch (error: any) {
      setCheckoutError(error.message || 'Could not start checkout.')
    } finally {
      setCheckoutLoading(false)
    }
  }

  return (
    <Screen>
      <AppHeader title="Cart" subtitle="Review your bag, confirm contact details, and continue to secure checkout." showBack={true} />

      {cart.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.itemName}>Your bag is empty.</Text>
          <Text style={styles.meta}>Add something from Shop to begin checkout.</Text>
          <Pressable style={styles.secondaryButton} onPress={() => router.push('/shop')}>
            <Text style={styles.secondaryButtonLabel}>Back To Shop</Text>
          </Pressable>
        </View>
      ) : null}

      {cart.map((item) => {
        const key = `${item.id}:${item.variantId || 'base'}`
        return (
          <View key={key} style={styles.card}>
            <Text style={styles.itemName}>{item.name}</Text>
            <Text style={styles.meta}>{item.color || 'Base'} | {item.size || 'One size'}</Text>
            <Text style={styles.meta}>${item.price.toFixed(2)} x {item.quantity}</Text>
            <View style={styles.row}>
              <Pressable style={styles.smallButton} onPress={() => void updateCartQuantity(key, item.quantity - 1)}>
                <Text style={styles.smallButtonLabel}>-</Text>
              </Pressable>
              <Pressable style={styles.smallButton} onPress={() => void updateCartQuantity(key, item.quantity + 1)}>
                <Text style={styles.smallButtonLabel}>+</Text>
              </Pressable>
              <Pressable style={styles.smallButton} onPress={() => void removeFromCart(key)}>
                <Text style={styles.smallButtonLabel}>Remove</Text>
              </Pressable>
            </View>
          </View>
        )
      })}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Checkout Contact</Text>
        <Text style={styles.meta}>
          {session?.user
            ? 'Order receipts and checkout confirmation will go to your account email.'
            : 'Add an email so checkout receipts and order updates can reach you.'}
        </Text>
        <TextInput
          value={customerEmail}
          onChangeText={(value) => {
            setCustomerEmail(value)
            if (checkoutError) setCheckoutError('')
          }}
          placeholder="Email address"
          placeholderTextColor={COLORS.textSoft}
          style={styles.input}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        {!hasValidEmail && customerEmail.trim().length > 0 ? (
          <Text style={styles.error}>Enter a valid email before checkout.</Text>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Shipping</Text>
        <Text style={styles.meta}>Enter the destination exactly as it should appear on the label.</Text>
        <TextInput
          value={shippingAddress.name}
          onChangeText={(value) => updateShippingAddress('name', value)}
          placeholder="Full name"
          placeholderTextColor={COLORS.textSoft}
          style={styles.input}
          autoCapitalize="words"
        />
        <TextInput
          value={shippingAddress.phone}
          onChangeText={(value) => updateShippingAddress('phone', value)}
          placeholder="Phone (optional)"
          placeholderTextColor={COLORS.textSoft}
          style={styles.input}
          keyboardType="phone-pad"
        />
        <TextInput
          value={shippingAddress.line1}
          onChangeText={(value) => updateShippingAddress('line1', value)}
          placeholder="Address line 1"
          placeholderTextColor={COLORS.textSoft}
          style={styles.input}
          autoCapitalize="words"
        />
        <TextInput
          value={shippingAddress.line2}
          onChangeText={(value) => updateShippingAddress('line2', value)}
          placeholder="Apartment, suite, etc. (optional)"
          placeholderTextColor={COLORS.textSoft}
          style={styles.input}
          autoCapitalize="words"
        />
        <View style={styles.addressRow}>
          <TextInput
            value={shippingAddress.city}
            onChangeText={(value) => updateShippingAddress('city', value)}
            placeholder="City"
            placeholderTextColor={COLORS.textSoft}
            style={[styles.input, styles.addressInput]}
            autoCapitalize="words"
          />
          <TextInput
            value={shippingAddress.state}
            onChangeText={(value) => updateShippingAddress('state', value.toUpperCase())}
            placeholder="State"
            placeholderTextColor={COLORS.textSoft}
            style={[styles.input, styles.stateInput]}
            autoCapitalize="characters"
            maxLength={3}
          />
        </View>
        <TextInput
          value={shippingAddress.postalCode}
          onChangeText={(value) => updateShippingAddress('postalCode', value.toUpperCase())}
          placeholder="ZIP / postal code"
          placeholderTextColor={COLORS.textSoft}
          style={styles.input}
          autoCapitalize="characters"
        />
        <Text style={styles.meta}>Use a two-letter country code, for example US.</Text>
        <View style={styles.presetRow}>
          {SHIPPING_COUNTRY_PRESETS.map((country) => (
            <Pressable
              key={country}
              style={[styles.presetChip, shippingCountry === country ? styles.presetChipActive : null]}
              onPress={() => {
                setShippingCountry(country)
                void setCountryPreference(country)
                if (checkoutError) setCheckoutError('')
              }}
            >
              <Text style={[styles.presetChipLabel, shippingCountry === country ? styles.presetChipLabelActive : null]}>{country}</Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          value={shippingCountry}
          onChangeText={(value) => {
            const nextValue = value.toUpperCase()
            setShippingCountry(nextValue)
            if (nextValue.length === 2) {
              void setCountryPreference(nextValue)
            }
            if (checkoutError) setCheckoutError('')
          }}
          placeholder="Shipping country code"
          placeholderTextColor={COLORS.textSoft}
          style={styles.input}
          autoCapitalize="characters"
          maxLength={2}
        />
        <TextInput
          value={customerNote}
          onChangeText={setCustomerNote}
          placeholder="Order note (optional)"
          placeholderTextColor={COLORS.textSoft}
          style={styles.input}
        />
        {shippingQuery.error ? <Text style={styles.error}>{(shippingQuery.error as Error).message}</Text> : null}
        {shippingQuery.isLoading ? <Text style={styles.meta}>Checking shipping options...</Text> : null}
        {(shippingQuery.data?.rates || []).map((rate) => (
          <Pressable
            key={rate.id}
            style={[styles.rate, selectedShippingRateId === rate.id ? styles.rateActive : null]}
            onPress={() => setSelectedShippingRateId(rate.id)}
          >
            <View style={styles.rateRow}>
              <Text style={styles.rateTitle}>{rate.displayName}</Text>
              <Text style={styles.meta}>${(rate.priceCents / 100).toFixed(2)}</Text>
            </View>
            <Text style={styles.meta}>
              {rate.minDays && rate.maxDays ? `${rate.minDays}-${rate.maxDays} business days` : 'Available shipping option'}
            </Text>
          </Pressable>
        ))}
        {!shippingQuery.isLoading && !(shippingQuery.data?.rates || []).length ? (
          <Text style={styles.error}>Shipping options are not available for that country code yet.</Text>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Discount</Text>
        <View style={styles.discountRow}>
          <TextInput
            value={discountCode}
            onChangeText={setDiscountCode}
            placeholder="Promo code"
            placeholderTextColor={COLORS.textSoft}
            style={[styles.input, styles.discountInput]}
            autoCapitalize="characters"
          />
          <Pressable
            style={styles.applyButton}
            onPress={() => discountMutation.mutate()}
            disabled={!discountCode.trim() || discountMutation.isPending}
          >
            <Text style={styles.applyButtonLabel}>{discountMutation.isPending ? 'Checking...' : 'Apply'}</Text>
          </Pressable>
        </View>
        {discountMessage ? <Text style={styles.success}>Applied: {discountMessage}</Text> : null}
        {discountMutation.error ? <Text style={styles.error}>{(discountMutation.error as Error).message}</Text> : null}
      </View>

      <View style={styles.totalCard}>
        <Text style={styles.sectionTitle}>Order Summary</Text>
        <Text style={styles.meta}>{cart.reduce((sum, item) => sum + item.quantity, 0)} item{cart.reduce((sum, item) => sum + item.quantity, 0) === 1 ? '' : 's'} in bag</Text>
        <Text style={styles.meta}>Subtotal ${subtotal.toFixed(2)}</Text>
        <Text style={styles.meta}>Shipping ${shippingTotal.toFixed(2)}</Text>
        {discountTotal > 0 ? <Text style={styles.success}>Discount -${discountTotal.toFixed(2)}</Text> : null}
        <Text style={styles.total}>Total ${total.toFixed(2)}</Text>
        <Text style={styles.meta}>Secure checkout opens in your browser and returns to the app when you are done.</Text>
        {checkoutError ? <Text style={styles.error}>{checkoutError}</Text> : null}
        <Pressable style={[styles.checkoutButton, !canCheckout ? styles.checkoutButtonDisabled : null]} onPress={() => void startCheckout()} disabled={!canCheckout || checkoutLoading}>
          <Text style={styles.checkoutButtonLabel}>{checkoutLoading ? 'Opening Checkout...' : 'Continue To Checkout'}</Text>
        </Pressable>
        <Pressable style={styles.supportButton} onPress={() => router.push('/support')}>
          <Text style={styles.supportButtonLabel}>Need Help Before Checkout?</Text>
        </Pressable>
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  title: {
    color: COLORS.text,
    fontSize: 32,
    lineHeight: 34,
    fontWeight: '900',
    letterSpacing: -1.2,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  card: {
    borderRadius: 24,
    padding: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  totalCard: {
    borderRadius: 28,
    padding: 20,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    gap: 8,
  },
  itemName: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  meta: {
    color: COLORS.textMuted,
    fontSize: 14,
  },
  success: {
    color: COLORS.success,
    fontSize: 14,
  },
  error: {
    color: COLORS.danger,
    fontSize: 14,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  smallButton: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  smallButtonLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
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
  rate: {
    borderRadius: 18,
    padding: 14,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  rateActive: {
    borderColor: COLORS.gold,
    backgroundColor: 'rgba(214,171,98,0.12)',
  },
  rateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  rateTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  discountRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  addressRow: {
    flexDirection: 'row',
    gap: 10,
  },
  addressInput: {
    flex: 1,
  },
  stateInput: {
    width: 92,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  presetChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.cardAlt,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  presetChipActive: {
    borderColor: COLORS.gold,
    backgroundColor: 'rgba(214,171,98,0.14)',
  },
  presetChipLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  presetChipLabelActive: {
    color: COLORS.gold,
  },
  discountInput: {
    flex: 1,
  },
  applyButton: {
    borderRadius: 16,
    backgroundColor: COLORS.text,
    paddingHorizontal: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyButtonLabel: {
    color: '#050505',
    fontSize: 13,
    fontWeight: '800',
  },
  total: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: '900',
  },
  checkoutButton: {
    borderRadius: 999,
    backgroundColor: COLORS.text,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  checkoutButtonDisabled: {
    opacity: 0.45,
  },
  checkoutButtonLabel: {
    color: '#050505',
    fontSize: 14,
    fontWeight: '800',
  },
  supportButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: '#0d0d0e',
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  supportButtonLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryButton: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 4,
  },
  secondaryButtonLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
})
