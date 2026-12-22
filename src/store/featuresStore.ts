/**
 * featuresStore.ts
 *
 * Lightweight cross-page state for detected features.
 *
 * Architecture:
 *   - A single module-level variable holds the current snapshot in memory.
 *   - It is persisted to / hydrated from localStorage so features survive
 *     page refresh and navigation between routes.
 *   - Components subscribe via useFeaturesStore().  Any call to setSnapshot()
 *     notifies all subscribers and triggers a re-render.
 *   - No external state library required.
 */

import { useState, useEffect } from 'react'
import type { FeaturesSnapshot } from '../types/analyzer'

const STORAGE_KEY = 'qa_features_snapshot'

// ─── In-memory store ──────────────────────────────────────────────────────────

type Listener = () => void
const listeners = new Set<Listener>()
let currentSnapshot: FeaturesSnapshot | null = null

function notify() {
  listeners.forEach((l) => l())
}

// ─── Persistence helpers ──────────────────────────────────────────────────────

function loadFromStorage(): FeaturesSnapshot | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as FeaturesSnapshot
  } catch {
    return null
  }
}

function saveToStorage(snapshot: FeaturesSnapshot | null) {
  try {
    if (snapshot === null) {
      localStorage.removeItem(STORAGE_KEY)
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
    }
  } catch {
    // localStorage may be unavailable in some environments — fail silently
  }
}

// ─── Initialise from storage on module load ───────────────────────────────────

currentSnapshot = loadFromStorage()

// ─── Public store API ─────────────────────────────────────────────────────────

/** Replace the current snapshot (called by the analyzer after detection). */
export function setSnapshot(snapshot: FeaturesSnapshot | null): void {
  currentSnapshot = snapshot
  saveToStorage(snapshot)
  notify()
}

/** Read the snapshot without subscribing. */
export function getSnapshot(): FeaturesSnapshot | null {
  return currentSnapshot
}

/** Clear all detected features. */
export function clearSnapshot(): void {
  setSnapshot(null)
}

// ─── React hook ───────────────────────────────────────────────────────────────

/**
 * Subscribe to the features store from a React component.
 *
 * Returns [snapshot, setSnapshot, clearSnapshot].
 *
 * The component re-renders whenever any other component calls setSnapshot().
 */
export function useFeaturesStore(): {
  snapshot: FeaturesSnapshot | null
  setSnapshot: (s: FeaturesSnapshot | null) => void
  clearSnapshot: () => void
} {
  const [snapshot, setLocal] = useState<FeaturesSnapshot | null>(currentSnapshot)

  useEffect(() => {
    // Sync with any changes that happened before this component mounted
    setLocal(currentSnapshot)

    const listener: Listener = () => setLocal(currentSnapshot)
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }, [])

  return { snapshot, setSnapshot, clearSnapshot }
}
