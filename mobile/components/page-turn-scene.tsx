import { StyleSheet, View } from 'react-native'

type PageTurnSceneProps = {
  children: React.ReactNode
}

export function PageTurnScene({ children }: PageTurnSceneProps) {
  return <View style={styles.container}>{children}</View>
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
})
