/**
 * executionStore.ts
 *
 * Lightweight cross-page state for test execution runs and results.
 * Same module-level pub/sub + localStorage pattern as every other store.
 */

import { useState, useEffect } from 'react'
import type { ExecutionRun, ExecutionResult, ExecutionSnapshot } from '../types/execution'

const STORAGE_KEY = 'qa_execution_snapshot'

// ─── In-memory store ──────────────────────────────────────────────────────────

type Listener = () => void
const listeners = new Set<Listener>()
let currentSnapshot: ExecutionSnapshot | null = null

function notify() {
  listeners.forEach((l) => l())
}

// ─── Persistence ──────────────────────────────────────────────────────────────

function loadFromStorage(): ExecutionSnapshot | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as ExecutionSnapshot
  } catch {
    return null
  }
}

function saveToStorage(snapshot: ExecutionSnapshot | null) {
  try {
    if (snapshot === null) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
  } catch { /* fail silently */ }
}

// ─── Bootstrap ────────────────────────────────────────────────────────────────

currentSnapshot = loadFromStorage()

// ─── Internal helpers ─────────────────────────────────────────────────────────

function setAndPersist(snapshot: ExecutionSnapshot | null) {
  currentSnapshot = snapshot
  saveToStorage(snapshot)
  notify()
}

function blankSnapshot(): ExecutionSnapshot {
  return { runs: [], results: [], activeRunId: null }
}

function ensureSnapshot(): ExecutionSnapshot {
  return currentSnapshot ?? blankSnapshot()
}

// ─── Run management ───────────────────────────────────────────────────────────

export function getExecutionSnapshot(): ExecutionSnapshot | null {
  return currentSnapshot
}

export function clearExecution(): void {
  setAndPersist(null)
}

export function addRun(run: ExecutionRun): void {
  const snap = ensureSnapshot()
  setAndPersist({
    ...snap,
    runs: [...snap.runs.filter((r) => r.id !== run.id), run],
    activeRunId: run.id,
  })
}

export function updateRun(updated: ExecutionRun): void {
  const snap = ensureSnapshot()
  setAndPersist({
    ...snap,
    runs: snap.runs.map((r) =>
      r.id === updated.id ? { ...updated, updatedAt: new Date().toISOString() } : r,
    ),
  })
}

export function setActiveRun(runId: string | null): void {
  setAndPersist({ ...ensureSnapshot(), activeRunId: runId })
}

// ─── Result management ────────────────────────────────────────────────────────

/** Upsert an ExecutionResult (add if new, replace if id already exists). */
export function upsertResult(result: ExecutionResult): void {
  const snap = ensureSnapshot()
  const existing = snap.results.findIndex((r) => r.id === result.id)
  const results =
    existing >= 0
      ? snap.results.map((r, i) => (i === existing ? result : r))
      : [...snap.results, result]
  setAndPersist({ ...snap, results })
}

/** Get the most recent result for a given test case ID. */
export function latestResultForCase(testCaseId: string): ExecutionResult | null {
  const snap = currentSnapshot
  if (!snap) return null
  const matching = snap.results
    .filter((r) => r.testCaseId === testCaseId)
    .sort((a, b) => {
      const ta = a.executedAt ?? ''
      const tb = b.executedAt ?? ''
      return tb.localeCompare(ta)
    })
  return matching[0] ?? null
}

/** Generate a unique result ID. */
export function nextResultId(testCaseId: string): string {
  const snap = currentSnapshot
  const count = (snap?.results.filter((r) => r.testCaseId === testCaseId).length ?? 0) + 1
  return `EXEC-${testCaseId}-${count}`
}

/** Generate a unique run ID based on current date and count. */
export function nextRunId(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  const count = (currentSnapshot?.runs.length ?? 0) + 1
  return `RUN-${date}-${String(count).padStart(3, '0')}`
}

// ─── React hook ───────────────────────────────────────────────────────────────

export function useExecutionStore(): {
  snapshot: ExecutionSnapshot | null
  runs: ExecutionRun[]
  results: ExecutionResult[]
  activeRunId: string | null
  addRun:         (run: ExecutionRun) => void
  updateRun:      (run: ExecutionRun) => void
  setActiveRun:   (id: string | null) => void
  upsertResult:   (result: ExecutionResult) => void
  latestResultForCase: (testCaseId: string) => ExecutionResult | null
  clearExecution: () => void
} {
  const [snapshot, setLocal] = useState<ExecutionSnapshot | null>(currentSnapshot)

  useEffect(() => {
    setLocal(currentSnapshot)
    const listener: Listener = () => setLocal(currentSnapshot)
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }, [])

  return {
    snapshot,
    runs:        snapshot?.runs    ?? [],
    results:     snapshot?.results ?? [],
    activeRunId: snapshot?.activeRunId ?? null,
    addRun,
    updateRun,
    setActiveRun,
    upsertResult,
    latestResultForCase,
    clearExecution,
  }
}
