'use client'
import { useState, useEffect, useCallback } from 'react'
import {
  LayoutDashboard,
  UsersRound,
  Timer,
  ChartNoAxesCombined,
  Medal,
  LogOut,
  ChevronsUpDown,
} from 'lucide-react'
import { toast } from 'sonner'
import { Data } from '@/lib/sport'
import {
  Context,
  Avatar,
  Brand,
  Loading,
  ErrorBox,
  api,
  message,
  pages,
  Query,
  Modal,
} from './shared'
import { Auth, Invite } from './auth'
import { Groups, Standards } from './directory'
import { History } from './history'
import { Editor } from './editor'
import { Dashboard } from './dashboard'
const read = () => Object.fromEntries(new URLSearchParams(location.search))
export default function Journal({ token }: { token?: string }) {
  const [data, save] = useState<Data & { demo: boolean }>(),
    [invite, info] = useState<Invite>(),
    [err, error] = useState(''),
    [q, query] = useState<Query>({}),
    [modal, open] = useState<Modal | null>(null)
  const reload = useCallback(async () => {
    error('')
    try {
      if (token)
        await api<Invite>('invite?token=' + encodeURIComponent(token))
          .then(info)
          .catch((e) => info({ error: message(e) } as Invite))
      save(await api<Data & { demo: boolean }>('data'))
    } catch (e) {
      error(message(e))
    }
  }, [token])
  useEffect(() => {
    const sync = () => {
      query(read())
      open(null)
    }
    sync()
    void reload()
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [reload])
  const go = (next: Query, replace = false) => {
    const params = new URLSearchParams(
      Object.entries(next).filter(([, v]) => v),
    )
    window.history[replace ? 'replaceState' : 'pushState'](
      null,
      '',
      params.size ? '/?' + params : '/',
    )
    query(next)
    open(null)
    if (!replace) scrollTo(0, 0)
  }
  const logout = async () => {
    try {
      await api('logout', {})
      location.href = token ? location.pathname : '/'
    } catch (e) {
      toast.error(message(e))
    }
  }
  if (err) return <ErrorBox error={err} retry={reload} />
  if (!data) return <Loading />
  if (!data.user || token)
    return (
      <Auth
        demo={data.demo}
        invite={invite}
        token={token}
        d={data.user ? data : undefined}
        reload={reload}
        logout={logout}
      />
    )
  const d = data,
    coach = d.user.role === 'coach',
    page = Number(q.page) || 0
  const profile = (
    <button
      className="user row"
      aria-label="Профиль"
      onClick={() => open({ type: 'profile' })}
    >
      <Avatar name={d.user.name} />
      <span>
        {d.user.name}
        <small>{coach ? 'Тренер' : 'Спортсмен'}</small>
      </span>
      <ChevronsUpDown />
    </button>
  )
  const denied =
    (q.group && !d.groups.some((g) => g.id === q.group)) ||
    (q.person && !d.people.some((p) => p.id === q.person)) ||
    (!coach && page === 1)
  return (
    <Context.Provider
      value={{
        d,
        coach,
        q,
        open,
        go,
        set: (v) => go({ ...q, skip: '', ...v }, true),
        reload,
        logout,
        dist: (n) => d.disc.find((i) => i.id === n)?.name || '—',
      }}
    >
      <aside>
        <Brand />
        <nav>
          {pages.map((label, i) => {
            const Icon = [
              LayoutDashboard,
              UsersRound,
              Timer,
              ChartNoAxesCombined,
              Medal,
            ][i]
            return (
              (coach || i !== 1) && (
                <button
                  key={i}
                  aria-current={page === i ? 'page' : undefined}
                  onClick={() => go({ page: String(i) })}
                >
                  <Icon />
                  {label}
                </button>
              )
            )
          })}
        </nav>
        <footer>
          {profile}
          <button className="exit row" onClick={logout}>
            <LogOut />
            Выйти
          </button>
        </footer>
      </aside>
      <header>
        <Brand />
        {profile}
      </header>
      <main className="workspace">
        <div className="page" key={page}>
          {denied ? (
            <ErrorBox error="Нет доступа к этим данным" retry={() => go({})} />
          ) : page === 1 && !q.person ? (
            <Groups />
          ) : page === 2 ? (
            <History />
          ) : page === 4 ? (
            <Standards />
          ) : (
            <Dashboard />
          )}
        </div>
      </main>
      {modal && <Editor key={modal.type} m={modal} />}
    </Context.Provider>
  )
}
