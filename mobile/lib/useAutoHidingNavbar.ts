import { useCallback, useEffect, useRef } from 'react'
import { LayoutAnimation, Platform, UIManager, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'
import { useAppState } from '@/providers/app-provider'

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true)
}

export function useAutoHidingNavbar() {
  const { isNavbarVisible, setNavbarVisible } = useAppState()
  const lastScrollY = useRef(0)

  // Ensure navbar is visible whenever a screen using this hook mounts
  useEffect(() => {
    setNavbarVisible(true)
  }, [setNavbarVisible])

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const currentY = event.nativeEvent.contentOffset.y

      // When near top (or pulling down to refresh), always restore navbars
      if (currentY <= 15) {
        if (!isNavbarVisible) {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut)
          setNavbarVisible(true)
        }
        lastScrollY.current = currentY
        return
      }

      const diff = currentY - lastScrollY.current

      // Scrolled down by more than 8px -> smoothly hide navbar for immersive view
      if (diff > 8 && isNavbarVisible) {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut)
        setNavbarVisible(false)
      }
      // Any upward movement by more than 8px -> immediately reveal navbar smoothly
      else if (diff < -8 && !isNavbarVisible) {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut)
        setNavbarVisible(true)
      }

      lastScrollY.current = currentY
    },
    [isNavbarVisible, setNavbarVisible],
  )

  return {
    isNavbarVisible,
    setNavbarVisible,
    onScroll,
  }
}
