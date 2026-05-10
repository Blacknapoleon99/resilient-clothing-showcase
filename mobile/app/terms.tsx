import * as Linking from 'expo-linking'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { AppHeader } from '@/components/app-header'
import { Screen } from '@/components/screen'
import { COLORS } from '@/lib/config'

const sections = [
  {
    title: 'Products And Pricing',
    body: 'All prices are shown in USD and may change without notice. RESILIENT may limit quantities, refuse orders, or correct pricing and listing issues when necessary.',
  },
  {
    title: 'Orders And Payment',
    body: 'Orders are only confirmed after successful payment processing through Stripe. RESILIENT may cancel orders affected by fraud, stock issues, or payment problems.',
  },
  {
    title: 'Shipping',
    body: 'Shipping windows are estimates, not guarantees. Checkout is only available for supported destinations, and customers are responsible for providing a correct address.',
  },
  {
    title: 'Returns And Refunds',
    body: 'Returns are reviewed manually. Approved refunds are issued back through Stripe to the original payment method, subject to bank and network timing.',
  },
  {
    title: 'Accounts',
    body: 'You are responsible for maintaining the confidentiality of your account and for activity that takes place under it. Accounts that violate store terms may be terminated.',
  },
  {
    title: 'Intellectual Property And Liability',
    body: 'RESILIENT branding, imagery, and content remain protected property. To the fullest extent permitted by law, liability is limited to the amount paid for the product in dispute.',
  },
]

export default function TermsScreen() {
  return (
    <Screen>
      <AppHeader title="Terms Of Service" subtitle="The main store, shipping, returns, and account rules for the RESILIENT app." />

      <View style={styles.card}>
        <Text style={styles.updated}>Last updated: March 29, 2026</Text>
        {sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <Text style={styles.sectionBody}>{section.body}</Text>
          </View>
        ))}
      </View>

      <Pressable style={styles.contactCard} onPress={() => Linking.openURL('mailto:support@example.com')}>
        <Text style={styles.contactTitle}>Questions About The Terms?</Text>
        <Text style={styles.contactBody}>Email support@example.com if you need clarification before placing an order.</Text>
      </Pressable>
    </Screen>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 28,
    padding: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 16,
  },
  updated: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  section: {
    gap: 6,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  sectionBody: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 21,
  },
  contactCard: {
    borderRadius: 24,
    padding: 18,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  contactTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  contactBody: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
})
