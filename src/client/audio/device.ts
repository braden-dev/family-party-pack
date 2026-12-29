import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { useRoom } from '../room'
import { bgm, soundtrack } from './bgm'
import { synth } from './synth'
import { useStageSounds } from './useStageSounds'

const key = 'family-party-audio'
let audio = { volume: synth.volume, muted: false, music: true, sfx: true }
const listeners = new Set<() => void>()
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export function useAudio() {
  return useSyncExternalStore(subscribe, () => audio)
}
export function setAudio(patch: Partial<typeof audio>) {
  audio = { ...audio, ...patch }
  synth.mute(audio.muted)
  synth.setVolume(audio.volume)
  synth.setEffects(audio.sfx)
  bgm.enabled = audio.music
  if (!audio.music) bgm.play(null, true)
  for (const fn of listeners) fn()
  try {
    localStorage.setItem(key, JSON.stringify(audio))
  } catch {
    /* Keep in memory when private browsing disables storage. */
  }
}
try {
  const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
  if (
    typeof saved?.volume === 'number' &&
    saved.volume >= 0 &&
    saved.volume <= 1 &&
    ['muted', 'music', 'sfx'].every((k) => typeof saved[k] === 'boolean')
  )
    setAudio(saved)
} catch {
  /* Use defaults. */
}

// A shared display owns playback. In phone-only mode each device controls its own mix.
export function useRoomAudio() {
  const { state, tv } = useRoom()
  const silent = !tv && (state.tvConnected || state.pausedAt !== undefined)
  const settings = useAudio()
  const [ready, setReady] = useState(synth.ready)
  const path = silent || !settings.music ? null : soundtrack(state)
  useLayoutEffect(() => {
    synth.routeToTV(silent)
    return () => synth.routeToTV(false)
  }, [silent])
  const time = useStageSounds()
  useEffect(() => {
    if (ready !== synth.ready) setReady(synth.ready)
  }, [ready, time])
  useEffect(() => {
    if (ready || !path) bgm.play(path, !path)
  }, [path, ready])
  useEffect(() => {
    const play = () => {
      void synth.unlock().then(() => setReady(synth.ready))
      if (path) bgm.play(path)
    }
    const click = (e: MouseEvent) => {
      if ((e.target as Element)?.closest('button')) synth.effect('pop')
    }
    window.addEventListener('pointerdown', play)
    window.addEventListener('keydown', play)
    window.addEventListener('click', click)
    return () => {
      window.removeEventListener('pointerdown', play)
      window.removeEventListener('keydown', play)
      window.removeEventListener('click', click)
    }
  }, [path])
  return { ...settings, ready, silent }
}
