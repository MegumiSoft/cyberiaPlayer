import { describe, expect, it } from 'vitest'
import { bpmText, debugTitle, LOW_CONF, sortRows, type RowInfo } from './listinfo'

type R = { n: string; bpm: number; key: { pc: number; minor: boolean; conf: number } | null }
const k = (pc: number, minor: boolean) => ({ pc, minor, conf: 1 })
const info = (r: R) => ({ bpm: r.bpm, key: r.key })
const rows: R[] = [
  { n: 'a', bpm: 128, key: k(9, true) },
  { n: 'sin', bpm: 0, key: null },
  { n: 'b', bpm: 90, key: k(0, false) },
  { n: 'c', bpm: 174, key: k(9, true) },
  { n: 'd', bpm: 90, key: k(7, false) },
]
const names = (l: R[]) => l.map((r) => r.n).join(',')

describe('sortRows', () => {
  it('sin orden devuelve la misma lista', () => {
    expect(sortRows(rows, 'none', 1, info)).toBe(rows)
  })
  it('BPM ascendente, empates en el orden original y sin dato al final', () => {
    expect(names(sortRows(rows, 'bpm', 1, info))).toBe('b,d,a,c,sin')
  })
  it('BPM descendente: lo que no tiene dato sigue al final', () => {
    expect(names(sortRows(rows, 'bpm', -1, info))).toBe('c,a,b,d,sin')
  })
  it('no modifica la lista original', () => {
    const copy = [...rows]
    sortRows(rows, 'bpm', 1, info)
    expect(rows).toEqual(copy)
  })
  it('tonalidad: orden de la rueda Camelot (A antes que B) y dentro de la misma, por BPM', () => {
    // A minor = 8A, C major = 8B, G major = 9B
    expect(names(sortRows(rows, 'key', 1, info))).toBe('a,c,b,d,sin')
    expect(names(sortRows(rows, 'key', -1, info))).toBe('d,b,a,c,sin')
  })
})

describe('texto', () => {
  const base: RowInfo = { bpm: 0, edited: false, key: null, conf: null, alt: [], analyzed: false }
  it('BPM sin dato', () => {
    expect(bpmText(base)).toBe('---')
    expect(bpmText({ bpm: 174.04 })).toBe('174.0')
  })
  it('debug: sin analizar', () => {
    expect(debugTitle(base)).toBe('SIN ANALIZAR')
  })
  it('debug: confianza baja y alternativas', () => {
    const t = debugTitle({ ...base, analyzed: true, bpm: 116, conf: 0.04, alt: [87, 174.06] })
    expect(t).toContain('CONFIANZA 0.04 (BAJA)')
    expect(t).toContain('ALTERNATIVAS: 87 · 174.1')
    expect(LOW_CONF).toBe(0.25)
  })
})
