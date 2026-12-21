import test from 'node:test'
import assert from 'node:assert/strict'
import {
  parseTime,
  fmt,
  delta,
  change,
  best,
  season,
  rank,
  bounds,
  periods,
  within,
  Rule,
} from '../lib/sport'
import { valid, canEdit } from '../lib/access'
test('Парсинг времени в сотые', () => {
  for (const [s, n] of Object.entries({
    '11.24': 1124,
    '11,24': 1124,
    '52.38': 5238,
    '1:54.32': 11432,
    '3:48.15': 22815,
    '15:23.07': 92307,
    '1:12:35.42': 435542,
    '0.1': 10,
  }))
    assert.equal(parseTime(s), n)
  for (const x of [
    '',
    '0',
    '-1.00',
    '1:60',
    '61:02',
    '1:60:05',
    '11,345',
    '1:2:3',
    'NaN',
    '60.00',
  ])
    assert.equal(parseTime(x), null)
})
test('Формат и обратное преобразование', () => {
  assert.equal(fmt(92307), '15:23,07')
  assert.equal(fmt(360001), '1:00:00,01')
  for (let i = 1; i < 3000000; i += 1537) assert.equal(parseTime(fmt(i)), i)
})
test('Разница и прогресс', () => {
  const { diff, pct } = delta(1182, 1124)
  assert.equal(diff, 58)
  assert.equal(pct.toFixed(2), '4.91')
  assert.equal(change(diff), 'Быстрее на 0,58 с')
  assert.equal(change(-diff), 'Медленнее на 0,58 с')
  assert.equal(change(0), 'Без изменений')
})
test('Рекорды по всем сезонам и по году', () => {
  const rows = [
    { time: 1299, date: '2024-04-04' },
    { time: 1124, date: '2025-01-03' },
    { time: 1153, date: '2024-06-23' },
  ]
  assert.equal(best(rows), rows[1])
  assert.equal(season(rows, 2024), rows[2])
  assert.equal(season(rows, 2023), undefined)
})
test('Уровень и линейная интерполяция', () => {
  const rules = [
    { time: 1200, level: 5 },
    { time: 1100, level: 6 },
  ] as Rule[]
  assert.equal(rank(rules, 1200).label, 'I')
  assert.equal(rank(rules, 1175).progress, 25)
  assert.equal(rank(rules, 1100).next, undefined)
  assert.equal(rank(rules, 1201).label, 'Без разряда')
  assert.equal(rank([], 1150).label, 'Нет данных')
})
test('Обе границы включены', () => {
  const r = bounds(periods[1], '', '', '2024-03-30')
  assert.ok(within('2024-03-01', r) && within('2024-03-30', r))
  assert.ok(!within('2024-02-29', r))
})
test('Права автора и владельца', () => {
  assert.ok(canEdit({ role: 'coach', id: '1' }, '2', '1'))
  assert.ok(!canEdit({ role: 'coach', id: '3' }, '2', '1'))
  assert.ok(!canEdit({ role: 'athlete', id: '1' }, '2', '1'))
  assert.ok(canEdit({ role: 'athlete', id: '2' }, '2', '1'))
})
test('Ссылка одноразовая, отзыв и срок учитываются', () => {
  const inv = {
    used: false,
    revoked: false,
    expires: new Date(Date.now() + 10000),
  }
  assert.ok(valid(inv))
  assert.ok(!valid({ ...inv, used: true }))
  assert.ok(!valid({ ...inv, revoked: true }))
  assert.ok(!valid({ ...inv, expires: new Date(0) }))
})
