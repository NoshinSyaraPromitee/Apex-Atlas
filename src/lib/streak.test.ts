import { beforeEach, describe, expect, it, vi } from 'vitest'
import { markToday, streak } from './streak'

const store = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
})

describe('streak', () => {
  beforeEach(() => {
    store.clear()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-19T10:00:00'))
  })
  it('counts the days in a row up to today, across a month end', () => {
    store.set('apex:days', JSON.stringify(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-17', '2026-12-18']))
    markToday()
    expect(streak()).toEqual({ current: 3, best: 3, total: 6 })
  })
  it('drops to 0 after a missed day, but keeps the best run', () => {
    store.set('apex:days', JSON.stringify(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']))
    expect(streak()).toEqual({ current: 0, best: 4, total: 4 })
  })
  it('starts from the days laps were raced, the first time', () => {
    store.set('apex:log', JSON.stringify([{ at: new Date('2026-12-18T09:00:00').getTime(), mode: 'flags', lapMs: 9000, correct: 8 }]))
    markToday()
    expect(streak()).toEqual({ current: 2, best: 2, total: 2 })
  })
  it('marks a day only once', () => {
    markToday()
    markToday()
    expect(streak().total).toBe(1)
  })
})
