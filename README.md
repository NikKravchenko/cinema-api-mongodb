# Cinema API (MongoDB + Mongoose)

Серверна частина кінотеатру на NestJS: фільми, зали, розклад сеансів і бронювання місць.
Третя версія: дані зберігаються в MongoDB через Mongoose. Місця й бронювання сеансу лежать усередині його документа, тому бронювання виконується однією атомарною операцією `updateOne`.

## Вимоги

- Node.js 22.12 або новіший (перевірено на Node.js 24)
- npm
- Docker Desktop (для MongoDB)

## Запуск з нуля

1. Встановити залежності:

   ```bash
   npm install
   ```

2. Створити `.env` зі зразка і за потреби змінити значення:

   ```bash
   cp .env.example .env
   ```

3. Підняти MongoDB через Docker Compose (користувач, пароль і порт беруться з `.env`):

   ```bash
   docker compose up -d
   ```

4. Засіяти базу демо-даними (2 фільми, 2 зали, 4 сеанси в різні дати, 1 бронювання). Повторний запуск не створює дублікатів:

   ```bash
   npm run seed
   ```

5. Запустити в режимі розробки:

   ```bash
   npm run start:dev
   ```

Після запуску:

- API: http://localhost:3000
- Swagger: http://localhost:3000/docs

Міграцій немає: колекції MongoDB створюються під час першого запису, а індекси Mongoose створює під час старту застосунку (і `seed`).

## Змінні оточення

Приклад `.env` (файл `.env.example`):

```env
PORT=3000

MONGO_USER=cinema
MONGO_PASSWORD=cinema_password
MONGO_PORT=27017

MONGODB_URI=mongodb://cinema:cinema_password@localhost:27017/cinema?authSource=admin
```

| Змінна | Опис | Обов'язкова |
|---|---|---|
| `PORT` | Порт HTTP-сервера | ні, за замовчуванням `3000` |
| `MONGODB_URI` | Рядок підключення до MongoDB, з ним працюють застосунок і `seed` | так |
| `MONGO_USER`, `MONGO_PASSWORD` | Користувач, якого Docker Compose створює в MongoDB | для Docker Compose |
| `MONGO_PORT` | Порт, який публікує Docker Compose | для Docker Compose |

Змінні читає `ConfigModule` і перевіряє клас `EnvironmentVariables` з декораторами class-validator (`src/config/env.validation.ts`). Якщо `MONGODB_URI` немає або він не починається з `mongodb://` чи `mongodb+srv://`, застосунок не стартує і пише, що саме не так. Підключення налаштоване через `MongooseModule.forRootAsync`, який бере рядок з `ConfigService`.

## Команди

| Команда | Що робить |
|---|---|
| `npm run start:dev` | запуск у режимі розробки |
| `npm run build` | збірка в `dist/` |
| `npm run start:prod` | запуск зібраної версії |
| `npm run seed` | засіяти демо-дані (ідемпотентно) |
| `npm run test:e2e` | e2e-тести на окремій базі `<назва бази>_test` |

## Колекції

| Колекція | Поля |
|---|---|
| `films` | `_id`, `title`, `durationMinutes`, `releaseYear` |
| `halls` | `_id`, `name` (унікальний), `rows`, `seatsPerRow` |
| `showings` | `_id`, `film` (ObjectId → films), `hall` (ObjectId → halls), `startsAt` (Date), `price` (копійки), `seats[]`, `bookings[]` |

Окремих колекцій для бронювань немає. Документ сеансу виглядає так:

```js
{
  _id: ObjectId("…"),
  film: ObjectId("…"),
  hall: ObjectId("…"),
  startsAt: ISODate("2027-06-01T17:00:00Z"),
  price: 15000,
  seats: [
    { row: 1, seat: 1, bookingId: null },
    { row: 5, seat: 6, bookingId: ObjectId("b1…") },
    …
  ],
  bookings: [
    {
      _id: ObjectId("b1…"),
      seats: [{ row: 5, seat: 6 }, { row: 5, seat: 7 }],
      totalPrice: 30000,
      createdAt: ISODate("…")
    }
  ]
}
```

- Схеми описані класами з `@Schema` і `@Prop` у папці `schemas` свого модуля і підключені через `MongooseModule.forFeature`. Вкладені `ShowingSeat`, `BookedSeat` і `Booking` теж окремі класи-схеми.
- `seats` заповнюється одразу під час створення сеансу: усі місця залу (`rows × seatsPerRow`) з `bookingId: null`. Це джерело правди про зайнятість.
- Унікальний індекс `uniq_hall_name` на `halls.name` з collation `uk, strength: 2`: «Зал 1» і «зал 1» вважаються однією назвою. Дублікат дає 409 навіть при паралельних запитах.
- Індекси `showings`: `{ startsAt, _id }` для розкладу, `{ film, startsAt }` для фільтра за фільмом, `{ hall }` для перевірки перед видаленням залу, `{ "bookings._id" }` для скасування бронювання.
- Місця залу в колекції `halls` не зберігаються: схема обчислюється з `rows × seatsPerRow`.

### Чому місця й бронювання лежать у документі сеансу

MongoDB гарантує атомарність запису в межах одного документа. Якщо місця й бронювання сеансу лежать в одному документі, то перевірка «усі місця вільні», позначення місць зайнятими і додавання бронювання виконуються однією операцією `updateOne`. Не потрібні ні транзакції між колекціями, ні унікальний індекс на окремій колекції місць, ні повторні спроби.

Інші причини:

- Бронювання не існує без сеансу і завжди читається разом з ним: схема місць сеансу і список його бронювань читаються одним запитом за `_id`.
- Розмір документа обмежений залом: кількість місць фіксована, а бронювань не може бути більше, ніж місць. Документ не росте без меж і далеко від ліміту MongoDB у 16 МБ.
- Під час скасування бронювання так само одна операція звільняє місця і видаляє бронювання.

Мінус: `GET /bookings` збирає бронювання з усіх сеансів через `aggregate` з `$unwind`. Для цього завдання це прийнятно, бо головний сценарій — робота з бронюваннями конкретного сеансу.

## Бронювання одним updateOne

`POST /showings/:id/bookings`:

1. DTO перевіряє форму тіла: непорожній масив `seats`, у кожного елемента цілі додатні `row` і `seat`, місця не повторюються (400).
2. Сервіс перевіряє, що сеанс існує (404) і всі місця є в залі (400).
3. Одна операція `updateOne`:

   ```js
   filter: {
     _id: showingId,
     $and: [
       { seats: { $elemMatch: { row: 1, seat: 3, bookingId: null } } },
       { seats: { $elemMatch: { row: 1, seat: 4, bookingId: null } } }
     ]
   }
   update: {
     $set:  { "seats.$[s].bookingId": newBookingId },
     $push: { bookings: { _id: newBookingId, seats, totalPrice, createdAt } }
   }
   arrayFilters: [{ $or: [{ "s.row": 1, "s.seat": 3 }, { "s.row": 1, "s.seat": 4 }] }]
   ```

4. Якщо `matchedCount === 0`, хоча б одне місце вже зайняте: нічого не записано, API відповідає 409. Після цього сервіс ще раз читає сеанс лише для того, щоб назвати зайняті місця в повідомленні.

Перевірка і запис відбуваються в одній атомарній операції над одним документом, тому два паралельні запити на те саме місце не можуть обидва пройти. Перевірено: із 20 паралельних запитів на одне місце проходить рівно один, решта отримують 409; після 900 паралельних запитів на випадкові місця у всіх сеансах `seats` і `bookings` повністю узгоджені.

`DELETE /bookings/:id` — теж один `updateOne` за `"bookings._id"`: `$pull` прибирає бронювання, `$set` з `arrayFilters` повертає його місцям `bookingId: null`. Якщо бронювання немає в жодному сеансі (`matchedCount === 0`), відповідь 404.

## Ідентифікатори

- Усі `id` у маршрутах мають формат ObjectId (24 шістнадцяткові символи). `ParseObjectIdPipe` (`src/common/parse-object-id.pipe.ts`) перевіряє формат до звернення до бази й повертає 400. `filmId` і `hallId` у тілі та в query перевіряє `@IsMongoId`.
- Документи перетворюються на DTO з рядковим полем `id`: `_id` і службові поля Mongoose у відповіді не потрапляють.
- `POST /showings` повертає сеанс без `seats` і `bookings`. Схему місць дає `GET /showings/:id/seats`, бронювання — `GET /showings/:id/bookings`.

## GET /showings: фільтри, сторінки і сортування

Query-параметри (усі необов'язкові):

| Параметр | Значення | За замовчуванням |
|---|---|---|
| `filmId` | ObjectId фільму | |
| `date` | `YYYY-MM-DD`, сеанси, що починаються в цю добу за UTC | |
| `page` | ціле від 1 | `1` |
| `limit` | ціле від 1 до 100 | `20` |
| `sort` | `asc` або `desc` за часом початку | `asc` |

Відповідь 200:

```json
{
  "items": [
    {
      "id": "6b2d…",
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

Фільтрація, сортування (`startsAt`, потім `_id`), `skip/limit` і `countDocuments` виконуються в базі. Назви фільму і залу підставляє `populate`. `seats` і `bookings` у розклад не вибираються (`select`).

## Єдиний формат помилок

Глобальний фільтр винятків (`src/common/all-exceptions.filter.ts`) повертає будь-яку помилку в одній структурі:

```json
{
  "statusCode": 409,
  "message": "Місця вже заброньовані: ряд 1 місце 4",
  "path": "/showings/6b2d…/bookings",
  "timestamp": "2026-12-24T10:00:00.000Z"
}
```

Для помилок валідації `message` містить масив повідомлень. Помилка дубліката ключа MongoDB (11000) дає 409, помилки валідації Mongoose — 400, текст помилки бази клієнту не віддається. Непередбачені помилки дають 500 з повідомленням «Внутрішня помилка сервера», деталі пишуться в лог сервера.

## Решта поведінки

- Ціни в копійках, цілими числами: 125 грн = `12500`. `totalPrice = price × кількість місць`.
- `startsAt` приймається у форматі ISO 8601 з часовим поясом (`Z` або зміщення на кшталт `+02:00`) і має бути в майбутньому. Без поясу — 400, щоб час не залежав від часового поясу сервера. Зберігається як `Date`, у відповідях повертається в UTC.
- Фільм або зал, на який посилається хоча б один сеанс, не видаляється: 409.
- Обмеження значень: `durationMinutes` до 1000, `price` до 10000000 копійок (100 000 грн), `rows` і `seatsPerRow` до 100, до 100 місць в одному бронюванні.
- DTO (class-validator) перевіряють форму даних, сервіси — доменні правила. `whitelist: true` відкидає зайві поля, `stopAtFirstError: true` дає одне повідомлення на кожне неправильне поле.
- Стандартні англійські повідомлення фреймворку (неіснуючий маршрут, некоректний JSON, завелике тіло запиту) фільтр замінює українськими.

## Структура

```
docker-compose.yml        MongoDB 7
src/
  main.ts                 глобальний ValidationPipe, Swagger на /docs
  app.module.ts           ConfigModule, MongooseModule.forRootAsync, глобальний фільтр винятків
  seed.ts                 засівання демо-даних
  config/                 валідація змінних оточення
  common/                 ParseObjectIdPipe, SeatDto, фільтр винятків, формат помилки
  films/                  фільми (schemas/film.schema.ts)
  halls/                  зали (schemas/hall.schema.ts)
  showings/               сеанси з вкладеними місцями й бронюваннями (schemas/showing.schema.ts)
  bookings/               бронювання: працює з моделлю Showing, власної колекції немає
test/app.e2e-spec.ts      e2e-тести
requests.http             запити до всіх маршрутів і всіх помилок
```

Модулі звертаються один до одного лише через експортовані сервіси й моделі. `ShowingsModule` імпортує `FilmsModule` і `HallsModule` та експортує модель `Showing`, яку використовує `BookingsModule`. Щоб фільми й зали не залежали від сеансів, `ShowingsService` під час старту реєструє у `FilmsService` і `HallsService` перевірку «чи є сеанси».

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
