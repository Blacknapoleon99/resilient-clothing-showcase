import * as SecureStore from 'expo-secure-store'

export async function getStoredJson<T>(key: string): Promise<T | null> {
  const raw = await SecureStore.getItemAsync(key)
  if (!raw) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export async function setStoredJson(key: string, value: unknown) {
  await SecureStore.setItemAsync(key, JSON.stringify(value))
}

export async function removeStoredValue(key: string) {
  await SecureStore.deleteItemAsync(key)
}
