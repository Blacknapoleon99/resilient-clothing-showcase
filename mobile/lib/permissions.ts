import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import * as TrackingTransparency from 'expo-tracking-transparency'
import { Platform } from 'react-native'
import type { PermissionPreference } from './types'

function buildUnavailablePreference(source?: PermissionPreference['source']): PermissionPreference {
  return {
    status: 'unavailable',
    canAskAgain: false,
    source,
    updatedAt: new Date().toISOString(),
  }
}

function mapPermissionResponse(input: {
  status?: string
  canAskAgain?: boolean
  expires?: string | number
}, source?: PermissionPreference['source']): PermissionPreference {
  const status = input.status === 'granted' || input.status === 'denied' || input.status === 'undetermined'
    ? input.status
    : 'unavailable'

  return {
    status,
    canAskAgain: Boolean(input.canAskAgain),
    expires: input.expires != null ? String(input.expires) : undefined,
    source,
    updatedAt: new Date().toISOString(),
  }
}

function isExpoGo() {
  return Constants.appOwnership === 'expo'
}

export async function getNotificationPermissionPreference(): Promise<PermissionPreference> {
  try {
    const permission = await Notifications.getPermissionsAsync()
    return mapPermissionResponse(permission, isExpoGo() ? 'expo-go' : 'system')
  } catch {
    return buildUnavailablePreference(isExpoGo() ? 'expo-go' : 'system')
  }
}

export async function requestNotificationPermissionPreference(): Promise<PermissionPreference> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.DEFAULT,
      }).catch(() => {})
    }

    const permission = await Notifications.requestPermissionsAsync()
    return mapPermissionResponse(permission, isExpoGo() ? 'expo-go' : 'system')
  } catch {
    return buildUnavailablePreference(isExpoGo() ? 'expo-go' : 'system')
  }
}

export async function getTrackingPermissionPreference(): Promise<PermissionPreference> {
  try {
    const available = await TrackingTransparency.isAvailable()
    if (!available) {
      return buildUnavailablePreference(isExpoGo() ? 'expo-go' : 'system')
    }

    const permission = await TrackingTransparency.getTrackingPermissionsAsync()
    return mapPermissionResponse(permission, isExpoGo() ? 'expo-go' : 'system')
  } catch {
    return buildUnavailablePreference(isExpoGo() ? 'expo-go' : 'system')
  }
}

export async function requestTrackingPermissionPreference(): Promise<PermissionPreference> {
  try {
    const available = await TrackingTransparency.isAvailable()
    if (!available) {
      return buildUnavailablePreference(isExpoGo() ? 'expo-go' : 'system')
    }

    const permission = await TrackingTransparency.requestTrackingPermissionsAsync()
    return mapPermissionResponse(permission, isExpoGo() ? 'expo-go' : 'system')
  } catch {
    return buildUnavailablePreference(isExpoGo() ? 'expo-go' : 'system')
  }
}
