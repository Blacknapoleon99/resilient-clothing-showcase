import { Ionicons } from '@expo/vector-icons'
import { Tabs } from 'expo-router'
import { useEffect } from 'react'
import { Platform, StyleSheet, Text, View } from 'react-native'
import { COLORS } from '@/lib/config'
import { triggerSelectionFeedback, warmFeedbackAudio } from '@/lib/feedback'
import { useAppState } from '@/providers/app-provider'

function TabIcon({
  name,
  color,
  badgeCount,
}: {
  name: keyof typeof Ionicons.glyphMap
  color: string
  badgeCount?: number
}) {
  return (
    <View style={styles.iconWrap}>
      <Ionicons name={name} size={21} color={color} />
      {badgeCount && badgeCount > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badgeCount > 9 ? '9+' : badgeCount}</Text>
        </View>
      ) : null}
    </View>
  )
}

function TabBarBackground() {
  return (
    <View
      style={[
        StyleSheet.absoluteFillObject,
        {
          backgroundColor: '#09090b',
        },
      ]}
    />
  )
}

export default function TabLayout() {
  const { cart, isNavbarVisible } = useAppState()
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  useEffect(() => {
    void warmFeedbackAudio()
  }, [])

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.text,
        tabBarInactiveTintColor: COLORS.textSoft,
        tabBarBackground: TabBarBackground,
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: '#09090b',
          borderTopColor: 'rgba(255, 255, 255, 0.12)',
          borderTopWidth: StyleSheet.hairlineWidth,
          height: Platform.OS === 'ios' ? 88 : 68,
          paddingTop: 8,
          paddingBottom: Platform.OS === 'ios' ? 24 : 8,
          elevation: 10,
          transform: [{ translateY: isNavbarVisible ? 0 : 120 }],
        },
        tabBarItemStyle: {
          paddingTop: 2,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '700',
          letterSpacing: 0.2,
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name={focused ? 'home' : 'home-outline'} color={color} />
          ),
        }}
        listeners={{
          tabPress: () => {
            void triggerSelectionFeedback()
          },
        }}
      />
      <Tabs.Screen
        name="vintage"
        options={{
          title: 'Vintage',
          tabBarActiveTintColor: COLORS.gold,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              name={focused ? 'flame' : 'flame-outline'}
              color={focused ? COLORS.gold : color}
            />
          ),
        }}
        listeners={{
          tabPress: () => {
            void triggerSelectionFeedback()
          },
        }}
      />
      <Tabs.Screen
        name="shop"
        options={{
          title: 'Shop',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              name={focused ? 'bag' : 'bag-outline'}
              color={color}
              badgeCount={cartCount}
            />
          ),
        }}
        listeners={{
          tabPress: () => {
            void triggerSelectionFeedback()
          },
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name={focused ? 'receipt' : 'receipt-outline'} color={color} />
          ),
        }}
        listeners={{
          tabPress: () => {
            void triggerSelectionFeedback()
          },
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Account',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name={focused ? 'person' : 'person-outline'} color={color} />
          ),
        }}
        listeners={{
          tabPress: () => {
            void triggerSelectionFeedback()
          },
        }}
      />
      <Tabs.Screen name="services" options={{ href: null }} />
      <Tabs.Screen name="wishlist" options={{ href: null }} />
    </Tabs>
  )
}

const styles = StyleSheet.create({
  solidTint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(10, 10, 13, 0.88)',
  },
  iconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 24,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: COLORS.gold,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#0a0a0c',
    fontSize: 9,
    fontWeight: '900',
    textAlign: 'center',
  },
})
