import { useState } from 'react'
import {
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Area,
  AreaChart,
  ReferenceLine,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
} from 'recharts'
import {
  Race,
  Person,
  fmt,
  delta,
  num,
  change,
  best,
  assess,
  levels,
  season,
} from '@/lib/sport'
import { dateRu, year, Select, Empty, color, useApp } from './shared'
const blue = '#2563eb',
  axis = {
    axisLine: false,
    tickLine: false,
    tick: { fill: '#778195', fontSize: 11.5 },
    tickMargin: 10,
  }
const months = 'Янв Фев Мар Апр Май Июн Июл Авг Сен Окт Ноя Дек'.split(' ')
function grid() {
  return (
    <CartesianGrid vertical={false} stroke="#e8ecf2" strokeDasharray="4 4" />
  )
}
function limits(times: number[]) {
  const min = Math.min(...times),
    max = Math.max(...times),
    gap = Math.max(3, (max - min) * 0.15)
  return [Math.max(0, Math.floor(min - gap)), Math.ceil(max + gap)]
}
export function Activity({ rows }: { rows: Race[] }) {
  const [selected, select] = useState('')
  const map = new Map<string, number>()
  rows.forEach((r) => {
    const k = r.date.slice(0, 7)
    map.set(k, (map.get(k) || 0) + 1)
  })
  const data = []
  if (rows.length) {
    const cursor = new Date(rows[0].date.slice(0, 7) + '-01')
    const last = rows.at(-1)!.date.slice(0, 7)
    while (cursor.toISOString().slice(0, 7) <= last) {
      const key = cursor.toISOString().slice(0, 7)
      data.push({
        key,
        month:
          months[cursor.getUTCMonth()] +
          (rows[0].date.slice(0, 4) !== last.slice(0, 4)
            ? ' ' + key.slice(2, 4)
            : ''),
        count: map.get(key) || 0,
        fill: key === (map.has(selected) ? selected : last) ? blue : '#94bcff',
      })
      cursor.setUTCMonth(cursor.getUTCMonth() + 1)
    }
  }
  return (
    <section className="card activity">
      <h2>Соревновательная активность</h2>
      <p>Количество стартов по месяцам</p>
      {!rows.length ? (
        <Empty text="За выбранный период выступлений нет" />
      ) : (
        <div className="plot">
          <ResponsiveContainer>
            <BarChart
              data={data}
              margin={{ top: 8, right: 4, left: 0, bottom: 5 }}
            >
              {grid()}
              <XAxis dataKey="month" {...axis} minTickGap={10} />
              <YAxis width={34} allowDecimals={false} {...axis} />
              <Tooltip
                cursor={{ fill: '#eff6ff' }}
                content={({ payload }) => {
                  const x = payload?.[0]?.payload
                  return x ? (
                    <div className="tip">
                      {x.month} {x.key.slice(0, 4)}
                      <b>Стартов · {x.count}</b>
                    </div>
                  ) : null
                }}
              />
              <Bar
                dataKey="count"
                radius={[5, 5, 0, 0]}
                maxBarSize={48}
                isAnimationActive={false}
                onClick={(x) => select(x.payload.key)}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  )
}
export function Trend({
  rows,
  all,
  a,
}: {
  rows: Race[]
  all: Race[]
  a: Person
}) {
  const { d, dist } = useApp()
  const [show, toggle] = useState(true)
  const pb = best(all),
    score = assess(d, a, pb)
  const rules = show ? [score.current, score.next].filter((x) => !!x) : []
  const range = limits([
    ...rows.map((x) => x.time),
    ...rules.map((x) => x.time),
  ])
  const data = rows.map((r) => ({ ...r, prev: all[all.indexOf(r) - 1]?.time }))
  return (
    <section className="card trend">
      <div className="title">
        <h2>Динамика результатов</h2>
        {score.rules.length > 0 && (
          <label className="row">
            <input
              className="switch"
              type="checkbox"
              checked={show}
              onChange={(e) => toggle(e.target.checked)}
            />
            Нормативы
          </label>
        )}
      </div>
      {!rows.length ? (
        <Empty text="За выбранный период выступлений нет">
          Добавьте выступление, чтобы увидеть динамику
        </Empty>
      ) : (
        <>
          <div className="legend">
            <span>
              <i />
              {dist(rows[0].distance)}
            </span>
            {pb && rows.includes(pb) && (
              <span>
                <i className="gold" />
                Личный рекорд
              </span>
            )}
            {rules.map((x) => (
              <span key={x.level}>
                ┄ {levels[x.level]} · {fmt(x.time)}
              </span>
            ))}
          </div>
          <div
            className="plot"
            data-points={all.length}
            data-visible-points={rows.length}
          >
            <ResponsiveContainer>
              <AreaChart
                data={data}
                margin={{ top: 12, right: 16, left: 0, bottom: 8 }}
              >
                <defs>
                  <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor={blue} stopOpacity=".19" />
                    <stop offset="1" stopColor={blue} stopOpacity=".015" />
                  </linearGradient>
                </defs>
                {grid()}
                <XAxis
                  {...axis}
                  padding={{ left: 10, right: 14 }}
                  dataKey="date"
                  minTickGap={28}
                  tickFormatter={(s) =>
                    rows[0].date.slice(0, 4) === rows.at(-1)?.date.slice(0, 4)
                      ? dateRu(s).slice(0, -5)
                      : dateRu(s)
                  }
                />
                <YAxis
                  {...axis}
                  reversed
                  domain={range}
                  width={fmt(range[1]).length * 7 + 13}
                  allowDecimals={false}
                  tickFormatter={(v) => fmt(Math.round(v))}
                />
                {rules.map((x) => (
                  <ReferenceLine
                    key={x.level}
                    y={x.time}
                    stroke="#89a1c8"
                    strokeDasharray="6 5"
                  />
                ))}
                <Tooltip
                  content={({ payload }) => {
                    const x = payload?.[0]?.payload
                    return x ? (
                      <div className="tip">
                        <small>{dateRu(x.date)}</small>
                        {x.event}
                        <b>
                          {fmt(x.time)} {x.place ? ' · Место ' + x.place : ''}
                        </b>
                        {x.prev && (
                          <span className={color(x.prev - x.time)}>
                            {change(x.prev - x.time)}
                          </span>
                        )}
                      </div>
                    ) : null
                  }}
                />
                <Area
                  type="linear"
                  baseValue={range[1]}
                  dataKey="time"
                  stroke={blue}
                  strokeWidth={2.6}
                  fill="url(#shade)"
                  isAnimationActive={false}
                  dot={({ cx, cy, payload }) => (
                    <circle
                      key={payload.id}
                      cx={cx}
                      cy={cy}
                      r={
                        payload.id === pb?.id ? 6 : rows.length > 100 ? 1.8 : 4
                      }
                      fill={payload.id === pb?.id ? '#f4a719' : blue}
                      stroke="white"
                      strokeWidth={1.6}
                    />
                  )}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
      {!!rows.length && <small>Чем выше точка, тем лучше время.</small>}
    </section>
  )
}
export function Progress({ a, rows }: { a: Person; rows: Race[] }) {
  const { d } = useApp(),
    pb = best(rows),
    { current, next, label, progress, partial } = assess(d, a, pb)
  return (
    <section className="card progress">
      <h2>До следующего норматива</h2>
      {pb && (current || next) ? (
        <>
          <div className="row between">
            <b>
              {label} · {fmt(pb.time)}
            </b>
            {next && (
              <b>
                {levels[next.level]} · {fmt(next.time)}
              </b>
            )}
          </div>
          {current && (
            <div className="rail">
              <i style={{ width: progress + '%' }} />
            </div>
          )}
          <p>
            {next
              ? 'До ' +
                levels[next.level] +
                ' — ' +
                num((pb.time - next.time) / 100) +
                ' с'
              : 'Достигнут высший уровень'}
          </p>
          {partial && (
            <small>Предварительно. Не указан год рождения или ветер.</small>
          )}
        </>
      ) : (
        <p>
          {!pb
            ? 'Пока нет результатов'
            : 'Нет подходящих нормативов. Проверьте пол, возраст, объект, ветер и хронометраж.'}
        </p>
      )}
    </section>
  )
}
export function Seasons({ rows }: { rows: Race[] }) {
  const [y, choose] = useState(year),
    [prev, compare] = useState(year - 1)
  const years = Array.from(
    new Set([year, year - 1, ...rows.map((r) => Number(r.date.slice(0, 4)))]),
  )
    .sort((a, b) => b - a)
    .map(String)
  const data = months.map((month, i) => {
    const list = rows.filter((r) => +r.date.slice(5, 7) === i + 1)
    return { month, one: season(list, y)?.time, two: season(list, prev)?.time }
  })
  const a = season(rows, y),
    b = season(rows, prev),
    diff = a && b && delta(b.time, a.time)
  const range = limits(
    data.flatMap((x) => [x.one, x.two]).filter((x) => x !== undefined),
  )
  return (
    <section className="card">
      <div className="title">
        <h2>Сравнение сезонов</h2>
        <div className="row">
          <Select
            items={years.filter((x) => +x !== prev)}
            value={y}
            label="Сезон"
            on={(x) => choose(+x)}
          />
          <Select
            items={years.filter((x) => +x !== y)}
            value={prev}
            label="Второй сезон"
            on={(x) => compare(+x)}
          />
        </div>
      </div>
      <p>Лучшее время каждого месяца</p>
      <div className="legend">
        {[y, prev].map((v, i) => (
          <span key={v}>
            <i style={{ background: i ? '#a7b6cc' : blue }} />
            {v} · {fmt(season(rows, v)?.time)} · Стартов{' '}
            {rows.filter((x) => x.date.startsWith(String(v))).length}
          </span>
        ))}
        {diff && (
          <b className={color(diff.diff)}>
            {change(diff.diff)} · {num(diff.pct)}%
          </b>
        )}
      </div>
      {!a && !b ? (
        <Empty />
      ) : (
        <div className="plot">
          <ResponsiveContainer>
            <LineChart data={data} margin={{ top: 10, right: 16, bottom: 6 }}>
              {grid()}
              <XAxis {...axis} dataKey="month" />
              <YAxis
                {...axis}
                domain={range}
                reversed
                tickFormatter={(v) => fmt(Math.round(v))}
                width={fmt(range[1]).length * 7 + 13}
              />
              <Tooltip
                content={({ payload, label }) =>
                  payload?.length ? (
                    <div className="tip">
                      {label}
                      {payload.map((x) => (
                        <b key={x.dataKey?.toString()}>
                          {x.dataKey === 'one' ? y : prev} ·{' '}
                          {fmt(Number(x.value))}
                        </b>
                      ))}
                    </div>
                  ) : null
                }
              />
              {['two', 'one'].map((k, i) => (
                <Line
                  key={k}
                  dataKey={k}
                  connectNulls
                  stroke={i ? blue : '#a7b6cc'}
                  strokeWidth={2.5}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  )
}
export function Distribution({
  people,
  rows,
}: {
  people: Person[]
  rows: Race[]
}) {
  const { d } = useApp()
  const tags = ['Без разряда', ...levels, 'Недостаточно данных']
  const counts = tags.map(() => 0)
  for (const p of people) {
    const scores = rows
      .filter((r) => r.athleteId === p.id)
      .map((r) => assess(d, p, r))
      .filter((x) => x.rules.length)
    counts[
      scores.length
        ? Math.max(...scores.map((s) => (s.current?.level ?? -1) + 1))
        : tags.length - 1
    ]++
  }
  const data = tags
    .map((name, i) => ({
      name,
      value: counts[i],
      fill: [
        '#c2cad6',
        '#e1efff',
        '#cde3ff',
        '#b6d5ff',
        '#9ac4ff',
        '#76adfa',
        '#468af7',
        blue,
        '#1944b4',
        '#122e7e',
        '#e5e7eb',
      ][i],
    }))
    .filter((x) => x.value)
  return (
    <section className="card">
      <h2>Уровень по времени</h2>
      <p>Лучший уровень за период</p>
      <div className="donut">
        <PieChart width={190} height={190}>
          <Pie
            data={data}
            dataKey="value"
            innerRadius={67}
            outerRadius={88}
            paddingAngle={1}
            isAnimationActive={false}
          />
        </PieChart>
        <strong>{people.length}</strong>
      </div>
      {data.map((x) => (
        <div className="row between mb-2" key={x.name}>
          <span className="row">
            <i style={{ background: x.fill }} />
            {x.name}
          </span>
          <b>{x.value}</b>
        </div>
      ))}
    </section>
  )
}
