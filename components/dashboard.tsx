import {
  UsersRound,
  Flag,
  Trophy,
  TrendingUp,
  Timer,
  Medal,
  ArrowUpRight,
  Pencil,
  Link2,
  UserMinus,
  ChevronLeft,
  ArrowRight,
} from 'lucide-react'
import {
  useApp,
  Avatar,
  Empty,
  Select,
  Period,
  Add,
  year,
  dateRu,
  color,
} from './shared'
import {
  Person,
  Race,
  periods,
  bounds,
  within,
  best,
  delta,
  num,
  fmt,
  assess,
  season,
} from '@/lib/sport'
import { Button } from './ui/button'
import { History } from './history'
import { Trend, Progress, Activity, Distribution, Seasons } from './charts'
function ranking(people: Person[], rows: Race[], main: boolean) {
  return people
    .flatMap((a) => {
      const list = rows.filter(
        (r) => r.athleteId === a.id && (!main || a.main === r.distance),
      )
      const latest = best(list.slice(1))
      return latest
        ? [{ a, ...delta(list[0].time, latest.time), first: list[0], latest }]
        : []
    })
    .sort((a, b) => b.pct - a.pct)
}
function Stats({
  items,
}: {
  items: [typeof Timer, string, string | number, string?][]
}) {
  return (
    <div className="stats">
      {items.map(([Icon, name, value, sub], i) => (
        <section className={'card stat s' + i} key={name}>
          <div className="row">
            <span>
              <Icon />
            </span>
            {name}
          </div>
          <strong>{value}</strong>
          {sub && <small>{sub}</small>}
        </section>
      ))}
    </div>
  )
}
function Team({
  people,
  rows,
  analytics,
  range,
}: {
  people: Person[]
  rows: Race[]
  analytics: boolean
  range: string[]
}) {
  const { d, go, dist, q } = useApp()
  const ranked = ranking(people, rows, !analytics)
  const positive = ranked.filter((x) => x.diff > 0)
  const shown = analytics ? ranked : positive.slice(0, 5)
  const times = new Map<string, number>()
  let records = 0
  for (const r of d.races) {
    const key = r.athleteId + '-' + r.distance,
      prev = times.get(key)
    if (!prev || prev > r.time) {
      times.set(key, r.time)
      if (
        prev &&
        within(r.date, range) &&
        people.some((p) => p.id === r.athleteId)
      )
        records++
    }
  }
  const scale = Math.max(1, ...ranked.map((x) => Math.abs(x.pct)))
  return (
    <>
      {!analytics && (
        <Stats
          items={[
            [UsersRound, 'Спортсмены', people.length],
            [Flag, 'Старты', rows.length],
            [Trophy, 'Личные рекорды', records],
            [TrendingUp, 'Улучшили результат', positive.length],
          ]}
        />
      )}
      <div className="columns">
        {!analytics && <Activity rows={rows} />}
        <section className="card ranking">
          <div className="row between">
            <h2>
              {analytics ? 'Прогресс спортсменов' : 'Лидеры по прогрессу'}
            </h2>
            {!analytics && (
              <button
                className="icon"
                aria-label="К аналитике"
                onClick={() => go({ ...q, page: '3' })}
              >
                <ArrowUpRight />
              </button>
            )}
          </div>
          <p>
            {analytics
              ? 'Сравнение первого старта с лучшим из последующих'
              : 'Улучшение времени на основной дистанции'}
          </p>
          <div className={analytics ? 'rankList' : ''}>
            {shown.map(({ a, pct, diff, first, latest }) => (
              <button
                key={a.id}
                className="rankRow"
                onClick={() =>
                  go({
                    page: '1',
                    person: a.id,
                    distance: String(first.distance),
                  })
                }
              >
                <Avatar name={a.name} />
                <span>
                  <b>{a.name}</b>
                  <small>
                    {dist(first.distance)} · {fmt(first.time)} →{' '}
                    {fmt(latest.time)}
                  </small>
                </span>
                <b className={color(diff)}>
                  {pct > 0 ? '+' : ''}
                  {num(pct)}%{analytics && <small>{num(diff / 100)} с</small>}
                </b>
                {analytics && (
                  <span className="bar">
                    <i
                      style={{
                        width: (Math.abs(pct) / scale) * 100 + '%',
                        background: diff >= 0 ? '#22ae68' : '#dc2626',
                      }}
                    />
                  </span>
                )}
              </button>
            ))}
          </div>
          {!shown.length && (
            <Empty
              text={analytics ? 'Недостаточно стартов' : 'Пока нет улучшений'}
            />
          )}
          {analytics && (
            <small>Менее двух стартов · {people.length - ranked.length}</small>
          )}
        </section>
        {analytics && <Distribution rows={rows} people={people} />}
      </div>
      {analytics && <Activity rows={rows} />}
    </>
  )
}
export function Dashboard() {
  const { d, q, coach, set, go, open, dist } = useApp()
  const analytics = q.page === '3',
    card = q.page === '1'
  const a = coach ? d.people.find((x) => x.id === q.person) : d.people[0]
  const group = d.groups.find((g) => g.id === (a?.group || q.group))
  const people = d.people.filter((p) => !q.group || p.group === q.group)
  const distance = +q.distance || a?.main || 100,
    period = q.period || (card ? periods[0] : periods[4])
  const range = bounds(period, q.start, q.end)
  const all = d.races.filter((r) =>
    a
      ? r.athleteId === a.id && r.distance === distance
      : (!analytics || r.distance === distance) &&
        (!q.group || people.some((p) => p.id === r.athleteId)),
  )
  const rows = all.filter((r) => within(r.date, range)),
    pb = best(all),
    sb = season(all, year),
    last = rows.at(-1),
    progress = rows.length > 1 ? delta(rows[0].time, last!.time) : null
  const filters = {
    person: a?.id || '',
    period,
    start: q.start || '',
    end: q.end || '',
    group: coach ? q.group || '' : '',
    distance: a ? String(distance) : '',
  }
  const controls = (
    <div className="tools">
      {coach && !card && (
        <Select
          label="Группа"
          icon={<UsersRound />}
          items={d.groups}
          first="Все группы"
          value={q.group}
          on={(group) => set({ group, person: '' })}
        />
      )}
      {analytics && coach && (
        <Select
          label="Спортсмен"
          items={people}
          first="Вся команда"
          value={q.person}
          on={(person) => set({ person, distance: '' })}
        />
      )}
      {(analytics || a) && (
        <Select
          label="Дисциплина"
          items={d.disc}
          value={distance}
          on={(distance) => set({ distance })}
        />
      )}
      <Period value={period} on={set} />
    </div>
  )
  if (!d.people.length && coach)
    return (
      <>
        <h1>{analytics ? 'Аналитика' : 'Обзор'}</h1>
        <section className="card">
          <Empty
            text={
              d.groups.length
                ? 'Добавьте спортсмена в группу'
                : 'Создайте первую группу'
            }
          >
            <Button variant="default" onClick={() => go({ page: '1' })}>
              Перейти в группы
              <ArrowRight />
            </Button>
          </Empty>
        </section>
      </>
    )
  return (
    <>
      {card && a ? (
        <>
          <button
            className="row muted"
            onClick={() => go({ page: '1', group: a.group })}
          >
            <ChevronLeft />К группе
          </button>
          <div className="title">
            <div className="row bio">
              <Avatar name={a.name} />
              <div>
                <h1>{a.name}</h1>
                <p>
                  {[a.birth && a.birth + ' г. р.', group?.name, dist(a.main)]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
            </div>
            <Add id={a.id} />
          </div>
          <div className="title">
            {controls}
            <div className="tools">
              <Button
                aria-label="Изменить карточку"
                onClick={() => open({ type: 'athlete', id: a.id })}
              >
                <Pencil />
              </Button>
              {!a.connected && (
                <Button onClick={() => open({ type: 'invite', id: a.id })}>
                  <Link2 />
                  Приглашение
                </Button>
              )}
              <Button
                aria-label="Исключить из группы"
                onClick={() => open({ type: 'remove', id: a.id })}
              >
                <UserMinus />
              </Button>
            </div>
          </div>
        </>
      ) : (
        <div className="title">
          <div>
            <h1>{analytics ? 'Аналитика' : 'Обзор'}</h1>
            {!coach && group && (
              <p>
                {group.name} · Тренер — {group.coach}
              </p>
            )}
          </div>
          <div className="tools">
            {controls}
            {!analytics && <Add />}
          </div>
        </div>
      )}
      {a ? (
        <>
          {!analytics && (
            <Stats
              items={[
                [Trophy, 'Личный рекорд', fmt(pb?.time), pb && dateRu(pb.date)],
                [
                  Timer,
                  'Последний результат',
                  fmt(last?.time),
                  last && dateRu(last.date),
                ],
                [
                  TrendingUp,
                  'Прогресс',
                  progress
                    ? (progress.diff > 0 ? '+' : '') + num(progress.pct) + '%'
                    : '—',
                  'Первый и последний старт',
                ],
                card
                  ? [Flag, 'Лучшее время сезона', fmt(sb?.time), String(year)]
                  : [
                      Medal,
                      'Уровень по времени',
                      assess(d, a, pb).label,
                      'По личному рекорду',
                    ],
              ]}
            />
          )}
          <Trend a={a} rows={rows} all={all} />
          <Progress a={a} rows={all} />
          {(analytics || card) && <Seasons rows={all} />}
          {analytics && <Activity rows={rows} />}
        </>
      ) : (
        <Team people={people} rows={rows} range={range} analytics={analytics} />
      )}
      {!analytics && (
        <History mode={card ? 'person' : 'recent'} filters={filters} />
      )}
    </>
  )
}
