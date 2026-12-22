/**
 * bugReportsStore.ts
 *
 * Lightweight cross-page state for bug reports.
 * Mirrors the exact same module-level pub/sub + localStorage pattern
 * used by featuresStore, scenariosStore, and testCasesStore.
 */

import { useState, useEffect } from 'react'
import type { BugReport, BugReportsSnapshot } from '../types/bugReport'

const STORAGE_KEY = 'qa_bug_reports_snapshot'

// ─── In-memory store ──────────────────────────────────────────────────────────

type Listener = () => void
const listeners = new Set<Listener>()
let currentSnapshot: BugReportsSnapshot | null = null

function notify() {
  listeners.forEach((l) => l())
}

// ─── Persistence ──────────────────────────────────────────────────────────────

function loadFromStorage(): BugReportsSnapshot | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as BugReportsSnapshot
  } catch {
    return null
  }
}

function saveToStorage(snapshot: BugReportsSnapshot | null) {
  try {
    if (snapshot === null) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
  } catch { /* fail silently */ }
}

// ─── Bootstrap ────────────────────────────────────────────────────────────────

currentSnapshot = loadFromStorage()

// ─── Internal helpers ─────────────────────────────────────────────────────────

function setAndPersist(snapshot: BugReportsSnapshot | null) {
  currentSnapshot = snapshot
  saveToStorage(snapshot)
  notify()
}

function currentReports(): BugReport[] {
  return currentSnapshot?.reports ?? []
}

function makeSnapshot(reports: BugReport[]): BugReportsSnapshot {
  return { savedAt: new Date().toISOString(), reports }
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function getBugReportsSnapshot(): BugReportsSnapshot | null {
  return currentSnapshot
}

export function clearBugReports(): void {
  setAndPersist(null)
}

/** Add a new bug report. Silently ignores duplicates by id. */
export function addBugReport(report: BugReport): void {
  if (currentReports().some((r) => r.id === report.id)) return
  setAndPersist(makeSnapshot([...currentReports(), report]))
}

/** Replace a bug report by id, stamping updatedAt. */
export function updateBugReport(updated: BugReport): void {
  const reports = currentReports().map((r) =>
    r.id === updated.id
      ? { ...updated, updatedAt: new Date().toISOString() }
      : r,
  )
  setAndPersist(makeSnapshot(reports))
}

/** Delete bug reports by id. */
export function deleteBugReports(ids: string[]): void {
  const idSet = new Set(ids)
  const remaining = currentReports().filter((r) => !idSet.has(r.id))
  setAndPersist(remaining.length === 0 ? null : makeSnapshot(remaining))
}

/** Generate a new unique bug ID (BUG-NNN), scoped to current reports. */
export function nextBugId(): string {
  const count = currentReports().length + 1
  return `BUG-${String(count).padStart(3, '0')}`
}

// ─── React hook ───────────────────────────────────────────────────────────────

export function useBugReportsStore(): {
  snapshot: BugReportsSnapshot | null
  reports: BugReport[]
  addBugReport:    (r: BugReport) => void
  updateBugReport: (r: BugReport) => void
  deleteBugReports:(ids: string[]) => void
  clearBugReports: () => void
  nextBugId:       () => string
} {
  const [snapshot, setLocal] = useState<BugReportsSnapshot | null>(currentSnapshot)

  useEffect(() => {
    setLocal(currentSnapshot)
    const listener: Listener = () => setLocal(currentSnapshot)
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }, [])

  return {
    snapshot,
    reports: snapshot?.reports ?? [],
    addBugReport,
    updateBugReport,
    deleteBugReports,
    clearBugReports,
    nextBugId,
  }
}
