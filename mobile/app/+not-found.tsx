import { Redirect, usePathname } from 'expo-router'

export default function NotFoundScreen() {
  const pathname = usePathname()
  const normalizedPath = pathname.toLowerCase()

  if (normalizedPath.includes('login') || normalizedPath.includes('register') || normalizedPath.includes('signin')) {
    return <Redirect href="/account" />
  }

  return <Redirect href="/" />
}
