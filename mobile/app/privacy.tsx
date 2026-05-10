import * as Linking from 'expo-linking'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { AppHeader } from '@/components/app-header'
import { Screen } from '@/components/screen'
import { COLORS } from '@/lib/config'

const sections = [
  {
    title: '1. Information We Collect',
    body: 'When you shop or create an account, RESILIENT may collect your name, email, shipping details, phone number, account credentials, and order-related activity.',
  },
  {
    title: '2. How We Use It',
    body: 'Your information is used to process orders, send shipping and order updates, answer support requests, improve the storefront, and protect against fraud and abuse.',
  },
  {
    title: '3. Third-Party Services',
    body: 'Payments are processed by Stripe, email delivery uses Resend, and Cloudflare powers hosting and security. Those services also maintain their own policies.',
  },
  {
    title: '4. Cookies And Retention',
    body: 'Essential cookies keep the storefront secure and functional. Order and account data are retained as long as needed for fulfillment, legal compliance, and support.',
  },
  {
    title: '5. Your Rights',
    body: 'Depending on your location, you may be able to request access, correction, deletion, or portability of your data, and opt out of marketing communication.',
  },
  {
    title: '6. Security',
    body: 'RESILIENT uses technical and organizational safeguards to protect customer data. Payment transactions are handled through secure encrypted checkout flows.',
  },
]

export default function PrivacyScreen() {
  return (
    <Screen>
      <AppHeader title="Privacy Policy" subtitle="How RESILIENT handles customer, account, and order data." />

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
        <Text style={styles.contactTitle}>Questions About Privacy?</Text>
        <Text style={styles.contactBody}>Email support@example.com for access, correction, or policy questions.</Text>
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
