# Cinema API (PostgreSQL + TypeORM)

Серверна частина кінотеатру на NestJS: фільми, зали, розклад сеансів і бронювання місць.
Друга версія: дані зберігаються в PostgreSQL, схема створюється міграціями TypeORM, розклад має посторінкову видачу, а бронювання виконується в транзакції.

## Вимоги

- Node.js 20.12 або новіший (перевірено на Node.js 24)
- npm
- Docker Desktop (для PostgreSQL)

## Запуск з нуля

1. Встановити залежності:

   ```bash
   npm install
   ```

2. Створити `.env` зі зразка і за потреби змінити значення:

   ```bash
   cp .env.example .env
   ```

3. Підняти PostgreSQL через Docker Compose (параметри бази беруться з `.env`):

   ```bash
   docker compose up -d
   ```

4. Застосувати міграції (створюють усі таблиці з порожньої бази):

   ```bash
   npm run migration:run
   ```

5. Засіяти базу демо-даними (2 фільми, 2 зали, 4 сеанси в різні дати, 1 бронювання). Повторний запуск не створює дублікатів:

   ```bash
   npm run seed
   ```

6. Запустити в режимі розробки:

   ```bash
   npm run start:dev
   ```

Після запуску:

- API: http://localhost:3000
- Swagger: http://localhost:3000/docs

## Змінні оточення

Приклад `.env` (файл `.env.example`):

```env
PORT=3000

DB_HOST=localhost
DB_PORT=5432
DB_USER=cinema
DB_PASSWORD=cinema_password
DB_NAME=cinema
```

| Змінна | Опис | Обов'язкова |
|---|---|---|
| `PORT` | Порт HTTP-сервера | ні, за замовчуванням `3000` |
| `DB_HOST` | Хост PostgreSQL | так |
| `DB_PORT` | Порт PostgreSQL (той самий порт публікує Docker Compose) | так |
| `DB_USER` | Користувач БД | так |
| `DB_PASSWORD` | Пароль користувача БД | так |
| `DB_NAME` | Назва бази | так |

Змінні читає `ConfigModule` і перевіряє клас `EnvironmentVariables` з декораторами class-validator (`src/config/env.validation.ts`). Якщо змінної бракує або вона некоректна, застосунок не стартує і пише, що саме не так. Сервіси беруть значення через `ConfigService`.

## Команди

| Команда | Що робить |
|---|---|
| `npm run start:dev` | запуск у режимі розробки |
| `npm run build` | збірка в `dist/` |
| `npm run start:prod` | запуск зібраної версії |
| `npm run migration:run` | застосувати нові міграції |
| `npm run migration:revert` | відкотити останню міграцію |
| `npm run migration:show` | список міграцій і їхній стан |
| `npm run migration:generate -- src/migrations/НазваЗміни` | згенерувати міграцію з різниці між сутностями і схемою |
| `npm run seed` | засіяти демо-дані (ідемпотентно) |
| `npm run test:e2e` | e2e-тести на окремій базі `<DB_NAME>_test` |

Команди міграцій і `seed` спочатку збирають проєкт, а потім працюють зі скомпільованим `DataSource` (`dist/database/data-source.js`).

## Схема бази

Таблиці створює міграція `src/migrations/1798100000000-InitialSchema.ts`. Метод `down` повністю відкочує схему.

| Таблиця | Колонки |
|---|---|
| `films` | `id uuid PK default gen_random_uuid()`, `title varchar`, `duration_minutes integer`, `release_year integer` |
| `halls` | `id uuid PK`, `name varchar UNIQUE`, `rows integer`, `seats_per_row integer` |
| `showings` | `id uuid PK`, `film_id uuid FK → films`, `hall_id uuid FK → halls`, `starts_at timestamptz`, `price integer` (копійки) |
| `bookings` | `id uuid PK`, `showing_id uuid FK → showings`, `total_price integer` (копійки), `created_at timestamptz default now()` |
| `booking_seats` | `id uuid PK`, `booking_id uuid FK → bookings ON DELETE CASCADE`, `showing_id uuid FK → showings`, `row integer`, `seat integer` |

- Усі колонки `NOT NULL`. UUID генерує PostgreSQL через розширення `pgcrypto` (`uuidExtension: 'pgcrypto'`).
- **Унікальний індекс `(showing_id, row, seat)`** у `booking_seats` гарантує, що одне місце на сеансі не продається двічі, навіть при паралельних запитах.
- `showings.film_id` і `showings.hall_id` мають `ON DELETE RESTRICT`: фільм або зал із сеансами не видаляється, API відповідає 409. Каскадного видалення сеансів немає.
- Видалення бронювання каскадом видаляє його місця з `booking_seats`, тож місця звільняються.
- Додатково: `CHECK`-обмеження на додатні значення (тривалість, ряди, місця, ціна) та індекси на зовнішніх ключах і `starts_at`.
- Місця залу в базі не зберігаються: схема обчислюється з `rows × seats_per_row`.

Сутності TypeORM лежать у папці `entities` свого модуля, зв'язки описані з обох боків, імена обмежень задані явно. Команда `migration:generate` на застосованій схемі відповідає «No changes in database schema were found», тобто сутності і міграція збігаються.

## Структура

```
docker-compose.yml        PostgreSQL 16
src/
  main.ts                 глобальний ValidationPipe, Swagger на /docs
  app.module.ts           ConfigModule, TypeORM, глобальний фільтр винятків
  seed.ts                 засівання демо-даних
  config/                 валідація змінних оточення
  database/               DataSource для CLI, спільні налаштування TypeORM, коди помилок PG
  migrations/             міграції схеми
  common/                 SeatDto, фільтр винятків, формат помилки
  films/                  фільми (entities/film.entity.ts)
  halls/                  зали (entities/hall.entity.ts)
  showings/               сеанси, Query Builder для розкладу (entities/showing.entity.ts)
  bookings/               бронювання в транзакції (entities/booking.entity.ts, booking-seat.entity.ts)
test/app.e2e-spec.ts      e2e-тести
requests.http             запити до всіх маршрутів і всіх помилок
```

Модулі звертаються один до одного лише через експортовані сервіси. `ShowingsModule` імпортує `FilmsModule` і `HallsModule`, `BookingsModule` імпортує `ShowingsModule` і `HallsModule`. Щоб фільми й зали не залежали від сеансів, `ShowingsService` під час старту реєструє у `FilmsService` і `HallsService` перевірку «чи є сеанси».

## Що змінилося порівняно з ДЗ 1

### GET /showings: сторінки і сортування

Query-параметри (усі необов'язкові):

| Параметр | Значення | За замовчуванням |
|---|---|---|
| `filmId` | UUID фільму | |
| `date` | `YYYY-MM-DD`, сеанси, що починаються в цю добу за UTC | |
| `page` | ціле від 1 | `1` |
| `limit` | ціле від 1 до 100 | `20` |
| `sort` | `asc` або `desc` за часом початку | `asc` |

Відповідь 200:

```json
{
  "items": [
    {
      "id": "…",
      "filmTitle": "Дюна: Частина друга",
      "hallName": "Зал 1",
      "startsAt": "2027-06-01T17:00:00.000Z",
      "price": 15000
    }
  ],
  "total": 4,
  "page": 1,
  "limit": 20
}
```

`total` означає кількість сеансів за фільтрами на всіх сторінках. При однаковому часі початку сеанси впорядковані за `id`. Фільтрація, сортування, `OFFSET/LIMIT` і підрахунок `total` виконуються одним запитом Query Builder до бази. Неправильні `page`, `limit`, `date`, `sort` дають 400.

### POST /showings/:id/bookings: транзакція

Бронювання і всі його місця записуються в одній транзакції (`DataSource.transaction`). Порушення унікального індексу `(showing_id, row, seat)` перехоплюється і перетворюється на 409 без тексту помилки бази. Якщо хоча б одне місце зайняте, у базі не лишається ні бронювання, ні жодного місця. Перед транзакцією сервіс перевіряє зайняті місця, щоб назвати їх у повідомленні. Від паралельних запитів захищає сам індекс.

### Єдиний формат помилок

Глобальний фільтр винятків (`src/common/all-exceptions.filter.ts`) повертає будь-яку помилку в одній структурі:

```json
{
  "statusCode": 409,
  "message": "Місця вже заброньовані: ряд 1 місце 4",
  "path": "/showings/2b0c…/bookings",
  "timestamp": "2026-12-24T10:00:00.000Z"
}
```

Для помилок валідації `message` містить масив повідомлень. Непередбачені помилки дають 500 з повідомленням «Внутрішня помилка сервера» без деталей. Деталі пишуться в лог сервера.

## Решта поведінки (як у ДЗ 1)

- Ціни в копійках, цілими числами: 125 грн = `12500`. `totalPrice = price × кількість місць`.
- `startsAt` приймається в будь-якому форматі ISO 8601 і має бути в майбутньому. Зберігається як `timestamptz`, у відповідях повертається в UTC.
- Сеанс у відповіді містить `filmTitle` і `hallName` замість ідентифікаторів.
- Назва залу унікальна без урахування регістру.
- DTO (class-validator) перевіряють форму даних. Сервіси перевіряють доменні правила. `whitelist: true` відкидає зайві поля, `ParseUUIDPipe` перевіряє `:id`.

## Маршрути

| Метод | Шлях | Успіх | Помилки |
|---|---|---|---|
| POST | `/films` | 201 | 400 |
| GET | `/films` | 200 | |
| GET | `/films/:id` | 200 | 400, 404 |
| PATCH | `/films/:id` | 200 | 400, 404 |
| DELETE | `/films/:id` | 204 | 400, 404, 409 |
| POST | `/halls` | 201 | 400, 409 |
| GET | `/halls` | 200 | |
| GET | `/halls/:id` | 200 | 400, 404 |
| DELETE | `/halls/:id` | 204 | 400, 404, 409 |
| POST | `/showings` | 201 | 400 |
| GET | `/showings?filmId=&date=&page=&limit=&sort=` | 200 | 400 |
| GET | `/showings/:id` | 200 | 400, 404 |
| GET | `/showings/:id/seats` | 200 | 400, 404 |
| POST | `/showings/:id/bookings` | 201 | 400, 404, 409 |
| GET | `/showings/:id/bookings` | 200 | 400, 404 |
| GET | `/bookings` | 200 | |
| DELETE | `/bookings/:id` | 204 | 400, 404 |

## requests.http

Файл `requests.http` розрахований на розширення [REST Client](https://marketplace.visualstudio.com/items?itemName=humao.rest-client) для VS Code. Запускайте запити згори вниз: id фільму, залу, сеансу й бронювання підставляються з відповідей через змінні (`{{createFilm.response.body.$.id}}` тощо). Назви залів мають випадковий суфікс, тому файл можна проганяти повторно на тій самій базі.
