import {
  UsersRound,
  Plus,
  Search,
  Pencil,
  ChevronRight,
  CheckCircle2,
  Target,
} from 'lucide-react'
import { useApp, Select, Avatar, Empty, dateRu } from './shared'
import { Button } from './ui/button'
import {
  best,
  assess,
  fmt,
  sexes,
  venues,
  timings,
  today,
  within,
  levels,
  rank,
} from '@/lib/sport'
export function Groups() {
  const { d, q, set, open, go, dist } = useApp()
  const g = d.groups.find((x) => x.id === q.group) || d.groups[0]
  const team = d.people.filter((a) => a.group === g?.id)
  const view = team.filter(
    (a) =>
      (!q.distance || a.main === +q.distance) &&
      a.name
        .toLowerCase()
        .replaceAll('ё', 'е')
        .includes((q.search || '').toLowerCase().replaceAll('ё', 'е')),
  )
  return (
    <>
      <div className="title">
        <h1>Группы</h1>
        <Button variant="default" onClick={() => open({ type: 'group' })}>
          <Plus />
          Создать группу
        </Button>
      </div>
      {!g ? (
        <section className="card">
          <Empty text="Создайте первую тренировочную группу" />
        </section>
      ) : (
        <>
          <div className="groupTabs">
            {d.groups.map((x) => (
              <button
                className={x === g ? 'active' : ''}
                key={x.id}
                onClick={() => set({ group: x.id, distance: '', search: '' })}
              >
                <UsersRound />
                {x.name}
                <span>{d.people.filter((a) => a.group === x.id).length}</span>
              </button>
            ))}
          </div>
          <section className="card">
            <div className="title">
              <div>
                <h2>
                  {g.name}
                  <button
                    className="icon"
                    aria-label="Изменить группу"
                    onClick={() => open({ type: 'group', id: g.id })}
                  >
                    <Pencil />
                  </button>
                </h2>
                {g.description && <p>{g.description}</p>}
              </div>
              <Button onClick={() => open({ type: 'athlete' })}>
                <Plus />
                Добавить спортсмена
              </Button>
            </div>
            <div className="tools my-4">
              <div className="field">
                <Search />
                <input
                  placeholder="Поиск по имени"
                  value={q.search || ''}
                  onChange={(e) => set({ search: e.target.value })}
                />
              </div>
              <Select
                label="Дисциплина"
                first="Все дисциплины"
                items={d.disc}
                value={q.distance}
                on={(distance) => set({ distance })}
              />
            </div>
            <div className="table roster">
              <div className="tr labels">
                <span>Спортсмен</span>
                <span>Дисциплина</span>
                <span>Рекорд</span>
                <span>Уровень</span>
                <span>Посл. старт</span>
                <span>Аккаунт</span>
              </div>
              {view.map((a) => {
                const rows = d.races.filter((r) => r.athleteId === a.id),
                  pb = best(rows.filter((r) => r.distance === a.main)),
                  last = rows.at(-1)
                return (
                  <button
                    key={a.id}
                    className="tr"
                    onClick={() => go({ page: '1', person: a.id, group: g.id })}
                  >
                    <span className="row">
                      <Avatar name={a.name} />
                      <b>{a.name}</b>
                    </span>
                    <span>{dist(a.main)}</span>
                    <b>{fmt(pb?.time)}</b>
                    <span>{assess(d, a, pb).label}</span>
                    <span>{last ? dateRu(last.date) : 'Нет стартов'}</span>
                    <span className={a.connected ? 'green' : 'muted'}>
                      {a.connected
                        ? 'Подключён'
                        : a.token
                          ? 'Приглашён'
                          : 'Не подключён'}
                    </span>
                    <ChevronRight />
                  </button>
                )
              })}
            </div>
            {!view.length && (
              <Empty
                text={
                  team.length
                    ? 'Спортсмены не найдены'
                    : 'Добавьте первого спортсмена'
                }
              />
            )}
          </section>
        </>
      )}
    </>
  )
}
export function Standards() {
  const { d, q, coach, set, dist } = useApp()
  const a = coach ? d.people.find((x) => x.id === q.person) : d.people[0],
    distance = +q.distance || a?.main || 100,
    sex = q.sex || a?.sex || sexes[0],
    venue = q.venue || venues[0],
    timing = q.timing || timings[0]
  const version = d.versions.find((v) =>
    within(today(), [v.start.slice(0, 10), v.end.slice(0, 10)]),
  )
  const rules = d.rules.filter(
    (r) =>
      r.versionId === version?.id &&
      r.distance === distance &&
      r.sex === sex &&
      r.venue === venue &&
      r.timing === timing,
  )
  const pb = best(
    d.races.filter(
      (r) =>
        r.athleteId === a?.id &&
        r.distance === distance &&
        r.venue === venue &&
        r.timing === timing,
    ),
  )
  const score =
    pb && a?.sex === sex
      ? rank(
          rules.filter((x) =>
            assess(d, a, pb).rules.some((r) => r.level === x.level),
          ),
          pb.time,
        )
      : undefined
  return (
    <>
      <h1>Нормативы</h1>
      <div className="tools">
        {coach && (
          <Select
            label="Спортсмен"
            first="Выберите спортсмена"
            items={d.people}
            value={q.person}
            on={(person) => set({ person, distance: '', sex: '' })}
          />
        )}
        <Select
          label="Пол"
          items={sexes}
          value={sex}
          on={(sex) => set({ sex })}
        />
        <Select
          label="Дисциплина"
          items={d.disc}
          value={distance}
          on={(distance) => set({ distance })}
        />
        <Select
          label="Объект"
          items={venues}
          value={venue}
          on={(venue) => set({ venue })}
        />
        <Select
          label="Хронометраж"
          items={timings}
          value={timing}
          on={(timing) => set({ timing })}
        />
      </div>
      <section className="card">
        <div className="title mb-4">
          <h2>Бег · {dist(distance)}</h2>
          {a && <b>Рекорд в этих условиях · {fmt(pb?.time)}</b>}
        </div>
        <p className="hint">
          Нормативы служат ориентиром для оценки времени. По ним нельзя
          подтвердить спортивный разряд.
        </p>
        {a && !a.sex && <p>Для сопоставления укажите пол в профиле.</p>}
        {!rules.length ? (
          <Empty text="Для этих условий нормативов нет" />
        ) : (
          <div className="norms">
            {[...rules].reverse().map((r) => (
              <div
                key={r.level}
                className={
                  'norm ' +
                  (score?.current === r
                    ? 'hit'
                    : score?.next === r
                      ? 'target'
                      : '')
                }
              >
                <b>{levels[r.level]}</b>
                <span>
                  {r.minAge}–{r.maxAge} лет
                  {r.maxWind != null ? ' · ветер ≤ ' + r.maxWind + ' м/с' : ''}
                </span>
                <strong>{fmt(r.time)}</strong>
                {score?.current === r ? (
                  <span className="row">
                    <CheckCircle2 />
                    Соответствует нормативу
                  </span>
                ) : score?.next === r ? (
                  <span className="row">
                    <Target />
                    Следующий уровень
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  )
}
