import { addMissingDrums } from '../music/defaults.ts'
import type { Project } from '../types.ts'

const PROJECT_KEY = 'trax-studio-project-v1'
const DB_NAME = 'trax-studio-audio'
const STORE = 'clips'

export function saveProjectLocal(project: Project): void {
  localStorage.setItem(PROJECT_KEY, JSON.stringify(project))
}

export function loadProjectLocal(): Project | null {
  const raw = localStorage.getItem(PROJECT_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Project
    if (parsed?.version !== 1 || !Array.isArray(parsed.tracks)) return null
    return addMissingDrums(parsed)
  } catch {
    return null
  }
}

export function exportProjectJson(project: Project, stems: Record<string, string>): string {
  return JSON.stringify({ project, stems }, null, 2)
}

export function parseProjectJson(raw: string): { project: Project; stems: Record<string, string> } {
  const parsed = JSON.parse(raw) as { project?: Project; stems?: Record<string, string> } & Project
  if (parsed.project?.version === 1) {
    return { project: addMissingDrums(parsed.project), stems: parsed.stems ?? {} }
  }
  if (parsed.version === 1 && Array.isArray(parsed.tracks)) {
    return { project: addMissingDrums(parsed), stems: {} }
  }
  throw new Error('This file is not a TRAX Studio project.')
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveStemBlob(id: string, blob: Blob): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(blob, id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export async function loadStemBlob(id: string): Promise<Blob | null> {
  const db = await openDb()
  const blob = await new Promise<Blob | null>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const request = tx.objectStore(STORE).get(id)
    request.onsuccess = () => resolve((request.result as Blob | undefined) ?? null)
    request.onerror = () => reject(request.error)
  })
  db.close()
  return blob
}

export async function deleteStemBlob(id: string): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i] ?? 0)
  return btoa(binary)
}

export function base64ToBlob(base64: string, type = 'audio/wav'): Blob {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type })
}
