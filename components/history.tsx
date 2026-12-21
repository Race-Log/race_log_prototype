import { useState, useEffect } from 'react'
import {
  ArrowRight,
  ArrowLeft,
  GitCompareArrows,
  Search,
  SlidersHorizontal,
  ChevronRight,
  Trophy,
} from 'lucide-react'
import { bounds, periods, Result, venues, fmt, assess, best } from '@/lib/sport'
import {
  useApp,
  api,
  Sheet,
  Query,
  Add,
  Select,
  Avatar,
  Period,
  ErrorBox,
  Loading,
  Empty,
  dateRu,
  message,
} from './shared'
import { Button } from './ui/button'
export function History({
  mode = 'all',
  filters,
}: {
  mode?: 'recent' | 'person' | 'all'
  filters?: Query
}) {
  const { d, coach, q, set, go, open, dist } = useApp()
  const all = mode === 'all',
    recent = mode === 'recent'
  const [sheet, show] = useState(false),
    [comparing, toggle] = useState(false),
    [first, pick] = useState<Result>(),
    [response, save] = useState<{ rows: Result[]; count: number }>(),
    [error, fail] = useState(''),
    [retry, again] = useState(0)
  const f = filters || q
  const [from, to] = bounds(f.period, f.start, f.end)
  const start = f.season ? [from, f.season + '-01-01'].sort()[1] : from,
    end = f.season ? [to || '9999', f.season + '-12-31'].sort()[0] : to
  const skip = recent ? 0 : +q.skip || 0
  const query = new URLSearchParams({
    start,
    end,
    skip: String(skip),
    ...Object.fromEntries(
      ['group', 'person', 'distance', 'venue', 'search'].map((k) => [
        k,
        f[k] || '',
      ]),
    ),
  }).toString()
  useEffect(() => {
    let live = true
    save(undefined)
    fail('')
    const timer = setTimeout(
      () =>
        api<{ rows: Result[]; count: number }>('history?' + query)
          .then((v) => {
            if (live) save(v)
          })
          .catch((e) => {
            if (live) fail(message(e))
          }),
      80,
    )
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [d, query, retry])
  const controls = (
    <>
      {coach && (
        <>
          <Select
            label="Группа"
            items={d.groups}
            first="Все группы"
            value={q.group}
            on={(group) => set({ group, person: '' })}
          />
          <Select
            label="Спортсмен"
            items={d.people.filter((a) => !q.group || a.group === q.group)}
            first="Все спортсмены"
            value={q.person}
            on={(person) => set({ person })}
          />
        </>
      )}
      <Select
        label="Дисциплина"
        items={d.disc}
        first="Все дисциплины"
        value={q.distance}
        on={(distance) => set({ distance })}
      />
      <Period value={q.period || periods[0]} on={set} />
      <Select
        label="Сезон"
        first="Все сезоны"
        items={Array.from(
          new Set(d.races.map((r) => r.date.slice(0, 4))),
        ).reverse()}
        value={q.season}
        on={(season) => set({ season })}
      />
      <Select
        label="Объект"
        first="Все объекты"
        items={venues}
        value={q.venue}
        on={(venue) => set({ venue })}
      />
      <Button
        variant="ghost"
        onClick={() => {
          show(false)
          go({ page: '2' }, true)
        }}
      >
        Сбросить фильтры
      </Button>
    </>
  )
  function click(r: Result) {
    if (!comparing) open({ type: 'details', r })
    else if (!first) pick(r)
    else if (first.id === r.id) pick(undefined)
    else {
      open({
        type: 'pair',
        pair: [first, r].sort(
          (a, b) =>
            a.date.localeCompare(b.date) ||
            d.races.findIndex((x) => x.id === a.id) -
              d.races.findIndex((x) => x.id === b.id),
        ),
      })
      pick(undefined)
      toggle(false)
    }
  }
  return (
    <>
      {all && (
        <>
          <div className="title">
            <h1>Результаты</h1>
            <Add id={q.person} />
          </div>
          <div className="tools">
            <div className="field grow">
              <Search />
              <input
                value={q.search || ''}
                placeholder="Название соревнования"
                onChange={(e) => set({ search: e.target.value })}
              />
            </div>
            <Button
              className="phone"
              aria-label="Фильтры"
              onClick={() => show(true)}
            >
              <SlidersHorizontal />
            </Button>
            <div className="tools desktop">{controls}</div>
          </div>
          {sheet && (
            <Sheet title="Фильтры" close={() => show(false)}>
              <div className="stack">
                {controls}
                <Button variant="default" onClick={() => show(false)}>
                  Показать результаты
                </Button>
              </div>
            </Sheet>
          )}
        </>
      )}
      <section className="card history">
        <div className="title">
          <h2>
            {all
              ? 'Найдено записей · ' + (response?.count ?? '…')
              : recent
                ? 'Последние результаты'
                : 'История выступлений'}
          </h2>
          {recent ? (
            <button
              className="row link"
              onClick={() => go({ ...f, page: '2' })}
            >
              Все результаты
              <ArrowRight />
            </button>
          ) : (
            <Button
              onClick={() => {
                toggle(!comparing)
                pick(undefined)
              }}
            >
              <GitCompareArrows />
              {comparing ? 'Отменить' : 'Сравнить'}
            </Button>
          )}
        </div>
        {comparing && (
          <div className="hint">
            {first
              ? 'Выбрано ' +
                fmt(first.time) +
                ' · ' +
                dist(first.distance) +
                ' · ' +
                dateRu(first.date) +
                '. Доступны только старты того же спортсмена на той же дистанции.'
              : 'Выберите два старта одного спортсмена на одной дистанции'}
          </div>
        )}
        {error ? (
          <ErrorBox error={error} retry={() => again(retry + 1)} />
        ) : !response ? (
          <Loading />
        ) : !response.rows.length ? (
          <Empty
            text={
              d.races.length
                ? 'За выбранный период выступлений нет'
                : 'Пока нет результатов'
            }
          />
        ) : (
          <div
            className={
              'table races ' + (coach && mode !== 'person' ? 'team' : '')
            }
          >
            <div className="tr labels">
              <span>Дата</span>
              {coach && mode !== 'person' && <span>Спортсмен</span>}
              <span>Соревнование</span>
              <span>Дистанция</span>
              <span>Результат</span>
              <span>Место</span>
              <span>Уровень</span>
            </div>
            {response.rows.slice(0, recent ? 5 : 12).map((r) => {
              const a = d.people.find((x) => x.id === r.athleteId)!
              const disabled =
                first &&
                (first.distance !== r.distance ||
                  first.athleteId !== r.athleteId)
              const pb =
                best(
                  d.races.filter(
                    (x) =>
                      x.athleteId === r.athleteId && x.distance === r.distance,
                  ),
                )?.id === r.id
              return (
                <button
                  key={r.id}
                  className={'tr ' + (first?.id === r.id ? 'selected' : '')}
                  onClick={() => click(r)}
                  disabled={disabled}
                  title={
                    disabled ? 'Другой спортсмен или дистанция' : undefined
                  }
                >
                  <span className="muted date">{dateRu(r.date)}</span>
                  {coach && mode !== 'person' && (
                    <span className="row runner">
                      <Avatar name={a.name} />
                      <b>{a.name}</b>
                    </span>
                  )}
                  <span className="event">{r.event}</span>
                  <span className="distance">{dist(r.distance)}</span>
                  <strong className="timeText">
                    {fmt(r.time)}
                    {pb && <Trophy aria-label="Личный рекорд" />}
                  </strong>
                  <span className="place">
                    {r.place ? '№ ' + r.place : '—'}
                  </span>
                  <span className="level">{assess(d, a, r).label}</span>
                  <ChevronRight />
                </button>
              )
            })}
          </div>
        )}
        {!recent && (skip > 0 || (response?.count || 0) > 12) && (
          <div className="row between mt-4">
            <Button
              disabled={!skip}
              onClick={() => set({ skip: String(skip - 12) })}
            >
              <ArrowLeft />
              Назад
            </Button>
            {Math.floor(skip / 12) + 1}
            <Button
              disabled={skip + 12 >= (response?.count || 0)}
              onClick={() => set({ skip: String(skip + 12) })}
            >
              Далее
              <ArrowRight />
            </Button>
          </div>
        )}
      </section>
    </>
  )
}
