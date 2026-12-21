import { useState, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Copy, Trash2, Pencil, ChevronDown, Timer } from 'lucide-react'
import {
  Modal,
  Sheet,
  useApp,
  message,
  api,
  year,
  dateRu,
  color,
} from './shared'
import {
  assess,
  change,
  fmt,
  delta,
  num,
  Result,
  sexes,
  venues,
  timings,
  today,
  parseTime,
} from '@/lib/sport'
import { Button } from './ui/button'
function Details({ rows }: { rows: Result[] }) {
  const { d, dist, go, open, coach } = useApp()
  const [r, b] = rows,
    a = d.people.find((x) => x.id === r.athleteId)!
  const { diff, pct } = delta(r.time, b?.time || r.time)
  const values = (x: Result) => [
    x.event,
    dateRu(x.date),
    fmt(x.time),
    x.place,
    x.city,
    x.venue,
    x.weather,
    x.category,
    x.timing,
    x.wind && x.wind + ' м/с',
    assess(d, a, x).label,
    x.note,
  ]
  return (
    <div className="stack">
      <div className="row">
        <button
          className="link"
          onClick={() =>
            go(coach ? { page: '1', person: a.id } : { page: '0' })
          }
        >
          {a.name}
        </button>{' '}
        · {dist(r.distance)}
      </div>
      {b && (
        <div className="compare">
          <h2 className={color(diff)}>
            {change(diff)} · {num(pct)}%
          </h2>
          {rows.map((x) => (
            <div key={x.id} className="row">
              <b>{fmt(x.time)}</b>
              <i
                style={{
                  width: (x.time / Math.max(r.time, b.time)) * 75 + '%',
                }}
              />
            </div>
          ))}
        </div>
      )}
      <div className={'details ' + (b ? 'pair' : '')}>
        {[
          'Соревнование',
          'Дата',
          'Результат',
          'Место',
          'Город',
          'Объект',
          'Погода',
          'Категория',
          'Хронометраж',
          'Ветер',
          'Уровень по времени',
          'Комментарий',
        ].map((label, i) =>
          values(r)[i] || (b && values(b)[i]) ? (
            <div key={label}>
              <small>{label}</small>
              {rows.map((x) => (
                <b key={x.id}>{values(x)[i] || '—'}</b>
              ))}
            </div>
          ) : null,
        )}
      </div>
      {!b && (coach || d.user.id === r.authorId) && (
        <div className="row between">
          <Button onClick={() => open({ type: 'result', r })}>
            <Pencil />
            Изменить
          </Button>
          <Button
            variant="ghost"
            className="red"
            onClick={() => open({ type: 'delete', r })}
          >
            <Trash2 />
            Удалить
          </Button>
        </div>
      )}
    </div>
  )
}
function TimeInput({ initial }: { initial: string }) {
  const [v, set] = useState(initial)
  const el = useRef<HTMLInputElement>(null)
  function insert(c: string) {
    const pos = el.current?.selectionStart ?? v.length
    set(v.slice(0, pos) + c + v.slice(el.current?.selectionEnd ?? pos))
    el.current?.focus()
    requestAnimationFrame(() => el.current?.setSelectionRange(pos + 1, pos + 1))
  }
  return (
    <div>
      <label>
        Время финиша
        <div className="field time">
          <Timer />
          <input
            name="time"
            ref={el}
            value={v}
            inputMode="decimal"
            required
            autoComplete="off"
            placeholder="0:00,00"
            onChange={(e) => set(e.target.value)}
            onBlur={(e) => {
              if (e.relatedTarget?.closest('.phone')) return
              const n = parseTime(v)
              if (n) set(fmt(n))
            }}
          />
        </div>
      </label>
      <div className="row between">
        <small>Например, 11,24 или 1:54,32</small>
        <div className="row phone">
          <Button
            onMouseDown={(e) => e.preventDefault()}
            aria-label="Двоеточие"
            onClick={() => insert(':')}
          >
            :
          </Button>
          <Button
            onMouseDown={(e) => e.preventDefault()}
            aria-label="Запятая"
            onClick={() => insert(',')}
          >
            ,
          </Button>
        </div>
      </div>
    </div>
  )
}
export function Editor({ m }: { m: Modal }) {
  const { d, coach, open, go, q, reload, logout } = useApp()
  const { type: t, id, r } = m
  const a =
    d.people.find((x) => x.id === (r?.athleteId || id)) ||
    (!coach ? d.people[0] : undefined)
  const g = d.groups.find((x) => x.id === (t === 'group' ? id : q.group))
  const [error, err] = useState(''),
    [distance, choose] = useState(
      r?.distance || Number(q.distance) || a?.main || 100,
    )
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm()
  const labels: Record<string, string> = {
    profile: 'Профиль',
    athlete: id ? 'Карточка спортсмена' : 'Добавить спортсмена',
    group: id ? 'Изменить группу' : 'Создать группу',
    invite: 'Приглашение',
    remove: 'Исключить спортсмена?',
    delete: 'Удалить результат?',
    result: r ? 'Изменить результат' : 'Добавить результат',
    details: 'Подробности старта',
    pair: 'Сравнение выступлений',
  }
  const link = a?.token ? location.origin + '/invite/' + a.token : ''
  const copy = async () => {
    try {
      if (navigator.clipboard) await navigator.clipboard.writeText(link)
      else {
        document.querySelector<HTMLInputElement>('#inv')?.select()
        if (!document.execCommand('copy')) throw Error()
      }
      toast.success('Ссылка скопирована')
    } catch {
      err('Выделите и скопируйте ссылку вручную')
    }
  }
  const send = handleSubmit(async (values, e) => {
    if (isSubmitting) return
    err('')
    const data = { ...values, id: t === 'result' ? r?.id : r?.id || id }
    try {
      if (t === 'result') {
        const v = new FormData(e!.target as HTMLFormElement).get(
          'time',
        ) as string
        if (!parseTime(v))
          throw Error('Некорректное время. Проверьте минуты, секунды и сотые')
        Object.assign(data, {
          time: v,
          distance,
          athleteId:
            r?.athleteId ||
            new FormData(e!.target as HTMLFormElement).get('athleteId'),
        })
      }
      if (t === 'athlete' && !id)
        Object.assign(data, { groupId: g?.id || d.groups[0]?.id })
      const action = t === 'invite' && link ? 'revoke' : t
      const res = await api(action, data)
      toast.success(
        res.record
          ? 'Установлен новый личный рекорд'
          : t === 'result'
            ? 'Результат сохранён'
            : action === 'revoke'
              ? 'Приглашение отозвано'
              : t === 'invite'
                ? 'Приглашение создано'
                : t === 'delete'
                  ? 'Результат удалён'
                  : t === 'remove'
                    ? 'Спортсмен исключён'
                    : 'Изменения сохранены',
      )
      await reload()
      if (t === 'group') go({ page: '1', group: res.id })
      else if (t === 'remove' || (t === 'athlete' && !id))
        go({ page: '1', group: g?.id || d.groups[0]?.id })
      else if (
        t === 'result' &&
        (!coach || q.page === '1') &&
        q.page !== '2' &&
        !r
      )
        go(
          {
            page: q.page || '0',
            person: q.person || '',
            group: q.group || '',
            period: 'Всё время',
            distance: String(distance),
          },
          true,
        )
      else if (action !== 'invite') open(null)
    } catch (e) {
      err(message(e))
    }
  })
  const danger = ['delete', 'remove'].includes(t)
  return (
    <Sheet title={labels[t]} close={() => open(null)}>
      {m.pair || t === 'details' ? (
        <Details rows={m.pair || [r!]} />
      ) : (
        <form className="stack" onSubmit={send}>
          {t === 'group' && (
            <>
              <label>
                Название группы
                <input required {...register('name')} defaultValue={g?.name} />
              </label>
              <label>
                Описание
                <textarea
                  {...register('description')}
                  defaultValue={g?.description}
                />
              </label>
            </>
          )}
          {(t === 'profile' || t === 'athlete') && (
            <>
              <label>
                Имя и фамилия
                <input
                  {...register('name')}
                  required
                  defaultValue={
                    a?.name || (!coach || t === 'profile' ? d.user.name : '')
                  }
                />
              </label>
              {(!coach || t === 'athlete') && (
                <>
                  <div className="duo">
                    <label>
                      Пол
                      <select {...register('sex')} defaultValue={a?.sex || ''}>
                        <option value="">Не указан</option>
                        {sexes.map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Год рождения
                      <input
                        type="number"
                        min="1900"
                        max={year}
                        {...register('birth')}
                        defaultValue={a?.birth || ''}
                      />
                    </label>
                  </div>
                  <label>
                    Основная дисциплина
                    <select {...register('main')} defaultValue={a?.main || 100}>
                      {d.disc.map((x) => (
                        <option value={x.id} key={x.id}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}
              {t === 'profile' && <p>Логин · {d.user.login}</p>}
            </>
          )}
          {t === 'invite' && (
            <>
              <p>
                Персональное приглашение для {a?.name}. Передайте ссылку только
                этому спортсмену.
              </p>
              {link ? (
                <>
                  <input
                    id="inv"
                    readOnly
                    value={link}
                    onFocus={(e) => e.target.select()}
                  />
                  <Button variant="default" onClick={copy}>
                    <Copy />
                    Скопировать ссылку
                  </Button>
                </>
              ) : (
                <p>Ссылка будет действовать 7 дней.</p>
              )}
            </>
          )}
          {danger && (
            <p>
              {t === 'remove'
                ? 'Карточка исчезнет из группы. История сохранится, приглашения будут отозваны.'
                : 'Запись «' +
                  r?.event +
                  '» будет удалена без возможности восстановления.'}
            </p>
          )}
          {t === 'result' && (
            <>
              {coach && (
                <label>
                  Спортсмен
                  <select
                    {...register('athleteId')}
                    required
                    disabled={!!r}
                    defaultValue={a?.id || ''}
                    onChange={(e) =>
                      choose(
                        d.people.find((x) => x.id === e.target.value)?.main ||
                          100,
                      )
                    }
                  >
                    <option value="">Выберите спортсмена</option>
                    {d.people.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="duo">
                <label>
                  Дата
                  <input
                    {...register('date')}
                    required
                    type="date"
                    max={today()}
                    defaultValue={r?.date || today()}
                  />
                </label>
                <label>
                  Дисциплина
                  <select
                    value={distance}
                    onChange={(e) => choose(+e.target.value)}
                  >
                    {d.disc.map((x) => (
                      <option value={x.id} key={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                Соревнование
                <input
                  required
                  {...register('event')}
                  list="events"
                  defaultValue={r?.event}
                  placeholder="Название соревнования"
                />
              </label>
              <datalist id="events">
                {Array.from(new Set(d.races.map((x) => x.event))).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </datalist>
              <TimeInput initial={r ? fmt(r.time) : ''} />
              <details>
                <summary>
                  Дополнительная информация <ChevronDown />
                </summary>
                <div className="stack pt-3">
                  <div className="duo">
                    <label>
                      Место
                      <input
                        type="number"
                        min="1"
                        defaultValue={r?.place || ''}
                        {...register('place')}
                      />
                    </label>
                    <label>
                      Город
                      <input
                        defaultValue={r?.city || ''}
                        {...register('city')}
                      />
                    </label>
                  </div>
                  <label>
                    Тип объекта
                    <select
                      {...register('venue')}
                      defaultValue={r?.venue || ''}
                    >
                      <option value="">Не указан</option>
                      {venues.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Хронометраж
                    <select
                      {...register('timing')}
                      defaultValue={r?.timing || ''}
                    >
                      <option value="">Не указан</option>
                      {timings.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  {distance <= 200 && (
                    <label>
                      Ветер, м/с
                      <input
                        type="number"
                        step="0.1"
                        min="-40"
                        max="40"
                        defaultValue={r?.wind || ''}
                        {...register('wind')}
                      />
                    </label>
                  )}
                  <label>
                    Погода
                    <input
                      defaultValue={r?.weather || ''}
                      {...register('weather')}
                    />
                  </label>
                  <label>
                    Возрастная категория
                    <input
                      defaultValue={r?.category || ''}
                      {...register('category')}
                    />
                  </label>
                  <label>
                    Комментарий
                    <textarea
                      defaultValue={r?.note || ''}
                      {...register('note')}
                    />
                  </label>
                </div>
              </details>
            </>
          )}
          {error && (
            <p className="red" role="alert">
              {error}
            </p>
          )}
          <Button
            type="submit"
            variant={
              danger
                ? 'destructive'
                : link && t === 'invite'
                  ? 'outline'
                  : 'default'
            }
            disabled={isSubmitting}
          >
            {isSubmitting
              ? 'Сохранение…'
              : danger
                ? t === 'delete'
                  ? 'Удалить'
                  : 'Исключить'
                : t === 'invite'
                  ? link
                    ? 'Отозвать приглашение'
                    : 'Создать приглашение'
                  : t === 'result'
                    ? 'Сохранить результат'
                    : 'Сохранить'}
          </Button>
          {t === 'profile' && (
            <Button onClick={logout}>Выйти из аккаунта</Button>
          )}
        </form>
      )}
    </Sheet>
  )
}
