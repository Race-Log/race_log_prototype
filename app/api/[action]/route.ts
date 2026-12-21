import { NextRequest, NextResponse } from 'next/server'
import { randomBytes, createHash } from 'node:crypto'
import { compare, hash } from 'bcryptjs'
import { Prisma, User } from '@prisma/client'
import { z } from 'zod'
import { db } from '@/lib/db'
import { parseTime, venues, timings, sexes, today } from '@/lib/sport'
import { valid, canEdit } from '@/lib/access'
type Context = { params: Promise<{ action: string }> }
const demo = process.env.DEMO_MODE === 'true'
const token = () => randomBytes(32).toString('hex')
const digest = (s: string) => createHash('sha256').update(s).digest('hex')
const cookie = {
  httpOnly: true,
  path: '/',
  secure: process.env.SECURE_COOKIE === 'true',
  sameSite: 'lax' as const,
  maxAge: 2592000,
}
const answer = (x: unknown, status = 200) =>
  NextResponse.json(x, { status, headers: { 'Cache-Control': 'no-store' } })
function fail(message = 'Доступ закрыт', status = 403): never {
  throw answer({ error: message }, status)
}
function error(e: unknown) {
  if (e instanceof Response) return e
  if (e instanceof z.ZodError)
    return answer(
      {
        error: e.issues[0].message.match(/[а-я]/i)
          ? e.issues[0].message
          : 'Проверьте поля формы',
      },
      400,
    )
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === 'P2002')
      return answer({ error: 'Логин уже занят или запись уже существует' }, 409)
    if (['P2025', 'P2003', 'P2034'].includes(e.code))
      return answer({ error: 'Данные изменились. Обновите страницу' }, 409)
  }
  console.error(e)
  return answer(
    { error: 'Не удалось обработать запрос. Попробуйте ещё раз' },
    500,
  )
}
async function session(req: NextRequest) {
  const s = await db.session.findUnique({
    where: { hash: digest(req.cookies.get('journal')?.value || '') },
    include: { user: true },
  })
  if (s && s.expires > new Date() && (!s.user.demo || demo)) return s.user
}
const scope = (u: User): Prisma.AthleteProfileWhereInput =>
  u.role === 'coach'
    ? { membership: { active: true, group: { ownerId: u.id } } }
    : { userId: u.id }
const date = z.iso
  .date()
  .refine(
    (s) => s >= '1900-01-01' && s <= today(),
    'Проверьте дату выступления',
  )
const required = z
  .string()
  .trim()
  .min(1, 'Заполните обязательное поле')
  .max(140, 'Не более 140 символов')
const optional = z.string().trim().max(160).nullish()
const empty = (v: unknown) => (v === '' || v == null ? null : v)
const profile = z.object({
  name: required,
  sex: z.preprocess(empty, z.enum(sexes).nullable()),
  birth: z.preprocess(
    empty,
    z.coerce.number().int().min(1900).max(+today().slice(0, 4)).nullable(),
  ),
  main: z.coerce.number().int().positive(),
})
export async function GET(req: NextRequest, c: Context) {
  try {
    const { action } = await c.params,
      q = req.nextUrl.searchParams
    if (action === 'health') {
      await db.$queryRaw`SELECT 1`
      return answer({ ok: true })
    }
    const u = await session(req)
    if (action === 'invite') {
      const inv = await db.invitation.findUnique({
        where: { token: q.get('token') || '' },
        include: {
          athlete: {
            include: {
              membership: { include: { group: { include: { owner: true } } } },
            },
          },
        },
      })
      const m = inv?.athlete.membership
      if (!inv || !valid(inv) || !m?.active || inv.athlete.userId)
        fail(
          'Приглашение недействительно, отозвано или срок действия истёк',
          410,
        )
      return answer({
        name: inv.athlete.name,
        group: m.group.name,
        coach: m.group.owner.name,
      })
    }
    if (!u) {
      if (action === 'data') return answer({ demo })
      fail('Войдите в журнал', 401)
    }
    const coach = u.role === 'coach'
    if (action === 'history') {
      const group = q.get('group') || undefined,
        athleteId = q.get('person') || undefined
      if (
        group &&
        (!coach ||
          !(await db.trainingGroup.count({
            where: { id: group, ownerId: u.id },
          })))
      )
        fail()
      if (
        athleteId &&
        !(await db.athleteProfile.count({
          where: { ...scope(u), id: athleteId },
        }))
      )
        fail()
      const start = q.get('start'),
        end = q.get('end')
      const where: Prisma.PerformanceWhereInput = {
        athlete: {
          ...scope(u),
          ...(group ? { membership: { active: true, groupId: group } } : {}),
        },
        athleteId,
        distance: Number(q.get('distance')) || undefined,
        venue: q.get('venue') || undefined,
        event: {
          contains: (q.get('search') || '').slice(0, 140),
          mode: 'insensitive',
        },
        date: {
          gte: start ? new Date(z.iso.date().parse(start)) : undefined,
          lte: end ? new Date(z.iso.date().parse(end)) : undefined,
        },
        id: q.get('id') || undefined,
      }
      const [rows, count] = await db.$transaction([
        db.performance.findMany({
          where,
          orderBy: [{ date: 'desc' }, { created: 'desc' }, { id: 'desc' }],
          take: 12,
          skip: z.coerce
            .number()
            .int()
            .min(0)
            .max(1000000)
            .parse(q.get('skip')),
        }),
        db.performance.count({ where }),
      ])
      return answer({
        rows: rows.map((r) => ({
          ...r,
          date: r.date.toISOString().slice(0, 10),
        })),
        count,
      })
    }
    if (action !== 'data') fail()
    const [groups, people, disc, races, rules, versions] =
      await db.$transaction([
        db.trainingGroup.findMany({
          where: coach
            ? { ownerId: u.id }
            : {
                members: { some: { active: true, athlete: { userId: u.id } } },
              },
          include: { owner: { select: { name: true } } },
          orderBy: { id: 'asc' },
        }),
        db.athleteProfile.findMany({
          where: scope(u),
          include: {
            membership: true,
            invitations: coach
              ? {
                  where: {
                    used: false,
                    revoked: false,
                    expires: { gt: new Date() },
                  },
                }
              : false,
          },
          orderBy: { id: 'asc' },
        }),
        db.discipline.findMany({ orderBy: { id: 'asc' } }),
        db.performance.findMany({
          where: { athlete: scope(u) },
          select: {
            id: true,
            athleteId: true,
            date: true,
            time: true,
            distance: true,
            venue: true,
            timing: true,
            wind: true,
            event: true,
            place: true,
          },
          orderBy: [{ date: 'asc' }, { created: 'asc' }, { id: 'asc' }],
        }),
        db.rankStandard.findMany({ orderBy: { level: 'asc' } }),
        db.rankStandardVersion.findMany({ orderBy: { start: 'desc' } }),
      ])
    return answer({
      demo,
      user: { name: u.name, login: u.login, id: u.id, role: u.role },
      groups: groups.map((g) => ({
        ...g,
        coach: g.owner.name,
        owner: undefined,
      })),
      people: people.map((a) => ({
        id: a.id,
        name: a.name,
        sex: a.sex,
        birth: a.birth,
        main: a.main,
        group: a.membership?.active ? a.membership.groupId : '',
        active: !!a.membership?.active,
        connected: !!a.userId,
        token: a.invitations?.[0]?.token,
      })),
      disc,
      races: races.map((r) => ({
        ...r,
        date: r.date.toISOString().slice(0, 10),
      })),
      rules,
      versions,
    })
  } catch (e) {
    return error(e)
  }
}
async function login(action: string, raw: unknown) {
  const { login, password, role } = z
    .object({
      login: z
        .string()
        .trim()
        .toLowerCase()
        .regex(
          /^[a-zа-яё0-9_.-]{3,32}$/u,
          'Логин от 3 до 32 символов, без пробелов',
        ),
      password: z
        .string()
        .min(6, 'Пароль от 6 символов')
        .refine(
          (v) => Buffer.byteLength(v) <= 72 && !!v.trim(),
          'Пароль не должен быть пустым или длиннее 72 байт',
        ),
      role: z.enum(['coach', 'athlete']).optional(),
    })
    .parse(raw)
  const key = digest(login)
  await db.attempt.deleteMany({ where: { expires: { lt: new Date() } } })
  const limit = await db.attempt.upsert({
    where: { key },
    create: { key, count: 1, expires: new Date(Date.now() + 600000) },
    update: { count: { increment: 1 } },
  })
  if (limit.count > 10)
    fail('Слишком много попыток. Повторите через 10 минут', 429)
  let u = await db.user.findUnique({ where: { login } })
  if (action === 'register') {
    if (!role || ['coach', 'athlete'].includes(login) || u)
      fail('Логин уже занят', 409)
    u = await db.user.create({
      data: {
        role,
        login,
        name: login,
        password: await hash(password, 11),
        profile:
          role === 'athlete'
            ? { create: { name: login, main: 100 } }
            : undefined,
      },
    })
  } else if (!u || (u.demo && !demo) || !(await compare(password, u.password)))
    fail('Неверный логин или пароль', 401)
  await db.attempt.deleteMany({ where: { key } })
  return u
}
async function accept(u: User, t: string, merge: boolean) {
  if (u.role !== 'athlete') fail()
  return db.$transaction(
    async (tx) => {
      const inv = await tx.invitation.findUnique({
        where: { token: t },
        include: { athlete: { include: { membership: true } } },
      })
      if (
        !inv ||
        !valid(inv) ||
        !inv.athlete.membership?.active ||
        inv.athlete.userId
      )
        fail('Приглашение уже использовано или недействительно', 410)
      const old = await tx.athleteProfile.findUniqueOrThrow({
        where: { userId: u.id },
        include: { membership: true, _count: { select: { results: true } } },
      })
      if (old.membership?.active)
        fail('Вы уже в группе. Сначала попросите тренера исключить вас из неё')
      if (old._count.results && !merge)
        fail('Подтвердите объединение истории', 409)
      await tx.invitation.update({
        where: { token: t, used: false, revoked: false },
        data: { used: true },
      })
      await tx.performance.updateMany({
        where: { athleteId: old.id },
        data: { athleteId: inv.athleteId },
      })
      await tx.athleteProfile.delete({ where: { id: old.id } })
      await tx.athleteProfile.update({
        where: { id: inv.athleteId, AND: { userId: null } },
        data: {
          userId: u.id,
          birth: inv.athlete.birth ?? old.birth,
          sex: inv.athlete.sex ?? old.sex,
        },
      })
      await tx.user.update({
        where: { id: u.id },
        data: { name: inv.athlete.name },
      })
      return { ok: true }
    },
    { isolationLevel: 'Serializable' },
  )
}
export async function POST(req: NextRequest, c: Context) {
  try {
    const { action } = await c.params
    const origin = req.headers.get('origin')
    if (
      !origin ||
      new URL(origin).host !== req.headers.get('host') ||
      req.headers.get('x-journal') !== '1' ||
      !req.headers.get('content-type')?.startsWith('application/json')
    )
      fail('Запрос отклонён')
    const b = z
      .record(z.string(), z.unknown())
      .parse(await req.json().catch(() => null))
    if (['login', 'register', 'demo'].includes(action)) {
      const u =
        action === 'demo'
          ? demo
            ? await db.user.findFirst({
                where: {
                  login: z.enum(['coach', 'athlete']).parse(b.role),
                  demo: true,
                },
              })
            : null
          : await login(action, b)
      if (!u) fail()
      await db.session.deleteMany({ where: { expires: { lt: new Date() } } })
      const value = token()
      await db.session.create({
        data: {
          hash: digest(value),
          userId: u.id,
          expires: new Date(Date.now() + cookie.maxAge * 1000),
        },
      })
      const res = answer({ ok: true })
      res.cookies.set('journal', value, cookie)
      return res
    }
    if (action === 'logout') {
      await db.session.deleteMany({
        where: { hash: digest(req.cookies.get('journal')?.value || '') },
      })
      const res = answer({ ok: true })
      res.cookies.delete('journal')
      return res
    }
    const u = await session(req)
    if (!u) fail('Войдите заново', 401)
    if (action === 'accept')
      return answer(await accept(u, required.parse(b.token), b.merge === true))
    const id = required.optional().parse(b.id)
    const coach = u.role === 'coach'
    return answer(
      await db.$transaction(
        async (tx) => {
          if (action === 'profile') {
            const name = required.parse(b.name)
            await tx.user.update({
              where: { id: u.id },
              data: {
                name,
                profile: coach ? undefined : { update: profile.parse(b) },
              },
            })
            return { ok: true }
          }
          if (action === 'result' || action === 'delete') {
            const prev = id
              ? await tx.performance.findFirst({
                  where: { id, athlete: scope(u) },
                  include: {
                    athlete: {
                      select: {
                        membership: {
                          select: { group: { select: { ownerId: true } } },
                        },
                      },
                    },
                  },
                })
              : null
            if (
              id &&
              (!prev ||
                !canEdit(
                  u,
                  prev.authorId,
                  prev.athlete.membership?.group.ownerId,
                ))
            )
              fail()
            if (action === 'delete') {
              if (!prev) fail()
              await tx.performance.delete({ where: { id } })
              return { ok: true }
            }
            const athlete = await tx.athleteProfile.findFirst({
              where: {
                ...scope(u),
                id: coach ? required.parse(b.athleteId) : undefined,
              },
            })
            if (!athlete || (prev && prev.athleteId !== athlete.id)) fail()
            if (!coach && b.athleteId && b.athleteId !== athlete.id) fail()
            const time = parseTime(required.parse(b.time))
            if (!time) fail('Проверьте время. Например, 1:54,32', 400)
            const data = z
              .object({
                event: required,
                distance: z.coerce.number().int().positive(),
                date: date.transform((s) => new Date(s)),
                place: z.preprocess(
                  empty,
                  z.coerce.number().int().positive().max(999999).nullable(),
                ),
                city: optional,
                weather: optional,
                category: optional,
                note: z.string().max(2000).nullish(),
                venue: z.preprocess(empty, z.enum(venues).nullable()),
                timing: z.preprocess(empty, z.enum(timings).nullable()),
                wind: z.preprocess(
                  empty,
                  z.coerce.number().min(-40).max(40).nullable(),
                ),
              })
              .parse(b)
            if (data.distance > 200) data.wind = null
            const payload = { ...data, time, athleteId: athlete.id }
            const before = await tx.performance.aggregate({
              where: { athleteId: athlete.id, distance: data.distance },
              _min: { time: true },
            })
            const row = prev
              ? await tx.performance.update({ where: { id }, data: payload })
              : await tx.performance.create({
                  data: { ...payload, authorId: u.id },
                })
            return {
              id: row.id,
              record: !!before._min.time && time < before._min.time,
            }
          }
          if (!coach) fail()
          if (action === 'group') {
            const data = z
              .object({
                name: required,
                description: z.string().max(600).optional(),
              })
              .parse(b)
            return id
              ? tx.trainingGroup.update({ where: { id, ownerId: u.id }, data })
              : tx.trainingGroup.create({ data: { ...data, ownerId: u.id } })
          }
          if (action === 'athlete' && !id) {
            const groupId = required.parse(b.groupId)
            if (
              !(await tx.trainingGroup.count({
                where: { id: groupId, ownerId: u.id },
              }))
            )
              fail()
            return tx.athleteProfile.create({
              data: {
                ...profile.parse(b),
                membership: { create: { groupId } },
              },
            })
          }
          if (!id) fail()
          const a = await tx.athleteProfile.findFirst({
            where: { ...scope(u), id },
          })
          if (!a) fail()
          if (action === 'athlete')
            return tx.athleteProfile.update({
              where: { id },
              data: profile.parse(b),
            })
          if (!['remove', 'invite', 'revoke'].includes(action)) fail()
          await tx.invitation.updateMany({
            where: { athleteId: id, used: false },
            data: { revoked: true },
          })
          if (action === 'remove')
            return tx.groupMembership.update({
              where: { athleteId: id },
              data: { active: false },
            })
          if (action === 'invite') {
            if (a.userId) fail()
            return tx.invitation.create({
              data: {
                token: token(),
                athleteId: id,
                expires: new Date(Date.now() + 604800000),
              },
            })
          }
          return { ok: true }
        },
        { isolationLevel: 'Serializable' },
      ),
    )
  } catch (e) {
    return error(e)
  }
}
