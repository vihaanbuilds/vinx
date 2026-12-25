import { VOICE_GROUPS, VOICE_LABELS } from '../music/defaults.ts'

export function VoiceOptions() {
  return Object.entries(VOICE_GROUPS).map(([group, voices]) => (
    <optgroup key={group} label={group}>
      {voices.map((voice) => (
        <option key={voice} value={voice}>
          {VOICE_LABELS[voice]}
        </option>
      ))}
    </optgroup>
  ))
}
