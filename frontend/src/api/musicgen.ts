import type { GeneratedClip, HealthStatus } from '../types.ts'

const API_BASE = ''

export async function fetchHealth(): Promise<HealthStatus> {
  const response = await fetch(`${API_BASE}/api/health`, { method: 'GET' })
  if (!response.ok) throw new Error(`Health check failed (${response.status})`)
  return (await response.json()) as HealthStatus
}

export async function fetchClips(): Promise<GeneratedClip[]> {
  const response = await fetch(`${API_BASE}/api/clips`)
  if (!response.ok) throw new Error(`Could not list clips (${response.status})`)
  const data = (await response.json()) as { clips: GeneratedClip[] }
  return data.clips
}

export async function generateClip(input: {
  prompt: string
  duration_sec: number
  bpm?: number
  style?: string
}): Promise<GeneratedClip> {
  const response = await fetch(`${API_BASE}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!response.ok) {
    let detail = `Generation failed (${response.status})`
    try {
      const body = (await response.json()) as { detail?: string }
      if (body.detail) detail = body.detail
    } catch {
      // keep default
    }
    throw new Error(detail)
  }
  return (await response.json()) as GeneratedClip
}

export async function fetchClipAudio(clip: GeneratedClip): Promise<ArrayBuffer> {
  const response = await fetch(clip.audio_url)
  if (!response.ok) throw new Error(`Could not download clip audio (${response.status})`)
  return response.arrayBuffer()
}
