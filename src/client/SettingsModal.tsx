import { useState } from 'react'
import { Check, Settings, RotateCcw, LockKeyhole, Volume2 } from 'lucide-react'
import { getTheme, themeIds, type RoomSettings } from '../shared/themes'
import { setAudio, useAudio } from './audio/device'
import { useRoom } from './room'
import { Dialog, Prop } from './ui'

type Props = {
  settings: RoomSettings
  change: (patch: Partial<RoomSettings>) => void
  home?: boolean
  reset?: () => void
  locked?: boolean
  inGame?: boolean
  tvAudio?: boolean
}

export function RoomSettingsButton() {
  const { state, me, tv, send } = useRoom()
  const host = tv ? !state.displayOnly : !!me && state.host === me.id
  return (
    <SettingsButton
      settings={state.settings}
      change={(patch) => send({ type: 'settings', ...patch })}
      reset={host ? () => send({ type: 'resetStars' }) : undefined}
      locked={state.displayOnly || (!host && !state.settings.guestSettings)}
      inGame={state.phase !== 'lobby'}
      tvAudio={!tv && state.tvConnected}
    />
  )
}

export function SettingsButton(props: Props) {
  const [open, setOpen] = useState(false)
  const theme = getTheme(props.settings.theme)
  return (
    <>
      <button
        type="button"
        className="settings-trigger"
        title="Settings"
        aria-label="Settings"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {props.home && (
          <>
            <Prop symbol={theme.icon} />
            {theme.label}
          </>
        )}
        <Settings size={22} />
      </button>
      {open && <SettingsModal {...props} close={() => setOpen(false)} />}
    </>
  )
}

function Switch({ label, on, toggle }: { label: string; on: boolean; toggle: () => void }) {
  return (
    <button type="button" className="setting-switch" role="switch" aria-checked={on} onClick={toggle}>
      {label}
      <span aria-hidden="true">
        <i />
      </span>
    </button>
  )
}

function SettingsModal({
  settings,
  change,
  home,
  reset,
  locked,
  inGame,
  tvAudio,
  close,
}: Props & { close: () => void }) {
  const audio = useAudio()
  const [confirm, setConfirm] = useState(false)
  const volume = audio.muted ? 0 : Math.round(audio.volume * 100)
  return (
    <Dialog title="Settings" onClose={close}>
      <div className="settings-panel">
        <section>
          <h3>Theme</h3>
          {locked ? (
            <p>
              <LockKeyhole size={15} /> Only the host can change room settings.
            </p>
          ) : (
            <p>{home ? 'Preview a theme for your new room.' : 'Changes instantly on every screen.'}</p>
          )}
          <div className="theme-cards">
            {themeIds.map((id) => {
              const theme = getTheme(id)
              return (
                <button
                  type="button"
                  key={id}
                  data-theme={id}
                  disabled={locked}
                  aria-pressed={id === settings.theme}
                  onClick={() => change({ theme: id })}
                >
                  <Prop symbol={theme.icon} />
                  {theme.label}
                  <span className="swatches" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  {id === settings.theme && <Check size={16} />}
                </button>
              )
            })}
          </div>
        </section>
        <section>
          <h3>Game Settings</h3>
          {inGame && <p>Change pacing and prompts at the game shelf.</p>}
          <fieldset disabled={locked || inGame}>
            <legend>Pacing</legend>
            <div className="setting-options">
              {(['chill', 'timed'] as const).map((pace) => (
                <button
                  key={pace}
                  aria-pressed={settings.pace === pace}
                  onClick={() => change({ pace })}
                >
                  {pace === 'chill' ? 'Chill (No Timers)' : 'Classic Timed'}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset disabled={locked || inGame}>
            <legend>Questions &amp; Prompts</legend>
            <div className="setting-options">
              {(['match', 'general', 'mix'] as const).map((content) => (
                <button
                  key={content}
                  aria-pressed={settings.content === content}
                  onClick={() => change({ content })}
                >
                  {
                    { match: 'Match Theme', general: 'General (Year-Round)', mix: 'Mix Everything' }[
                      content
                    ]
                  }
                </button>
              ))}
            </div>
          </fieldset>
        </section>
        <section>
          <h3>Local Device Audio</h3>
          {tvAudio && <p>The TV is playing sound. Your mix will apply when playing on phones.</p>}
          <label className="master-volume">
            <Volume2 size={19} /> Master Volume
            <input
              type="range"
              aria-label="Master Volume"
              min="0"
              max="100"
              value={volume}
              onChange={(e) => setAudio({ volume: Number(e.target.value) / 100, muted: false })}
            />
            <span>{volume}%</span>
          </label>
          <div className="audio-switches">
            <Switch label="Music" on={audio.music} toggle={() => setAudio({ music: !audio.music })} />
            <Switch label="SFX" on={audio.sfx} toggle={() => setAudio({ sfx: !audio.sfx })} />
          </div>
        </section>
        {reset && (
          <section>
            <h3>Host Controls</h3>
            <Switch
              label="Anyone can change theme"
              on={settings.guestSettings}
              toggle={() => change({ guestSettings: !settings.guestSettings })}
            />
            <p>Guests with access can also change pacing and prompts in the lobby.</p>
            <Switch
              label="Allow late joiners"
              on={settings.allowLateJoin}
              toggle={() => change({ allowLateJoin: !settings.allowLateJoin })}
            />
            {confirm ? (
              <div className="reset-confirm">
                <p>Clear everyone’s party stars? Game scores will stay the same.</p>
                <button className="soft-btn" onClick={() => setConfirm(false)}>
                  Cancel
                </button>
                <button
                  className="soft-btn"
                  onClick={() => {
                    reset()
                    setConfirm(false)
                  }}
                >
                  Yes, reset stars
                </button>
              </div>
            ) : (
              <button className="soft-btn reset-stars" onClick={() => setConfirm(true)}>
                <RotateCcw size={17} />
                Reset Party Stars
              </button>
            )}
          </section>
        )}
      </div>
    </Dialog>
  )
}
