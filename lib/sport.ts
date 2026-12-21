export const venues = ['Стадион', 'Манеж', 'Шоссе', 'Другое'],
  timings = ['Автоматический', 'Ручной'],
  sexes = ['Мужской', 'Женский']
export const levels = [
  'III юн.',
  'II юн.',
  'I юн.',
  'III',
  'II',
  'I',
  'КМС',
  'МС',
  'МСМК',
]
export const periods = [
  'Всё время',
  'Последние 30 дней',
  '3 месяца',
  '6 месяцев',
  'Текущий год',
  'Прошлый год',
  'Произвольный период',
]
export function parseTime(s: string) {
  const m = /^(?:(?:(\d{1,2}):)?(\d{1,2}):)?(\d{1,2})(?:[.,](\d{1,2}))?$/.exec(
    s.trim(),
  )
  if (
    !m ||
    +m[3] >= 60 ||
    +(m[2] || 0) >= 60 ||
    (m[2] && m[3].length !== 2) ||
    (m[1] && m[2].length !== 2)
  )
    return null
  return (
    ((+(m[1] || 0) * 60 + +(m[2] || 0)) * 60 + +m[3]) * 100 +
      +(m[4] || '').padEnd(2, '0') || null
  )
}
const pad = (n: number) => String(n).padStart(2, '0')
export function fmt(t?: number | null) {
  if (t == null || !Number.isFinite(t)) return '—'
  const h = Math.floor(t / 360000),
    m = Math.floor(t / 6000) % 60,
    s = Math.floor(t / 100) % 60
  return (
    (h ? h + ':' + pad(m) + ':' : m ? m + ':' : '') +
    (m || h ? pad(s) : s) +
    ',' +
    pad(Math.round(t) % 100)
  )
}
export const num = (n: number) => n.toFixed(2).replace('.', ',')
export function delta(a: number, b: number) {
  return { diff: a - b, pct: a ? ((a - b) * 100) / a : 0 }
}
export function change(n: number) {
  return n
    ? (n > 0 ? 'Быстрее' : 'Медленнее') + ' на ' + num(Math.abs(n) / 100) + ' с'
    : 'Без изменений'
}
export function best<T extends { time: number }>(rows: T[]): T | undefined {
  return rows.reduce<T | undefined>(
    (a, r) => (!a || a.time > r.time ? r : a),
    undefined,
  )
}
export const season = <T extends { time: number; date: string }>(
  rows: T[],
  year: number,
) => best(rows.filter((r) => +r.date.slice(0, 4) === year))
export function today() {
  const d = new Date()
  return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export function bounds(p: string, start = '', end = '', now = today()) {
  const d = new Date(now),
    y = d.getUTCFullYear()
  if (p === periods[6]) return [start, end]
  if (p === periods[4]) return [y + '-01-01', now]
  if (p === periods[5]) return [y - 1 + '-01-01', y - 1 + '-12-31']
  if (p === periods[1]) d.setUTCDate(d.getUTCDate() - 29)
  else if (p === periods[2] || p === periods[3]) {
    const day = d.getUTCDate()
    d.setUTCMonth(d.getUTCMonth() - parseInt(p), 1)
    d.setUTCDate(
      Math.min(
        day,
        new Date(
          Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
        ).getUTCDate(),
      ),
    )
  } else return ['', '']
  return [d.toISOString().slice(0, 10), now]
}
export const within = (date: string, [a, b]: string[]) =>
  (!a || date >= a) && (!b || date <= b)
export type Person = {
  id: string
  name: string
  main: number
  sex: string | null
  birth: number | null
  group: string
  connected: boolean
  token?: string
  active: boolean
}
export type Race = {
  id: string
  athleteId: string
  date: string
  event: string
  distance: number
  time: number
  venue: string | null
  timing: string | null
  place: number | null
  wind: string | null
}
export type Result = Race & {
  city: string | null
  weather: string | null
  note: string | null
  category: string | null
  authorId: string
}
export type Rule = {
  distance: number
  sex: string
  venue: string
  timing: string
  level: number
  time: number
  minAge: number
  maxAge: number
  maxWind: number | null
  versionId: string
}
export type Data = {
  user: { name: string; role: 'coach' | 'athlete'; id: string; login: string }
  people: Person[]
  groups: { id: string; name: string; description: string; coach: string }[]
  disc: { id: number; name: string }[]
  races: Race[]
  rules: Rule[]
  versions: { id: string; start: string; end: string; source: string }[]
}
export function rank(rules: Rule[], time: number) {
  const sorted = [...rules].sort((a, b) => a.level - b.level)
  const current = sorted.filter((r) => time <= r.time).at(-1),
    next = sorted.find((r) => time > r.time)
  return {
    current,
    next,
    progress:
      current && next
        ? ((current.time - time) / (current.time - next.time)) * 100
        : current
          ? 100
          : 0,
    label: current
      ? levels[current.level]
      : rules.length
        ? 'Без разряда'
        : 'Нет данных',
  }
}
export function assess(d: Data, a?: Person, r?: Race) {
  const age = a?.birth && r ? +r.date.slice(0, 4) - a.birth : null
  const version = d.versions.find(
    (v) => r && within(r.date, [v.start.slice(0, 10), v.end.slice(0, 10)]),
  )
  const sprint = r && r.distance <= 200 && r.venue === venues[0]
  const rules = d.rules.filter(
    (x) =>
      x.versionId === version?.id &&
      x.distance === r?.distance &&
      x.sex === a?.sex &&
      x.venue === r.venue &&
      x.timing === r.timing &&
      (!age || (age >= x.minAge && age <= x.maxAge)) &&
      (x.maxWind == null || r.wind == null || +r.wind <= x.maxWind),
  )
  return {
    ...rank(rules, r?.time || 0),
    rules,
    partial: !age || (sprint && r.wind == null),
  }
}
