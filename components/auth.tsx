import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import {
  Eye,
  EyeOff,
  UserRound,
  LockKeyhole,
  ClipboardList,
  Footprints,
  ArrowRight,
} from 'lucide-react'
import { api, Brand, message } from './shared'
import { Button } from './ui/button'
import type { Data } from '@/lib/sport'
export type Invite = {
  name: string
  group: string
  coach: string
  error?: string
}
function Track() {
  return (
    <svg
      className="track"
      aria-hidden
      viewBox="0 0 1440 900"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="ink" x1="0" x2="0.9" y1="1" y2="0">
          <stop stopColor="#82b3ff" />
          <stop offset=".5" stopColor="#b7d3ff" />
          <stop offset="1" stopColor="#8bb9ff" />
        </linearGradient>
      </defs>
      {Array.from({ length: 9 }, (_, i) => (
        <path
          key={i}
          d={`M -100 ${540 + i * 51} C 290 ${740 + i * 48}, 760 ${763 + i * 47}, 1140 ${460 + i * 52} S 1410 ${50 + i * 62}, 1620 ${-20 + i * 65}`}
          fill="none"
          stroke="url(#ink)"
          strokeWidth={i === 0 || i === 8 ? 2 : 1.4}
        />
      ))}
      <path
        d="M -100 540 C 290 740 760 763 1140 460 S 1410 50 1620 -20 L 1620 45 C 1410 112 1520 209 1140 512 C 760 810 290 788 -100 591Z"
        fill="#4285ff"
        opacity=".08"
      />
      <path
        d="M158 639l-67 261M165 642l-66 258"
        stroke="#9bbff8"
        strokeWidth="2"
      />
      {[1, 2, 3, 4, 5].map((v, i) => (
        <text
          key={i}
          x={178 - i * 12}
          y={681 + i * 46}
          transform={`rotate(14 ${178 - i * 12} ${681 + i * 46})`}
          fill="#8eb7f5"
          fontStyle="italic"
          fontWeight="600"
          fontSize="27"
        >
          {v}
        </text>
      ))}
    </svg>
  )
}
export function Auth({
  demo,
  invite,
  token,
  d,
  reload,
  logout,
}: {
  demo: boolean
  invite?: Invite
  token?: string
  d?: Data
  reload: () => Promise<void>
  logout: () => void
}) {
  const router = useRouter()
  const [reg, mode] = useState(false),
    [role, choose] = useState(token ? 'athlete' : 'coach'),
    [show, toggle] = useState(false),
    [err, error] = useState(''),
    [busy, wait] = useState(false),
    [merge, check] = useState(false)
  const { register, handleSubmit } = useForm()
  async function submit(action: string, data: unknown) {
    if (busy) return
    wait(true)
    error('')
    try {
      await api(action, data)
      if (action === 'accept') router.replace('/')
      else await reload()
    } catch (e) {
      error(message(e))
    } finally {
      wait(false)
    }
  }
  return (
    <main className="welcome">
      <Track />
      <div className="access">
        <Brand />
        <section className="card login">
          {invite && (
            <div className="invitation">
              {invite.error || (
                <>
                  <h2>{invite.group}</h2>
                  <p>Тренер — {invite.coach}</p>
                  <p>Спортсмен — {invite.name}</p>
                </>
              )}
            </div>
          )}
          {invite?.error ? (
            <Link href="/">Вернуться в журнал</Link>
          ) : d ? (
            <div className="stack">
              <h1>Приглашение в группу</h1>
              {d.user.role === 'coach' ? (
                <p>Войдите как спортсмен, чтобы принять приглашение.</p>
              ) : (
                <>
                  <p>
                    После подключения тренер увидит ваши результаты. В профиле
                    будет имя из карточки.
                  </p>
                  {!!d.races.length && (
                    <label className="row">
                      <input
                        type="checkbox"
                        checked={merge}
                        onChange={(e) => check(e.target.checked)}
                      />
                      Объединить мою историю ({d.races.length}) с карточкой
                      тренера
                    </label>
                  )}
                  <Button
                    variant="default"
                    disabled={busy || (!!d.races.length && !merge)}
                    onClick={() => submit('accept', { token, merge })}
                  >
                    Принять приглашение
                  </Button>
                </>
              )}
              <Button onClick={logout}>Выйти из аккаунта</Button>
            </div>
          ) : (
            <>
              <h1>{reg ? 'Регистрация' : 'Вход в журнал'}</h1>
              <p className="sub">
                {reg ? 'Уже есть аккаунт?' : 'Нет аккаунта?'}{' '}
                <button
                  onClick={() => {
                    mode(!reg)
                    error('')
                  }}
                >
                  {reg ? 'Войти' : 'Зарегистрироваться'}
                </button>
              </p>
              <form
                className="stack"
                onSubmit={handleSubmit((v) =>
                  submit(reg ? 'register' : 'login', { ...v, role }),
                )}
              >
                {reg && !token && (
                  <div className="tabs">
                    {['Тренер', 'Спортсмен'].map((n, i) => (
                      <button
                        type="button"
                        key={n}
                        className={
                          role === (i ? 'athlete' : 'coach') ? 'chosen' : ''
                        }
                        onClick={() => choose(i ? 'athlete' : 'coach')}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                )}
                <label>
                  Логин
                  <div className="field">
                    <UserRound />
                    <input
                      {...register('login')}
                      autoCapitalize="none"
                      autoComplete="username"
                      required
                      placeholder="Введите логин"
                    />
                  </div>
                </label>
                <label>
                  Пароль
                  <div className="field">
                    <LockKeyhole />
                    <input
                      {...register('password')}
                      required
                      autoComplete={reg ? 'new-password' : 'current-password'}
                      placeholder={
                        reg ? 'Минимум 6 символов' : 'Введите пароль'
                      }
                      type={show ? 'text' : 'password'}
                    />
                    <button
                      type="button"
                      aria-label={show ? 'Скрыть пароль' : 'Показать пароль'}
                      className="icon"
                      onClick={() => toggle(!show)}
                    >
                      {show ? <EyeOff /> : <Eye />}
                    </button>
                  </div>
                </label>
                <Button variant="default" type="submit" disabled={busy}>
                  {busy ? 'Загрузка…' : reg ? 'Создать аккаунт' : 'Войти'}
                  <ArrowRight />
                </Button>
              </form>
              {demo && !reg && !token && (
                <>
                  <div className="divider">Быстрый вход</div>
                  <div className="duo">
                    <Button
                      disabled={busy}
                      onClick={() => submit('demo', { role: 'coach' })}
                    >
                      <ClipboardList />
                      Войти как тренер
                    </Button>
                    <Button
                      disabled={busy}
                      onClick={() => submit('demo', { role: 'athlete' })}
                    >
                      <Footprints />
                      Войти как спортсмен
                    </Button>
                  </div>
                </>
              )}
            </>
          )}
          {err && (
            <p className="red mt-4" role="alert">
              {err}
            </p>
          )}
        </section>
      </div>
    </main>
  )
}
