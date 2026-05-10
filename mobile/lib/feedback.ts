import { createAudioPlayer, setAudioModeAsync, setIsAudioActiveAsync } from 'expo-audio'
import * as Haptics from 'expo-haptics'
import type { InteractionFeedbackMode } from '@/lib/types'

const TAB_SWITCH_SOUND = require('../assets/sounds/tab-soft-click.wav')

let audioPrepared = false
let audioPreparingPromise: Promise<void> | null = null
let selectionPlayer: ReturnType<typeof createAudioPlayer> | null = null
let lastSelectionAt = 0
let interactionFeedbackMode: InteractionFeedbackMode = 'haptics'

export function setInteractionFeedbackMode(mode: InteractionFeedbackMode) {
  interactionFeedbackMode = mode
}

export function warmFeedbackAudio() {
  if (interactionFeedbackMode !== 'haptics_plus_sound') {
    return Promise.resolve()
  }

  if (audioPrepared) {
    return Promise.resolve()
  }

  if (audioPreparingPromise) {
    return audioPreparingPromise
  }

  audioPreparingPromise = (async () => {
    try {
      await setIsAudioActiveAsync(true)
      await setAudioModeAsync({
        playsInSilentMode: true,
        interruptionMode: 'mixWithOthers',
        shouldPlayInBackground: false,
      })

      selectionPlayer = createAudioPlayer(TAB_SWITCH_SOUND, {
        keepAudioSessionActive: true,
      })
      selectionPlayer.volume = 0.18
      audioPrepared = true
    } catch {
      audioPrepared = false
      selectionPlayer = null
    } finally {
      audioPreparingPromise = null
    }
  })()

  return audioPreparingPromise
}

async function playSelectionSound() {
  if (interactionFeedbackMode !== 'haptics_plus_sound') {
    return
  }

  const now = Date.now()
  if (now - lastSelectionAt < 90) {
    return
  }

  lastSelectionAt = now

  try {
    if (!audioPrepared || !selectionPlayer) {
      await warmFeedbackAudio()
    }

    if (!selectionPlayer) {
      return
    }

    selectionPlayer.pause()
    await selectionPlayer.seekTo(0)
    selectionPlayer.play()
  } catch {}
}

export function triggerSelectionFeedback() {
  return Promise.allSettled([Haptics.selectionAsync(), playSelectionSound()])
}

export function triggerLightImpact() {
  return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
}

export function triggerMediumImpact() {
  return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
}

export function triggerHeavyImpact() {
  return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {})
}

export function triggerSuccessFeedback() {
  return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
}
