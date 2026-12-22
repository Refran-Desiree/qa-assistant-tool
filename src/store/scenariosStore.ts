/**
 * scenariosStore.ts
 *
 * Lightweight cross-page state for generated test scenarios.
 * Mirrors the exact same pattern as featuresStore.ts:
 *   - Module-level variable + Set<Listener> for pub/sub
 *   - localStorage persistence under a dedicated key
 *   - useScenariosStore() hook for React component subscription
 */

import { useState, useEffect } from 'react'
import type { ScenariosSnapshot, TestScenario } from '../types/scenarios'

const STORAGE_KEY = 'qa_scenarios_snapshot'

// ─── In-memory store ──────────────────────────────────────────────────────────

type Listener = () => void
const listeners = new Set<Listener>()
let currentSnapshot: ScenariosSnapshot | null = null

function notify() {
  listeners.forEach((l) => l())
}

// ─── Persistence ──────────────────────────────────────────────────────────────

function loadFromStorage(): ScenariosSnapshot | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as ScenariosSnapshot
  } catch {
    return null
  }
}

function saveToStorage(snapshot: ScenariosSnapshot | null) {
  try {
    if (snapshot === null) {
      localStorage.removeItem(STORAGE_KEY)
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
    }
  } catch {
    // Fail silently if localStorage is unavailable
  }
}

// ─── Bootstrap ────────────────────────────────────────────────────────────────

currentSnapshot = loadFromStorage()

// ─── Public API ───────────────────────────────────────────────────────────────

export function setScenariosSnapshot(snapshot: ScenariosSnapshot | null): void {
  currentSnapshot = snapshot
  saveToStorage(snapshot)
  notify()
}

export function getScenariosSnapshot(): ScenariosSnapshot | null {
  return currentSnapshot
}

export function clearScenariosSnapshot(): void {
  setScenariosSnapshot(null)
}

/**
 * Delete specific scenarios by ID, mutating the snapshot in place.
 * If all scenarios are deleted, the snapshot itself is cleared.
 */
export function deleteScenarios(ids: string[]): void {
  if (!currentSnapshot) return
  const idSet = new Set(ids)
  const remaining = currentSnapshot.scenarios.filter((s) => !idSet.has(s.id))
  if (remaining.length === 0) {
    setScenariosSnapshot(null)
  } else {
    setScenariosSnapshot({ ...currentSnapshot, scenarios: remaining })
  }
}

/**
 * Mark specific scenarios as converted to test cases.
 */
export function markAsConverted(ids: string[]): void {
  if (!currentSnapshot) return
  const idSet = new Set(ids)
  const updated: TestScenario[] = currentSnapshot.scenarios.map((s) =>
    idSet.has(s.id) ? { ...s, convertedToTestCase: true } : s,
  )
  setScenariosSnapshot({ ...currentSnapshot, scenarios: updated })
}

// ─── React hook ───────────────────────────────────────────────────────────────

export function useScenariosStore(): {
  snapshot: ScenariosSnapshot | null
  setScenariosSnapshot: (s: ScenariosSnapshot | null) => void
  clearScenariosSnapshot: () => void
  deleteScenarios: (ids: string[]) => void
  markAsConverted: (ids: string[]) => void
} {
  const [snapshot, setLocal] = useState<ScenariosSnapshot | null>(currentSnapshot)

  useEffect(() => {
    setLocal(currentSnapshot)
    const listener: Listener = () => setLocal(currentSnapshot)
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }, [])

  return {
    snapshot,
    setScenariosSnapshot,
    clearScenariosSnapshot,
    deleteScenarios,
    markAsConverted,
  }
}
