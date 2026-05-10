import { useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Easing, StyleSheet, Text, View } from 'react-native'
import { COLORS } from '@/lib/config'

export function MarqueeBanner({ message }: { message: string }) {
  const translateX = useRef(new Animated.Value(0)).current
  const [contentWidth, setContentWidth] = useState(0)
  const [containerWidth, setContainerWidth] = useState(0)
  const repeatedMessage = useMemo(() => `${message}   •   ${message}   •   ${message}`, [message])

  useEffect(() => {
    if (!contentWidth || !containerWidth) return

    translateX.stopAnimation()
    translateX.setValue(-contentWidth)

    const animation = Animated.loop(
      Animated.timing(translateX, {
        toValue: containerWidth,
        duration: 24000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    )

    animation.start()
    return () => animation.stop()
  }, [containerWidth, contentWidth, translateX])

  if (!message.trim()) {
    return null
  }

  return (
    <View style={styles.shell} onLayout={(event) => setContainerWidth(event.nativeEvent.layout.width)}>
      <Animated.View style={[styles.track, { transform: [{ translateX }] }]}>
        <Text style={styles.message} onLayout={(event) => setContentWidth(event.nativeEvent.layout.width)}>
          {repeatedMessage}
        </Text>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  shell: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    backgroundColor: '#0b0b0c',
    overflow: 'hidden',
    paddingVertical: 9,
  },
  track: {
    paddingHorizontal: 18,
  },
  message: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
})
