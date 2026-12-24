export function chance(probability: number): boolean {
  return Math.random() < probability
}

export function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)] as T
}

export function rand(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

export function randInt(min: number, max: number): number {
  return Math.floor(rand(min, max + 1))
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}
