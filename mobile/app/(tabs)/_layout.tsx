import { BlurView } from 'expo-blur'
import { Ionicons } from '@expo/vector-icons'
import { Tabs } from 'expo-router'
import { useEffect } from 'react'
import { Platform, StyleSheet, View } from 'react-native'
import { COLORS } from '@/lib/config'
import { triggerSelectionFeedback, warmFeedbackAudio } from '@/lib/feedback'

function TabIcon({
  name,
  color,
}: {
  name: keyof typeof Ionicons.glyphMap
  color: string
}) {
  return <Ionicons name={name} size={20} color={color} />
}

function TabBarBackground() {
  return (
    <BlurView
      intensity={Platform.OS === 'ios' ? 42 : 18}
      tint="dark"
      style={styles.blur}
    >
      <View style={styles.blurTint} />
    </BlurView>
  )
}

export default function TabLayout() {
  useEffect(() => {
    void warmFeedbackAudio()
  }, [])

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.text,
        tabBarInactiveTintColor: COLORS.textSoft,
        tabBarBackground: () => <TabBarBackground />,
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: 'transparent',
          borderTopColor: COLORS.hairline,
          height: 88,
          paddingTop: 10,
          paddingBottom: 20,
          elevation: 0,
        },
        tabBarItemStyle: {
          paddingTop: 2,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          letterSpacing: 0.15,
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => <TabIcon name={focused ? 'home' : 'home-outline'} color={color} />,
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
          tabBarIcon: ({ color, focused }) => <TabIcon name={focused ? 'bag' : 'bag-outline'} color={color} />,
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
          tabBarIcon: ({ color, focused }) => <TabIcon name={focused ? 'receipt' : 'receipt-outline'} color={color} />,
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
          tabBarIcon: ({ color, focused }) => <TabIcon name={focused ? 'person' : 'person-outline'} color={color} />,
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
  blur: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  blurTint: {
    flex: 1,
    backgroundColor: 'rgba(9, 9, 10, 0.72)',
  },
})
