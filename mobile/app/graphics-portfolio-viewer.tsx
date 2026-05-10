import { Ionicons } from '@expo/vector-icons'
import { useQuery } from '@tanstack/react-query'
import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View, ViewToken } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { api } from '@/lib/api'
import { COLORS } from '@/lib/config'

export default function GraphicsPortfolioViewerScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const { width, height } = useWindowDimensions()
  const portfolioQuery = useQuery({ queryKey: ['graphics-portfolio'], queryFn: api.fetchGraphicsPortfolio })
  const items = useMemo(() => portfolioQuery.data?.items || [], [portfolioQuery.data?.items])
  const initialIndex = useMemo(
    () => Math.max(0, items.findIndex((item) => item.id === id)),
    [id, items],
  )
  const [activeIndex, setActiveIndex] = useState(initialIndex)

  useEffect(() => {
    setActiveIndex(initialIndex)
  }, [initialIndex])

  const onViewableItemsChanged = ({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const nextIndex = viewableItems[0]?.index
    if (typeof nextIndex === 'number') {
      setActiveIndex(nextIndex)
    }
  }

  if (!items.length) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.loading}>Loading portfolio...</Text>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.chrome}>
        <Pressable style={styles.closeButton} onPress={() => router.back()}>
          <Ionicons name="close" size={20} color={COLORS.text} />
        </Pressable>
        <Text style={styles.counter}>{activeIndex + 1} / {items.length}</Text>
      </View>

      <FlatList
        data={items}
        horizontal
        pagingEnabled
        initialScrollIndex={initialIndex}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ itemVisiblePercentThreshold: 55 }}
        renderItem={({ item }) => (
          <View style={[styles.page, { width, minHeight: height - 160 }]}>
            <View style={styles.imageShell}>
              <Image source={{ uri: item.imageUrl }} style={styles.image} contentFit="contain" transition={200} />
            </View>
            <View style={styles.caption}>
              <Text style={styles.meta}>{item.client} | {item.year}</Text>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.body}>{item.description}</Text>
            </View>
          </View>
        )}
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  chrome: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 8,
  },
  closeButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counter: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  loading: {
    color: COLORS.textMuted,
    fontSize: 15,
    textAlign: 'center',
    marginTop: 40,
  },
  page: {
    paddingHorizontal: 18,
    paddingBottom: 28,
    gap: 18,
  },
  imageShell: {
    flex: 1,
    minHeight: 320,
    borderRadius: 30,
    backgroundColor: '#111113',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 14,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
    backgroundColor: '#0b0b0b',
    borderRadius: 22,
  },
  caption: {
    gap: 8,
  },
  meta: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    color: COLORS.text,
    fontSize: 24,
    lineHeight: 27,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  body: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 21,
  },
})
