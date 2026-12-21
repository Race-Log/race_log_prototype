import { test, expect, Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { parseTime, change } from '../lib/sport'
const button = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true })
const input = (p: Page, name: string) => p.getByLabel(name, { exact: true })
const nav = async (p: Page, name: string) =>
  p.locator('nav').getByText(name, { exact: true }).click()
async function demo(p: Page, coach = true) {
  await p.goto('/')
  await button(p, coach ? 'Войти как тренер' : 'Войти как спортсмен').click()
  await expect(p.getByRole('heading', { name: 'Обзор' })).toBeVisible()
}
async function register(p: Page, login: string) {
  await button(p, 'Зарегистрироваться').click()
  await p.locator('input[name=login]').fill(login)
  await p.locator('input[name=password]').fill('test-2834')
  await button(p, 'Создать аккаунт').click()
}
async function add(p: Page, event: string, coach = false) {
  await button(p, 'Добавить результат').click()
  const dialog = p.getByRole('dialog')
  if (coach)
    await dialog.locator('select[name=athleteId]').selectOption({ index: 1 })
  await dialog.locator('input[name=event]').fill(event)
  await dialog.locator('input[name=time]').fill('11.24')
  await button(p, 'Сохранить результат').click()
  await expect(dialog).toHaveCount(0)
  await expect(p.getByText(event, { exact: true }).first()).toBeVisible()
}
async function artem(p: Page) {
  await nav(p, 'Группы')
  await p.getByPlaceholder('Поиск по имени').fill('Артём')
  await p.locator('.roster').getByText('Артём Соколов').click()
  await input(p, 'Дисциплина').selectOption('100')
}
test('Тренер сравнивает старты за два сезона', async ({ page: p }) => {
  await demo(p)
  await artem(p)
  await button(p, 'Сравнить').click()
  const first = p.locator('button.tr').first()
  const t = parseTime(await first.locator('.timeText').innerText())!
  await first.click()
  await input(p, 'Период').selectOption('Прошлый год')
  const other = p
    .locator('button.tr')
    .filter({ hasText: String(new Date().getFullYear() - 1) })
    .first()
  const old = parseTime(await other.locator('.timeText').innerText())!
  await other.click()
  await expect(p.locator('.compare')).toContainText(change(old - t))
})
test('Результат обновляет график и виден тренеру', async ({
  page: p,
  browser,
}) => {
  await demo(p, false)
  await input(p, 'Период').selectOption('Всё время')
  const event = 'Сибирский старт ' + Date.now()
  const count = Number(
    await p
      .locator('[data-visible-points]')
      .getAttribute('data-visible-points'),
  )
  await add(p, event)
  await expect(p.locator('[data-visible-points]')).toHaveAttribute(
    'data-visible-points',
    String(count + 1),
  )
  const coach = await browser.newPage()
  await demo(coach)
  await nav(coach, 'Результаты')
  await coach.getByPlaceholder('Название соревнования').fill(event)
  await expect(coach.getByText(event, { exact: true })).toBeVisible()
  await coach.close()
  await p.getByText(event, { exact: true }).first().click()
  await button(p, 'Удалить').click()
  await button(p, 'Удалить').click()
  await expect(p.locator('[data-visible-points]')).toHaveAttribute(
    'data-visible-points',
    String(count),
  )
})
test('Регистрация, группа, приглашение, доступ к истории и запрет повторного принятия', async ({
  page: p,
  browser,
}) => {
  const stamp = String(Date.now())
  await p.goto('/')
  await register(p, 'c' + stamp)
  await nav(p, 'Группы')
  await button(p, 'Создать группу').click()
  await input(p, 'Название группы').fill('Секция бега')
  await button(p, 'Сохранить').click()
  await button(p, 'Добавить спортсмена').click()
  await input(p, 'Имя и фамилия').fill('Владимир Иванов')
  await button(p, 'Сохранить').click()
  await p.locator('.roster').getByText('Владимир Иванов').click()
  await add(p, 'Кубок вуза', true)
  await button(p, 'Приглашение').click()
  await button(p, 'Создать приглашение').click()
  const url = await p.locator('#inv').inputValue()
  const a = await browser.newPage()
  await a.goto(url)
  await register(a, 'a' + stamp)
  await button(a, 'Принять приглашение').click()
  await expect(a.locator('.history')).toContainText('Кубок вуза')
  const result = await a.request.post('/api/accept', {
    headers: { Origin: new URL(url).origin, 'x-journal': '1' },
    data: { token: url.split('/').at(-1) },
  })
  expect(result.status()).toBe(410)
  await a.close()
})
test('Изоляция групп и спортсменов, CSRF', async ({ page: p, browser }) => {
  await demo(p)
  const data = await (await p.request.get('/api/data')).json()
  const a = await browser.newPage()
  await a.goto('/')
  await register(a, 'c' + Date.now())
  await expect(a.locator('nav')).toBeVisible()
  const address = '/?page=1&group=' + data.groups[0].id
  await a.goto(address)
  await expect(a.getByText('Нет доступа к этим данным')).toBeVisible()
  expect(
    (await a.request.get('/api/history?group=' + data.groups[0].id)).status(),
  ).toBe(403)
  expect(
    (await p.request.post('/api/group', { data: { name: 'test' } })).status(),
  ).toBe(403)
  await a.close()
  const runner = await browser.newPage()
  await demo(runner, false)
  const id = data.people[1].id
  expect((await runner.request.get('/api/history?person=' + id)).status()).toBe(
    403,
  )
  expect(
    (await (await runner.request.get('/api/data')).json()).people,
  ).toHaveLength(1)
  await runner.close()
})
for (const [width, height] of [
  [360, 800],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1440, 900],
]) {
  test('Экраны ' + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height })
    const errors: string[] = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text())
    })
    async function snap(name: string) {
      await expect(p.locator('.skeleton')).toHaveCount(0)
      await p.mouse.move(0, 0)
      await p.waitForTimeout(520)
      expect(await p.locator('body').innerText(), name).not.toMatch(
        /демо|лучшие улучшения/i,
      )
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
        name,
      ).toBeLessThanOrEqual(width)
      if ([390, 1440].includes(width)) {
        mkdirSync('screenshots/' + width, { recursive: true })
        await p.screenshot({
          path: 'screenshots/' + width + '/' + name + '.png',
          fullPage: width === 1440 && !['form', 'comparison'].includes(name),
        })
      }
    }
    await p.goto('/')
    await expect(button(p, 'Войти')).toBeVisible()
    await snap('login')
    await demo(p)
    await expect(
      p.getByRole('heading', { name: 'Лидеры по прогрессу' }),
    ).toBeVisible()
    await snap('coach')
    await expect(p.locator('.recharts-bar-rectangle').first()).toBeVisible()
    await nav(p, 'Группы')
    await snap('group')
    await artem(p)
    await snap('profile')
    await button(p, 'Добавить результат').click()
    await snap('form')
    await button(p, 'Закрыть').click()
    await button(p, 'Сравнить').click()
    await p.locator('button.tr').first().click()
    await p.locator('button.tr').nth(2).click()
    await snap('comparison')
    await button(p, 'Закрыть').click()
    await nav(p, 'Аналитика')
    await snap('analytics')
    await expect(p.locator('.recharts-pie-sector').first()).toBeVisible()
    await nav(p, 'Нормативы')
    await input(p, 'Спортсмен').selectOption({ label: 'Артём Соколов' })
    await snap('standards')
    await p.context().clearCookies()
    await demo(p, false)
    await snap('athlete')
    expect(errors).toEqual([])
  })
}
