import { Image } from 'expo-image'
import type { ImageStyle, StyleProp } from 'react-native'
import { SITE_BASE } from '@/lib/config'

const resilientMarkSource = require('../assets/images/logo-mark-transparent.png')

export function BrandWordmark({
  width = 300,
  height = 40,
  style,
}: {
  width?: number
  height?: number
  style?: StyleProp<ImageStyle>
}) {
  return (
    <Image
      source={{ uri: `${SITE_BASE}/logo-text.png` }}
      style={[{ width, height }, style]}
      contentFit="contain"
      transition={120}
    />
  )
}

export function BrandMark({
  width = 44,
  height = 44,
  style,
}: {
  width?: number
  height?: number
  style?: StyleProp<ImageStyle>
}) {
  return (
    <Image
      source={resilientMarkSource}
      style={[{ width, height }, style]}
      contentFit="contain"
      transition={120}
    />
  )
}
