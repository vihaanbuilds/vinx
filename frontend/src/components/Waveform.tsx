import { useEffect, useRef } from 'react'

interface WaveformProps {
  peaks: number[]
  color?: string
  progress?: number
  height?: number
}

export function Waveform({ peaks, color = '#f0c36a', progress = 0, height = 56 }: WaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const width = canvas.clientWidth
    const ratio = window.devicePixelRatio || 1
    canvas.width = Math.max(1, Math.floor(width * ratio))
    canvas.height = Math.max(1, Math.floor(height * ratio))
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, width, height)
    const mid = height / 2
    const barWidth = peaks.length ? width / peaks.length : width
    peaks.forEach((peak, index) => {
      const amp = Math.max(2, peak * (height - 8))
      const x = index * barWidth
      ctx.fillStyle = index / peaks.length <= progress ? color : 'rgba(255,255,255,0.22)'
      ctx.fillRect(x + 0.5, mid - amp / 2, Math.max(1, barWidth - 1.2), amp)
    })
  }, [peaks, color, progress, height])

  return <canvas ref={canvasRef} className="h-full w-full" style={{ height }} />
}
