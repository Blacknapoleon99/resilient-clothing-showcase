import { useIsFocused } from '@react-navigation/native'
import { useEffect } from 'react'
import { StyleSheet } from 'react-native'
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'

type PageTurnSceneProps = {
  children: React.ReactNode
}

export function PageTurnScene({ children }: PageTurnSceneProps) {
  const isFocused = useIsFocused()
  const progress = useSharedValue(isFocused ? 1 : 0)

  useEffect(() => {
    progress.value = withTiming(isFocused ? 1 : 0, {
      duration: isFocused ? 260 : 180,
      easing: isFocused
        ? Easing.bezier(0.2, 0.95, 0.2, 1)
        : Easing.out(Easing.quad),
    })
  }, [isFocused, progress])

  const sceneStyle = useAnimatedStyle(() => {
    const hidden = 1 - progress.value

    return {
      opacity: interpolate(progress.value, [0, 1], [0.82, 1]),
      transform: [
        { translateY: interpolate(hidden, [0, 1], [0, 8]) },
        { scale: interpolate(hidden, [0, 1], [1, 0.992]) },
      ],
    }
  })

  return (
    <Animated.View style={[styles.container, sceneStyle]}>{children}</Animated.View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
})
