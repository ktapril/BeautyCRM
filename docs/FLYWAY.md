# Миграции базы данных (Flyway)

Структура БД принадлежит Flyway. Hibernate только **проверяет** её (`spring.jpa.hibernate.ddl-auto=validate`) и ничего не меняет.

## Файлы

`src/main/resources/db/migration/`

| Файл | Содержание |
|---|---|
| `V1__baseline.sql` | Схема, существовавшая до Flyway (clients, masters, users, email_verification_tokens, appointments). Для **существующей** БД Flyway считает V1 уже применённой и не выполняет её; для пустой БД выполняет. Файл должен точно совпадать со схемой старой БД. |
| `V2__salons.sql` | Таблица `salons`, один салон по умолчанию, `salon_id` у мастеров и клиентов (существующие данные привязываются к салону) |
| `V3__service_catalog.sql` | `service_categories`, `services`, `master_services` (какой мастер оказывает какую услугу, личные цена и длительность) |
| `V4__master_schedule.sql` | `working_hours` (недельный шаблон), `time_off` (выходные, отпуск, больничный, перерывы) |
| `V5__appointments_snapshot.sql` | В записи: `service_id`, `price`, `duration_minutes` (копия на момент записи), CHECK для статуса и времени, уникальный индекс против двух активных записей мастера на один старт, индекс истории клиента |

Новых миграций для каталога, расписания и свободных слотов не потребовалось: таблицы созданы в V3-V4.

## Правила

- Схему меняют **только** новым файлом `V6__описание.sql`, `V7__...`. Применённые файлы не редактируют (Flyway сверяет контрольные суммы).
- Файлы миграций: UTF-8 без BOM, только ASCII (комментарии по-английски).
- MySQL не откатывает DDL. Перед миграцией на настоящей БД всегда делайте копию.
- Настройки: `spring.flyway.baseline-on-migrate=true`, `spring.flyway.baseline-version=1`.

## Первый запуск на существующей БД

1. Сделайте копию БД и проверьте данные: `scripts/pre-migration-check.sql` (все три запроса должны вернуть 0 строк).
2. Убедитесь, что V1 совпадает с вашей схемой: `scripts/verify-baseline.md`.
3. Запустите приложение. В логе: `Successfully baselined schema with version: 1`, затем миграции 2-5.
4. Проверка: `SELECT version, description, success FROM flyway_schema_history;`

Подробный пошаговый порядок безопасного запуска на **тестовой** БД: `RUN-INSTRUCTIONS.md`.

## Если миграция упала

| Сообщение | Действие |
|---|---|
| `Migration V5 failed` (Check constraint / Duplicate entry) | Данные нарушают правила: запустите `pre-migration-check.sql`, исправьте строки. Так как DDL не откатывается, лучше восстановить копию БД и повторить. |
| `Migrations have failed validation` | После неудачной миграции: восстановите копию. `flyway repair` - только если точно понимаете, что успела сделать миграция. |
| `Detected applied migration not resolved locally` | Файл миграции удалён или переименован. Верните его. |
| `Checksum mismatch` | Изменён уже применённый файл. Верните исходное содержимое и добавьте новую миграцию. |
| `Schema-validation: missing column / table` | Сущность Java не совпадает с БД. Исправьте сущность или добавьте миграцию. |
