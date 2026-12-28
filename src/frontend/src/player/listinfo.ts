// Qué se muestra de cada canción en las listas (BPM, tonalidad), cómo se ordena y el CSV del modo debug.
import type { LibTrack } from '../types'
import { ANALYSIS_VERSION } from './analysis'
import { camelot, type KeyResult } from './analysisCore'
import { wheel } from './harmony'
import { metaOf } from './trackmeta'

/** Por debajo de esta confianza el análisis duda del tempo (el mismo umbral que usa PlayerView para ofrecer «¿OTRO?»). */
export const LOW_CONF = 0.25

export interface RowInfo {
  /** BPM mostrado: el de la rejilla editada a mano si la hay y, si no, el detectado. 0 = sin dato. */
  bpm: number
  /** true si el BPM viene de una rejilla editada a mano. */
  edited: boolean
  key: KeyResult | null
  /** Confianza del BPM detectado (null si no hay análisis vigente). */
  conf: number | null
  alt: number[]
  analyzed: boolean
}

/** Datos de una canción para las listas. Un análisis de otra versión del algoritmo no cuenta: se volverá a hacer. */
export function rowInfo(t: LibTrack): RowInfo {
  const m = metaOf(t.path)
  const a = m.analysis
  const analyzed = !!a && a.version === ANALYSIS_VERSION && a.size === t.size
  const edited = m.gridSet && m.gridBpm > 0
  return {
    bpm: edited ? m.gridBpm : analyzed ? a!.bpm : 0,
    edited,
    key: analyzed && a!.hasKey ? { pc: a!.keyPc, minor: a!.keyMinor, conf: a!.keyConf } : null,
    conf: analyzed ? (a!.bpmConf ?? null) : null,
    alt: analyzed ? (a!.bpmAlt ?? []) : [],
    analyzed,
  }
}

export const bpmText = (i: Pick<RowInfo, 'bpm'>): string => (i.bpm > 0 ? i.bpm.toFixed(1) : '---')

export type SortBy = 'none' | 'bpm' | 'key'

/** Posición de una tonalidad en la rueda Camelot: 1A, 1B, 2A, 2B… */
const keyRank = (k: KeyResult): number => {
  const w = wheel(k)
  return (w.n - 1) * 2 + (w.letter === 'A' ? 0 : 1)
}

/**
 * Ordena por BPM o por tonalidad. Las canciones sin dato van siempre al final (sea cual sea la dirección) y el
 * empate conserva el orden original. `dir` 1 = ascendente, -1 = descendente.
 */
export function sortRows<T>(rows: T[], by: SortBy, dir: 1 | -1, info: (r: T) => Pick<RowInfo, 'bpm' | 'key'>): T[] {
  if (by === 'none') return rows
  const val = (r: T): number | null => {
    const i = info(r)
    if (by === 'bpm') return i.bpm > 0 ? i.bpm : null
    return i.key ? keyRank(i.key) : null
  }
  const keyed = rows.map((r, n) => ({ r, n, v: val(r), b: info(r).bpm }))
  keyed.sort((x, y) => {
    if (x.v === null || y.v === null) return x.v === y.v ? x.n - y.n : x.v === null ? 1 : -1
    if (x.v !== y.v) return (x.v - y.v) * dir
    // misma tonalidad: dentro de ella, por BPM ascendente
    if (by === 'key' && x.b !== y.b) return x.b - y.b
    return x.n - y.n
  })
  return keyed.map((k) => k.r)
}

/** Texto del cursor sobre un BPM en modo debug: confianza y alternativas. */
export function debugTitle(i: RowInfo): string {
  if (!i.analyzed && !i.edited) return 'SIN ANALIZAR'
  const parts: string[] = []
  if (i.edited) parts.push('REJILLA EDITADA A MANO')
  if (i.conf !== null) parts.push(`CONFIANZA ${i.conf.toFixed(2)}${i.conf < LOW_CONF ? ' (BAJA)' : ''}`)
  if (i.alt.length) parts.push(`ALTERNATIVAS: ${i.alt.map((b) => +b.toFixed(1)).join(' · ')}`)
  return parts.join('\n')
}

const csvCell = (v: string | number | boolean): string => {
  const s = String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export const CSV_HEADER = ['titulo', 'ruta', 'bpm_mostrado', 'bpm_detectado', 'rejilla_editada', 'confianza', 'alternativas', 'tonalidad', 'analizada', 'version_analisis', 'duracion_s']

/** CSV (con cabecera) de una lista de canciones, para comparar con otras herramientas. */
export function tracksToCsv(tracks: LibTrack[], info: (t: LibTrack) => RowInfo = rowInfo): string {
  const lines = [CSV_HEADER.join(',')]
  for (const t of tracks) {
    const i = info(t)
    const a = metaOf(t.path).analysis
    lines.push(
      [
        t.title,
        t.path,
        i.bpm > 0 ? +i.bpm.toFixed(2) : '',
        i.analyzed && a ? +a.bpm.toFixed(2) : '',
        i.edited,
        i.conf !== null ? +i.conf.toFixed(3) : '',
        i.alt.map((b) => +b.toFixed(1)).join(' '),
        i.key ? camelot(i.key) : '',
        i.analyzed,
        a?.version ?? '',
        a ? +a.duration.toFixed(1) : '',
      ]
        .map(csvCell)
        .join(','),
    )
  }
  return lines.join('\n') + '\n'
}
