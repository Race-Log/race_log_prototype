import { createContext, useContext, ReactNode } from 'react'
import { ChevronDown, Inbox, X } from 'lucide-react'
import * as Dialog from '@radix-ui/react-dialog'
import { Data, Result, periods, today } from '@/lib/sport'
import { Button } from './ui/button'
export const pages = ['Обзор', 'Группы', 'Результаты', 'Аналитика', 'Нормативы']
export const year = +today().slice(0, 4)
export type Query = Record<string, string>
export type Modal = { type: string; id?: string; r?: Result; pair?: Result[] }
export type State = {
  d: Data
  coach: boolean
  q: Query
  go: (q: Query, replace?: boolean) => void
  set: (q: Query) => void
  open: (m: Modal | null) => void
  reload: () => Promise<void>
  logout: () => void
  dist: (n: number) => string
}
export const Context = createContext<State>(null!)
export const useApp = () => useContext(Context)
export async function api<T = Record<string, string>>(
  action: string,
  data?: unknown,
): Promise<T> {
  const res = await fetch(
    '/api/' + action,
    data
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Journal': '1' },
          body: JSON.stringify(data),
        }
      : { cache: 'no-store' },
  )
  const body = await res.json()
  if (!res.ok) throw Error(body.error || 'Ошибка запроса')
  return body
}
export function message(e: unknown) {
  return e instanceof Error && /[а-я]/i.test(e.message)
    ? e.message
    : 'Ошибка соединения. Повторите попытку'
}
export function Brand() {
  return (
    <div className="brand">
      <svg width="38" height="38" viewBox="0 0 40 40" aria-hidden>
        <rect width="40" height="40" rx="11" fill="#2563eb" />
        <path
          d="M5 23h2c9 0 6-13 17-13h10M6 29h3c12 0 9-13 17-13h6M17 30c6-2 5-8 11-8h2"
          stroke="white"
          strokeWidth="3.4"
          fill="none"
        />
      </svg>
      Журнал Забегов
    </div>
  )
}
export function Sheet({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  return (
    <Dialog.Root open onOpenChange={(v) => !v && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content aria-describedby={undefined} className="sheet">
          <div className="row between">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close aria-label="Закрыть" className="icon">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Avatar({ name }: { name: string }) {
  return (
    <span className={'avatar a' + (name.charCodeAt(name.length - 2) % 5)}>
      {name
        .split(' ')
        .slice(0, 2)
        .map((s) => s[0])
        .join('')
        .toUpperCase()}
    </span>
  )
}
export function Select({
  items,
  value,
  on,
  label,
  icon,
  first,
}: {
  items: (string | { id: string | number; name: string })[]
  value?: string | number
  on: (v: string) => void
  label: string
  icon?: ReactNode
  first?: string
}) {
  return (
    <div className={'select ' + (icon ? 'hasIcon' : '')}>
      {icon}
      <select
        aria-label={label}
        value={value ?? ''}
        onChange={(e) => on(e.target.value)}
      >
        {first && <option value="">{first}</option>}
        {items.map((i) =>
          typeof i === 'string' ? (
            <option key={i}>{i}</option>
          ) : (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ),
        )}
      </select>
      <ChevronDown />
    </div>
  )
}
export function Period({
  value,
  on,
}: {
  value: string
  on: (q: Query) => void
}) {
  const { q } = useApp()
  return (
    <>
      <Select
        label="Период"
        items={periods}
        value={value}
        on={(period) => on({ period })}
        icon={<CalendarDays />}
      />
      {value === periods[6] && (
        <div className="dates">
          <input
            aria-label="Начало периода"
            type="date"
            value={q.start || ''}
            onChange={(e) => on({ start: e.target.value })}
          />
          <input
            aria-label="Конец периода"
            type="date"
            value={q.end || ''}
            onChange={(e) => on({ end: e.target.value })}
          />
        </div>
      )}
    </>
  )
}
import { CalendarDays, Plus } from 'lucide-react'
export function Add({ id }: { id?: string }) {
  const { open, coach, d } = useApp()
  return (
    <Button
      variant="default"
      className="add"
      onClick={() =>
        open(
          coach && !d.people.length
            ? { type: d.groups.length ? 'athlete' : 'group' }
            : { type: 'result', id },
        )
      }
    >
      <Plus />
      Добавить результат
    </Button>
  )
}
export function Empty({
  text = 'Пока нет результатов',
  children,
}: {
  text?: string
  children?: ReactNode
}) {
  return (
    <div className="empty">
      <Inbox />
      <b>{text}</b>
      {children}
    </div>
  )
}
export function Loading() {
  return (
    <div aria-label="Загрузка" className="skeleton animate-pulse">
      <div />
      <div />
      <div />
    </div>
  )
}
export function ErrorBox({
  error,
  retry,
}: {
  error: string
  retry: () => void
}) {
  return (
    <div className="empty">
      <span className="red">{error}</span>
      <Button onClick={retry}>Повторить</Button>
    </div>
  )
}
export const dateRu = (s: string) =>
  new Date(s)
    .toLocaleDateString('ru', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    })
    .replace(' г.', '')
    .replace('.', '')
export const color = (n: number) => (n > 0 ? 'green' : n < 0 ? 'red' : 'muted')
