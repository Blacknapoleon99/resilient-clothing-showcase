import { BottomSheetModalProvider } from '@gorhom/bottom-sheet'
import { DarkTheme, ThemeProvider } from '@react-navigation/native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Stack, usePathname, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect, useState } from 'react'
import 'react-native-reanimated'
import { ActivityIndicator, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { COLORS } from '@/lib/config'
import { AppProvider, useAppState } from '@/providers/app-provider'

SplashScreen.preventAutoHideAsync().catch(() => {})

const queryClient = new QueryClient()

function RootNavigator() {
  const { ready, onboardingCompleted } = useAppState()
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync().catch(() => {})
    }
  }, [ready])

  useEffect(() => {
    if (!ready) return

    const onboardingAllowed = pathname === '/onboarding' || pathname === '/privacy' || pathname === '/terms'

    if (!onboardingCompleted && !onboardingAllowed) {
      router.replace('/onboarding')
      return
    }

    if (onboardingCompleted && pathname === '/onboarding') {
      router.replace('/')
    }
  }, [onboardingCompleted, pathname, ready, router])

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={COLORS.text} />
      </View>
    )
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: COLORS.background },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="product/[id]" />
      <Stack.Screen name="cart" options={{ presentation: 'modal' }} />
      <Stack.Screen name="graphics-portfolio" />
      <Stack.Screen name="graphics-portfolio-viewer" options={{ presentation: 'fullScreenModal' }} />
      <Stack.Screen name="vintage-tees" />
      <Stack.Screen name="web-portfolio" />
      <Stack.Screen name="creative-services" />
      <Stack.Screen name="order/[id]" />
      <Stack.Screen name="returns" />
      <Stack.Screen name="track-order" />
      <Stack.Screen name="checkout-return" />
      <Stack.Screen name="support" />
      <Stack.Screen name="support-chat" />
      <Stack.Screen name="support-chat/[id]" />
      <Stack.Screen name="support-inbox" />
      <Stack.Screen name="support-inbox/[id]" />
      <Stack.Screen name="privacy" />
      <Stack.Screen name="terms" />
      <Stack.Screen name="settings" />
    </Stack>
  )
}

export default function RootLayout() {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) return null

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AppProvider>
            <ThemeProvider value={DarkTheme}>
              <BottomSheetModalProvider>
                <RootNavigator />
                <StatusBar style="light" />
              </BottomSheetModalProvider>
            </ThemeProvider>
          </AppProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
