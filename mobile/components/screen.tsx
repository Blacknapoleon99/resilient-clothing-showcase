import type { PropsWithChildren } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { Edge, SafeAreaView } from 'react-native-safe-area-context'
import { COLORS } from '@/lib/config'

type ScreenProps = PropsWithChildren<{
  scroll?: boolean
  contentContainerStyle?: object
  style?: object
  edges?: Edge[]
}>

export function Screen({ children, scroll = true, contentContainerStyle, style, edges }: ScreenProps) {
  const content = scroll ? (
    <ScrollView
      style={styles.fill}
      contentContainerStyle={[styles.content, contentContainerStyle]}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.content, styles.fill, contentContainerStyle]}>{children}</View>
  )

  return <SafeAreaView edges={edges} style={[styles.safe, style]}>{content}</SafeAreaView>
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  fill: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 16,
  },
})
