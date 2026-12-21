import { test, expect, APIRequestContext } from '@playwright/test'
test('Самостоятельная история, отзыв, явное объединение и права автора', async ({
  playwright,
  baseURL,
}) => {
  const coach = await playwright.request.newContext({ baseURL }),
    athlete = await playwright.request.newContext({ baseURL })
  function post(ctx: APIRequestContext, path: string, data: object) {
    return ctx.post('/api/' + path, {
      headers: { Origin: baseURL!, 'X-Journal': '1' },
      data,
    })
  }
  async function save(ctx: APIRequestContext, path: string, data: object) {
    const res = await post(ctx, path, data)
    expect(res.ok(), await res.text()).toBeTruthy()
    return res.json()
  }
  const stamp = Date.now()
  for (const [ctx, role] of [
    [coach, 'coach'],
    [athlete, 'athlete'],
  ] as const)
    await save(ctx, 'register', {
      login: role + stamp,
      password: 'local-testing',
      role,
    })
  const group = await save(coach, 'group', { name: 'Сборная' })
  const person = await save(coach, 'athlete', {
    name: 'Мария',
    main: 100,
    groupId: group.id,
  })
  const race = {
    event: 'Открытие сезона',
    time: '12,03',
    date: '2025-06-12',
    distance: 100,
    venue: 'Стадион',
    timing: 'Автоматический',
    wind: 0,
  }
  const own = await save(athlete, 'result', race)
  const foreign = await save(coach, 'result', {
    ...race,
    event: 'Закрытие сезона',
    athleteId: person.id,
  })
  const revoked = await save(coach, 'invite', { id: person.id })
  await save(coach, 'revoke', { id: person.id })
  expect(
    (
      await post(athlete, 'accept', { token: revoked.token, merge: true })
    ).status(),
  ).toBe(410)
  const { token } = await save(coach, 'invite', { id: person.id })
  expect((await post(athlete, 'accept', { token })).status()).toBe(409)
  await save(athlete, 'accept', { token, merge: true })
  const data = await (await athlete.get('/api/data')).json()
  expect(data.people).toHaveLength(1)
  expect(data.people[0].id).toBe(person.id)
  expect(data.races).toHaveLength(2)
  expect((await post(athlete, 'delete', { id: foreign.id })).status()).toBe(403)
  await save(athlete, 'result', { ...race, id: own.id, time: '11,73' })
  const res = await coach.get(
    '/api/history?start=2025-06-12&end=2025-06-12&search=Открытие',
  )
  expect((await res.json()).rows[0].time).toBe(1173)
  await save(coach, 'remove', { id: person.id })
  expect((await (await coach.get('/api/history')).json()).count).toBe(0)
  expect((await (await athlete.get('/api/history')).json()).count).toBe(2)
  await save(athlete, 'logout', {})
  expect((await athlete.get('/api/history')).status()).toBe(401)
  await coach.dispose()
  await athlete.dispose()
})
test('Пароль, cookie сессии, выход и повторный вход', async ({
  playwright,
  baseURL,
}) => {
  const client = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: { Origin: baseURL!, 'X-Journal': '1' },
  })
  const credentials = { login: 'test' + Date.now(), password: 'пробный-пароль' }
  const res = await client.post('/api/register', {
    data: { ...credentials, role: 'athlete' },
  })
  expect(res.ok()).toBeTruthy()
  expect(res.headers()['set-cookie']).toContain('HttpOnly')
  expect((await (await client.get('/api/data')).json()).user.login).toBe(
    credentials.login,
  )
  await client.post('/api/logout', { data: {} })
  expect(
    (
      await client.post('/api/login', {
        data: { ...credentials, password: 'неверный' },
      })
    ).status(),
  ).toBe(401)
  expect(
    (await client.post('/api/login', { data: credentials })).ok(),
  ).toBeTruthy()
  expect((await (await client.get('/api/data')).json()).user.login).toBe(
    credentials.login,
  )
  await client.dispose()
})
