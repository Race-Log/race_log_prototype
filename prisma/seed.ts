import { PrismaClient, Prisma } from '@prisma/client'
import { hash } from 'bcryptjs'
import { randomBytes } from 'node:crypto'
import config from './demo.json'
import { venues, timings, sexes, today } from '../lib/sport'
const db = new PrismaClient()
const reset = process.argv.includes('--reset'),
  demo = process.env.DEMO_MODE === 'true'
const names = [
  'Артём Соколов',
  'Анна Морозова',
  'Илья Кузнецов',
  'Мария Волкова',
  'Максим Орлов',
  'Дарья Зайцева',
  'Никита Белов',
  'Елена Смирнова',
  'Андрей Попов',
  'Алина Власова',
  'Иван Жуков',
  'Вера Петрова',
]
const events = [
  'Первенство Новосибирской области',
  'Универсиада вузов Новосибирска',
  'Кубок Сибири',
  'Открытый чемпионат города',
  'Зимнее первенство',
  'Весенний легкоатлетический кросс',
  'Студенческие соревнования',
  'Мемориал братьев Знаменских',
  'Сибирская миля',
  'Кубок университета',
]
const cities = [
  'Новосибирск',
  'Томск',
  'Барнаул',
  'Омск',
  'Красноярск',
  'Кемерово',
]
async function seed() {
  if (reset && (!demo || process.env.CONFIRM_RESET !== 'RESET'))
    throw Error('Сброс заблокирован')
  await db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(271871)`
      if (reset)
        await tx.$executeRawUnsafe(
          'TRUNCATE "User","Attempt","Discipline","RankStandardVersion" RESTART IDENTITY CASCADE',
        )
      await tx.discipline.createMany({
        skipDuplicates: true,
        data: config.male.map(([id]) => ({
          id,
          name:
            id === 21097
              ? 'Полумарафон'
              : id === 42195
                ? 'Марафон'
                : (id === 10000 ? '10 000' : id) + ' м',
        })),
      })
      const { id, source, start, end } = config
      if (!(await tx.rankStandardVersion.findUnique({ where: { id } }))) {
        await tx.rankStandardVersion.create({
          data: { id, source, start: new Date(start), end: new Date(end) },
        })
        const rules: Prisma.RankStandardCreateManyInput[] = []
        for (const [distance, ...times] of config.male)
          for (const sex of sexes)
            for (const timing of timings)
              for (const venue of venues.slice(0, 3)) {
                if (
                  (distance > 10000 && venue !== venues[2]) ||
                  (distance < 5000 && venue === venues[2]) ||
                  (distance > 5000 && venue === venues[1])
                )
                  continue
                times.forEach((t, level) =>
                  rules.push({
                    versionId: id,
                    distance,
                    sex,
                    timing,
                    venue,
                    level,
                    time:
                      Math.round(
                        t *
                          (sex === sexes[1] ? config.femaleFactor : 1) *
                          (venue === venues[1] ? config.indoorFactor : 1),
                      ) -
                      (timing === timings[1] && distance <= 400
                        ? config.manualCorrection
                        : 0),
                    minAge: config.minAge[level],
                    maxAge: config.maxAge[level],
                    maxWind:
                      distance <= 200 && venue === venues[0]
                        ? config.maxWind
                        : null,
                  }),
                )
              }
        await tx.rankStandard.createMany({ data: rules })
      }
      if (!demo || (await tx.user.count({ where: { demo: true } }))) return
      const coaches = [
        'Алексей Миронов',
        'Ольга Светлова',
        'Роман Поляков',
        'Егор Быков',
        'Ирина Рябова',
      ]
      const groupNames = [
        'Сборная университета',
        'Спринтерская группа',
        'Средние дистанции',
        'Длинные дистанции',
        'Группа спортивного совершенствования',
        'Студенческая сборная',
        'Юниоры',
        'Сборная НГТУ',
      ]
      const now = new Date(today()),
        year = now.getUTCFullYear()
      const users = []
      for (let i = 0; i < 5; i++)
        users.push(
          await tx.user.create({
            data: {
              login: i ? 'trainer' + i : 'coach',
              password: i ? '!' : await hash('coach123', 11),
              role: 'coach',
              name: coaches[i],
              demo: true,
            },
          }),
        )
      const groups = []
      for (const [i, name] of groupNames.entries())
        groups.push(
          await tx.trainingGroup.create({
            data: { name, ownerId: users[[0, 0, 0, 1, 1, 2, 3, 4][i]].id },
          }),
        )
      let seed = 152
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
      const rows: Prisma.PerformanceCreateManyInput[] = []
      for (let i = 0; i < 70; i++) {
        const g = i < 14 ? 0 : Math.floor((i - 14) / 8) + 1
        const name =
          names[i] ||
          [
            'Даниил Викторов',
            'Екатерина Семёнова',
            'Михаил Лебедев',
            'София Карпова',
            'Кирилл Сергеев',
            'Полина Егорова',
            'Антон Сидоров',
            'Юлия Павлова',
            'Александр Фролов',
            'Ирина Романова',
            'Денис Захаров',
            'Виктория Белова',
          ][i % 12].split(' ')[0] +
            ' ' +
            [
              'Лазарев',
              'Николаев',
              'Титов',
              'Соловьёв',
              'Крылов',
              'Алексеев',
              'Васильев',
              'Львов',
              'Макаров',
              'Шилов',
              'Тарасов',
              'Дроздов',
              'Фомин',
              'Денисов',
              'Борисов',
              'Павлов',
              'Рыбаков',
              'Королёв',
              'Котов',
              'Гусев',
              'Ковалёв',
              'Тихонов',
              'Серов',
              'Леонов',
              'Назаров',
              'Комаров',
              'Руднев',
              'Данилов',
              'Новиков',
            ][Math.floor((i - 12) / 2)] +
            (i % 2 ? 'а' : '')
        const distances = [
          [100, 60, 200, 400],
          [800, 400, 1500, 1000],
          [5000, 3000, 10000, 1500],
        ][g === 1 ? 0 : g === 2 ? 1 : g === 3 ? 2 : i % 3]
        const main = !i ? 100 : distances[i % 4 === 0 ? 1 : i % 5 === 0 ? 2 : 0]
        const user =
          i % 3 === 0
            ? await tx.user.create({
                data: {
                  name,
                  login: i ? 'runner' + i : 'athlete',
                  password: i ? '!' : await hash('athlete123', 11),
                  role: 'athlete',
                  demo: true,
                },
              })
            : null
        const a = await tx.athleteProfile.create({
          data: {
            name,
            main,
            sex: sexes[i % 2],
            birth: year - 19 - (i % 6),
            userId: user?.id,
            membership: { create: { groupId: groups[g].id } },
          },
        })
        if ([1, 2, 7, 19].includes(i))
          await tx.invitation.create({
            data: {
              athleteId: a.id,
              token: randomBytes(32).toString('hex'),
              expires: new Date(Date.now() + 30 * 86400000),
            },
          })
        const form = 0.93 + rand() * 0.21,
          trend = i % 6 === 2 ? -0.018 : 0.018 + rand() * 0.08
        for (let j = 0; j < 40; j++) {
          if (i && j > 1 && rand() < 0.15) continue
          const date = new Date(
            +now - (j * 27 + (i ? Math.floor(rand() * 25) : 0)) * 86400000,
          )
          const month = date.getUTCMonth(),
            winter = month < 3 || month > 9
          const distance =
            j % 4 === 2
              ? i
                ? distances[Math.floor(rand() * 4)]
                : j % 8 === 2
                  ? 60
                  : 200
              : main
          const venue =
            winter && distance <= 3000 && distance !== 100
              ? venues[1]
              : distance >= 5000 && j % 2
                ? venues[2]
                : venues[0]
          const event = winter
            ? j % 3
              ? 4
              : 2
            : month < 5 && distance >= 1500
              ? 5
              : [0, 1, 2, 3, 6, 8, 9][Math.floor(rand() * 7)]
          const base = config.male.find((r) => r[0] === distance)![6]
          const time = i
            ? Math.round(
                base *
                  form *
                  (i % 2 ? 1.13 : 1) *
                  (1 +
                    (trend * j) / 40 +
                    Math.sin(j * 0.8 + i) * 0.009 +
                    rand() * 0.022 +
                    (winter ? 0.01 : 0)),
              )
            : distance === 100
              ? Math.round(1104 + j * 1.92 + rand() * 12 + Math.sin(j) * 6)
              : Math.round(base * (0.93 + j * 0.002 + rand() * 0.02))
          rows.push({
            authorId: groups[g].ownerId,
            athleteId: a.id,
            date,
            distance,
            time,
            venue,
            timing: timings[0],
            place: 1 + Math.floor(rand() * 12),
            event: events[event],
            city: cities[event < 2 ? 0 : Math.floor(rand() * 6)],
            weather:
              venue === venues[1]
                ? null
                : winter
                  ? 'Прохладно, без осадков'
                  : j % 3
                    ? 'Ясно, +21 °C'
                    : 'Облачно, +16 °C',
            wind:
              distance <= 200 && venue === venues[0]
                ? (rand() * 3 - 1).toFixed(1)
                : null,
          })
        }
      }
      await tx.performance.createMany({ data: rows })
      console.log('Добавлено выступлений', rows.length)
    },
    { timeout: 60000 },
  )
}
seed()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
