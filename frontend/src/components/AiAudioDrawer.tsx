import { useEffect, useMemo, useState } from 'react'
import { fetchClipAudio, fetchClips, fetchHealth, generateClip } from '../api/musicgen.ts'
import { computeWaveform } from '../audio/wav.ts'
import type { GeneratedClip, HealthStatus } from '../types.ts'
import { Waveform } from './Waveform.tsx'

interface AiAudioDrawerProps {
  open: boolean
  bpm: number
  onClose: () => void
  onAddToTrack: (blob: Blob, name: string, prompt?: string) => Promise<void>
  decode: (data: ArrayBuffer) => Promise<AudioBuffer>
}

export function AiAudioDrawer({ open, bpm, onClose, onAddToTrack, decode }: AiAudioDrawerProps) {
  const [health, setHealth] = useState<HealthStatus | null>(null)
  const [online, setOnline] = useState(false)
  const [prompt, setPrompt] = useState('dreamy lo-fi rhodes piano loop at 85 bpm')
  const [duration, setDuration] = useState(8)
  const [style, setStyle] = useState('lo-fi')
  const [busy, setBusy] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [clip, setClip] = useState<GeneratedClip | null>(null)
  const [peaks, setPeaks] = useState<number[]>([])
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [clips, setClips] = useState<GeneratedClip[]>([])

  useEffect(() => {
    if (!open) return
    let cancelled = false
    const poll = async () => {
      try {
        const status = await fetchHealth()
        if (!cancelled) {
          setHealth(status)
          setOnline(true)
        }
        const listed = await fetchClips()
        if (!cancelled) setClips(listed)
      } catch {
        if (!cancelled) {
          setOnline(false)
          setHealth(null)
        }
      }
    }
    void poll()
    const timer = window.setInterval(() => void poll(), 4000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [open])

  useEffect(() => {
    if (!busy) return
    const started = Date.now()
    const timer = window.setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 250)
    return () => window.clearInterval(timer)
  }, [busy])

  const statusLabel = useMemo(() => {
    if (!online) return 'AI server offline'
    if (!health) return 'Checking server…'
    if (health.mock) return `Mock generator · ${health.device.toUpperCase()}`
    if (!health.torch_available) return 'Server up · install PyTorch to generate'
    if (!health.model_loaded) return `Ready · ${health.model} · ${health.device.toUpperCase()}`
    return `Loaded · ${health.model} · ${health.device.toUpperCase()}`
  }, [health, online])

  async function previewClip(next: GeneratedClip) {
    const data = await fetchClipAudio(next)
    const buffer = await decode(data)
    setClip(next)
    setPeaks(computeWaveform(buffer, 120))
    if (audioUrl) URL.revokeObjectURL(audioUrl)
    setAudioUrl(URL.createObjectURL(new Blob([data], { type: 'audio/wav' })))
  }

  async function onGenerate() {
    setBusy(true)
    setError(null)
    setElapsed(0)
    try {
      const next = await generateClip({
        prompt,
        duration_sec: duration,
        bpm,
        style,
      })
      await previewClip(next)
      setClips(await fetchClips())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed')
    } finally {
      setBusy(false)
    }
  }

  async function addCurrent() {
    if (!clip) return
    const data = await fetchClipAudio(clip)
    await onAddToTrack(new Blob([data], { type: 'audio/wav' }), clip.prompt.slice(0, 28) || 'AI Stem', clip.prompt)
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/55">
      <button type="button" className="h-full flex-1 cursor-default" onClick={onClose} aria-label="Close AI Audio" />
      <aside className="flex h-full w-full max-w-xl flex-col border-l border-white/10 bg-[#0b0b10] p-5 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">AI Audio</h2>
            <p className="text-sm text-[#9a9aa6]">Local MusicGen text-to-loop. The studio still works if this server is off.</p>
          </div>
          <button type="button" onClick={onClose} className="h-10 rounded-xl bg-[#1c1c24] px-4">
            Close
          </button>
        </div>

        <div className={`mb-4 rounded-2xl px-4 py-3 text-sm ${online ? 'bg-[#12352c] text-[#9dffd8]' : 'bg-[#2a1a12] text-[#ffd2a8]'}`}>
          {statusLabel}
        </div>

        {!online && (
          <div className="mb-4 rounded-2xl border border-white/10 bg-[#14141a] p-4 text-sm leading-6 text-[#d5d5de]">
            <p className="font-semibold text-white">Start the local AI server on your Mac</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>Open Terminal in this project folder.</li>
              <li>
                Run <code className="rounded bg-black/40 px-1">./start.sh --with-ai</code>
              </li>
              <li>
                Or start it yourself: <code className="rounded bg-black/40 px-1">cd backend && source .venv/bin/activate && uvicorn app.main:app --port 8000</code>
              </li>
            </ol>
            <p className="mt-2 text-[#9a9aa6]">First launch downloads MusicGen. After that it stays local, including Apple Silicon MPS.</p>
          </div>
        )}

        <label className="text-xs uppercase tracking-[0.18em] text-[#9a9aa6]">Prompt</label>
        <textarea
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          rows={3}
          className="mt-1 rounded-2xl border border-white/10 bg-[#14141a] p-3 text-sm text-white outline-none"
        />
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="text-xs uppercase tracking-[0.18em] text-[#9a9aa6]">
            Duration {duration}s
            <input
              type="range"
              min={4}
              max={15}
              value={duration}
              onChange={(event) => setDuration(Number(event.target.value))}
              className="mt-2 w-full"
            />
          </label>
          <label className="text-xs uppercase tracking-[0.18em] text-[#9a9aa6]">
            Style hint
            <input
              value={style}
              onChange={(event) => setStyle(event.target.value)}
              className="mt-2 h-10 w-full rounded-xl border border-white/10 bg-[#14141a] px-3 text-sm text-white"
            />
          </label>
        </div>

        <button
          type="button"
          disabled={!online || busy || prompt.trim().length < 3}
          onClick={() => void onGenerate()}
          className="mt-4 h-12 rounded-2xl bg-[#e82127] text-base font-semibold text-white disabled:opacity-40"
        >
          {busy ? `Generating… ${elapsed}s` : 'Generate WAV'}
        </button>
        {busy && (
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#1c1c24]">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-[#3dffe0]" />
          </div>
        )}
        {error && <p className="mt-3 text-sm text-[#ff8a8a]">{error}</p>}

        {clip && (
          <div className="mt-4 rounded-2xl border border-white/10 bg-[#14141a] p-3">
            <p className="mb-2 text-sm text-[#c8c8d0]">{clip.prompt}</p>
            <Waveform peaks={peaks} color="#f0c36a" height={64} />
            {audioUrl && <audio className="mt-3 w-full" src={audioUrl} controls />}
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!audioUrl) return
                  const anchor = document.createElement('a')
                  anchor.href = audioUrl
                  anchor.download = `${clip.id}.wav`
                  anchor.click()
                }}
                className="h-10 flex-1 rounded-xl bg-[#1c1c24] text-sm font-semibold"
              >
                Download
              </button>
              <button
                type="button"
                onClick={() => void addCurrent()}
                className="h-10 flex-1 rounded-xl bg-[#3dffe0] text-sm font-semibold text-black"
              >
                Add to Track
              </button>
            </div>
          </div>
        )}

        {clips.length > 0 && (
          <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
            <h3 className="mb-2 text-xs uppercase tracking-[0.18em] text-[#9a9aa6]">Saved clips</h3>
            <div className="space-y-2">
              {clips.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void previewClip(item)}
                  className="w-full rounded-xl bg-[#14141a] px-3 py-2 text-left text-sm"
                >
                  <div className="truncate font-medium">{item.prompt}</div>
                  <div className="text-xs text-[#8d8d98]">
                    {item.duration_sec}s · {item.device}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  )
}
