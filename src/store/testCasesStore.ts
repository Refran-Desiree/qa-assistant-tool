/**
 * testCasesStore.ts
 *
 * Lightweight cross-page state for generated/manual test cases.
 * Mirrors the exact same pattern as featuresStore.ts and scenariosStore.ts.
 */

import { useState, useEffect } from 'react'
import type { TestCase, TestCasesSnapshot } from '../types/testCases'

const STORAGE_KEY = 'qa_test_cases_snapshot'

// ─── In-memory store ──────────────────────────────────────────────────────────

type Listener = () => void
const listeners = new Set<Listener>()
let currentSnapshot: TestCasesSnapshot | null = null

function notify() {
  listeners.forEach((l) => l())
}

// ─── Persistence ──────────────────────────────────────────────────────────────

function loadFromStorage(): TestCasesSnapshot | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as TestCasesSnapshot
  } catch {
    return null
  }
}

function saveToStorage(snapshot: TestCasesSnapshot | null) {
  try {
    if (snapshot === null) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
  } catch { /* fail silently */ }
}

// ─── Bootstrap ────────────────────────────────────────────────────────────────

currentSnapshot = loadFromStorage()

// ─── Helpers ──────────────────────────────────────────────────────────────────

function setAndPersist(snapshot: TestCasesSnapshot | null) {
  currentSnapshot = snapshot
  saveToStorage(snapshot)
  notify()
}

function currentCases(): TestCase[] {
  return currentSnapshot?.cases ?? []
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function setTestCasesSnapshot(snapshot: TestCasesSnapshot | null): void {
  setAndPersist(snapshot)
}

export function getTestCasesSnapshot(): TestCasesSnapshot | null {
  return currentSnapshot
}

export function clearTestCases(): void {
  setAndPersist(null)
}

/** Add one or more test cases, deduplicating by id. */
export function addTestCases(incoming: TestCase[]): void {
  const existingIds = new Set(currentCases().map((c) => c.id))
  const fresh = incoming.filter((c) => !existingIds.has(c.id))
  if (fresh.length === 0) return
  const merged = [...currentCases(), ...fresh]
  setAndPersist({
    savedAt: new Date().toISOString(),
    cases: merged,
  })
}

/** Replace a test case by id. */
export function updateTestCase(updated: TestCase): void {
  const cases = currentCases().map((c) =>
    c.id === updated.id ? { ...updated, updatedAt: new Date().toISOString() } : c
  )
  setAndPersist({ savedAt: new Date().toISOString(), cases })
}

/** Delete test cases by id. */
export function deleteTestCases(ids: string[]): void {
  const idSet = new Set(ids)
  const remaining = currentCases().filter((c) => !idSet.has(c.id))
  if (remaining.length === 0) {
    setAndPersist(null)
  } else {
    setAndPersist({ savedAt: new Date().toISOString(), cases: remaining })
  }
}

/** Insert a duplicated test case immediately after the original. */
export function insertTestCase(tc: TestCase): void {
  const cases = [...currentCases(), tc]
  setAndPersist({ savedAt: new Date().toISOString(), cases })
}

// ─── React hook ───────────────────────────────────────────────────────────────

export function useTestCasesStore(): {
  snapshot: TestCasesSnapshot | null
  cases: TestCase[]
  addTestCases:       (cases: TestCase[]) => void
  updateTestCase:     (tc: TestCase) => void
  deleteTestCases:    (ids: string[]) => void
  insertTestCase:     (tc: TestCase) => void
  clearTestCases:     () => void
} {
  const [snapshot, setLocal] = useState<TestCasesSnapshot | null>(currentSnapshot)

  useEffect(() => {
    setLocal(currentSnapshot)
    const listener: Listener = () => setLocal(currentSnapshot)
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }, [])

  return {
    snapshot,
    cases: snapshot?.cases ?? [],
    addTestCases,
    updateTestCase,
    deleteTestCases,
    insertTestCase,
    clearTestCases,
  }
}
