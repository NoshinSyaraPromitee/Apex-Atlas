import { describe, expect, it } from 'vitest'
import { answerMatches } from './typed'

// the answer checker decides every typed answer (Hard, All flags, All capitals)
describe('answerMatches', () => {
  it('takes the right name with any capitals, accents or spacing', () => {
    expect(answerMatches('  c\u00f4te d\'ivoire ', ['Ivory Coast', "C\u00f4te d'Ivoire"], 'country')).toBe(true)
  })
  it('forgives a small typo in a long name', () => {
    expect(answerMatches('Argentinna', ['Argentina'], 'country')).toBe(true)
  })
  it('never takes a different real country spelled right', () => {
    expect(answerMatches('Austria', ['Australia'], 'country')).toBe(false)
    expect(answerMatches('Niger', ['Nigeria'], 'country')).toBe(false)
  })
  it('takes no typos in short names', () => {
    expect(answerMatches('Cubs', ['Cuba'], 'country')).toBe(false)
  })
  it('takes any of the capitals of a country', () => {
    expect(answerMatches('cape town', ['Pretoria', 'Cape Town', 'Bloemfontein'], 'capital')).toBe(true)
  })
  it('refuses an empty answer', () => {
    expect(answerMatches('   ', ['Chad'], 'country')).toBe(false)
  })
})
