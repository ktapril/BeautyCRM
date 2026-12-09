# Инструкция по запуску BeautyCRM (Windows 11, PowerShell)

Инструкция рассчитана на безопасную проверку проекта на **отдельной тестовой базе данных** `beauty_crm_flyway_test`. Рабочая база `beauty_crm` в этих шагах не изменяется.

## Условные обозначения: что из команд проверено

Инструкция подготовлена в среде Linux без Windows и без доступа к Maven Central, поэтому проверка команд неполная. Это указано у каждой команды.

| Метка | Значение |
|---|---|
| ✅ | Команда (или SQL, или её прямой аналог) была **выполнена** при подготовке, результат совпал с описанным |
| ⚠️ | **Не удалось выполнить** (нужен Windows/PowerShell, Maven Central или запуск Spring Boot). Команда стандартная, но ожидаемый результат нужно сверить у себя |

Не удалось проверить сами Maven-команды (`mvnw.cmd`), запуск Spring Boot и выполнение интеграционных тестов. Все остальное из инструкции (SQL, `npm`, сборка frontend, поведение `dotenv`) выполнено.

---

## Самый быстрый путь: полная проверка одной командой

После шагов 1-6 (установка, `.env.test`, тестовая БД) выполните из корня проекта:

```powershell
node scripts/verify-all.mjs
```

⚠️ Не выполнялась полностью (Maven недоступен в среде разработки); логика скрипта, защита БД, шаги frontend и разбор результатов проверены ✅ (`node scripts/verify-all.mjs --selftest` и `--selftest-boot`: пять сценариев на поддельном приложении). Остановка процесса в **Windows** (`taskkill /T /F`, поиск владельца порта через `netstat`) не проверялась ⚠️: разбор `netstat` проверен на образце, сама остановка только в Linux.

Скрипт по порядку: проверяет, что `.env.test` указывает на **тестовую** БД (`APP_REQUIRE_DB_NAME` обязателен и содержит `test`, `DB_URL` корректен и содержит его) (иначе отказывается работать; переменная из окна PowerShell, перебивающая файл, тоже учитывается); проверяет Java; собирает frontend, запускает линтер и тесты frontend; выполняет `mvnw clean compile` и `mvnw test`; запускает Spring Boot на тестовой БД, **подтверждает по логу** имя базы и успех миграций Flyway и только после этого вызывает API (при любом несовпадении или неподтверждённых миграциях приложение сразу останавливается, ни одного API-запроса не делается); остановку проверяет: процесс завершён и порт закрыт (400/401/404/409, вход владельца, создание, чтение, отключение и удаление услуги); останавливает приложение. Итог: `verification-report.md` (без паролей и секретов) - его можно прислать целиком. Код возврата 0 только если все шаги прошли. `--no-boot` пропускает запуск приложения.

Для запуска нужны `OWNER_EMAIL`/`OWNER_PASSWORD` в `.env.test`, а порт 8080 должен быть свободен.

## 1. Что должно быть установлено

| Программа | Версия | Зачем |
|---|---|---|
| JDK (Java) | 21 | Backend |
| Node.js | 22 LTS (проверялось на 22.x) и npm 10+ | Frontend, скрипты запуска |
| MySQL Server | 8.0 | База данных |
| MySQL Shell/клиент `mysql.exe`, `mysqldump.exe` | из комплекта MySQL 8.0 | Создание БД, копия данных |
| Docker | **не нужен** | Проект не использует Docker |
| Maven | **не нужен** | Используется Maven Wrapper (`mvnw.cmd`) |

## 2. Проверка установленных компонентов

Папка: любая.

```powershell
java -version
node -v
npm -v
mysql --version
```

✅ (выполнено в Linux, формат вывода на Windows тот же). Ожидаемо: `openjdk version "21...`, `v22.x.x`, `10.x.x`, `mysql  Ver 8.0.x`.

Если команда «не распознана»:
- `java`: установите JDK 21 и откройте **новое** окно PowerShell (PATH обновляется только в новых окнах).
- `mysql`: найдите `mysql.exe` (обычно `C:\Program Files\MySQL\MySQL Server 8.0\bin`) и вызывайте полным путём: `& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" --version`, либо добавьте папку в PATH.

Docker (необязательно, только если вы сами запускали MySQL в контейнере): `docker --version` ⚠️.

Проверка, что служба MySQL запущена ⚠️:

```powershell
Get-Service | Where-Object { $_.Name -like 'MySQL*' }
```

Ожидаемо: `Status = Running`. Если `Stopped`: `Start-Service MySQL80` (PowerShell от имени администратора; имя службы может отличаться - см. вывод предыдущей команды).

## 3. Открыть проект

```powershell
cd C:\путь\к\BeautyCRM        # папка, где лежат pom.xml и package.json
Get-ChildItem pom.xml, package.json, mvnw.cmd, .env.test.example
```

⚠️ Ожидаемо: четыре файла в списке. Если «не найден» - вы не в корневой папке проекта (в архиве она называется `BeautyCRM`).

Если npm-скрипты не запускаются с сообщением «выполнение сценариев отключено» ⚠️:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

## 4. Установка зависимостей frontend и скриптов

Папка: корень проекта.

```powershell
npm install
cd frontend
npm install
cd ..
```

✅ (`npm ci` в корне и в `frontend` выполнен без ошибок). Ожидаемо: `added N packages`, без `ERR!`. Эти команды ставят `dotenv-cli`, `concurrently` и библиотеки React.

## 5. Подготовка конфигурации

В проекте два набора настроек:

| Файл | Назначение | Кем читается |
|---|---|---|
| `.env` | Рабочая среда, настоящая БД `beauty_crm` | `npm run dev`, `start.ps1` |
| `.env.test` | **Тестовая** среда, БД `beauty_crm_flyway_test` | `npm run dev:test`, `npm run test:backend` |

Оба файла не попадают в Git. Тестовые команды читают **только** `.env.test` и не подтягивают `.env`.

### 5.1. Создать `.env.test`

Папка: корень проекта.

```powershell
Copy-Item .env.test.example .env.test
notepad .env.test
```

⚠️ Заполните:

| Переменная | Обязательна | Значение |
|---|---|---|
| `DB_URL` | да | `jdbc:mysql://localhost:3306/beauty_crm_flyway_test?...` (уже в образце). Имя базы **должно** содержать `test` |
| `DB_USERNAME`, `DB_PASSWORD` | да | Пользователь MySQL и его пароль (создаётся в п. 6) |
| `JWT_SECRET` | да | Случайная base64-строка из 32+ байт, **не такая же как в `.env`**. Генерация ниже |
| `APP_REQUIRE_DB_NAME` | **да, обязательна** | `_test`: приложение и тесты не запустятся, если переменная не задана или имя базы в `DB_URL` не содержит это значение (без учёта регистра) |
| `OWNER_EMAIL`, `OWNER_PASSWORD` | да | Первый владелец тестовой БД (пароль 12-72 символа) |
| `MAIL_LOG_ONLY` | рекомендуется | `true`: письма не отправляются, ссылка подтверждения печатается в лог |
| `FRONTEND_URL` | нет | `http://localhost:5173` |

Генерация `JWT_SECRET` ⚠️ (выведет строку - вставьте её в `.env.test`):

```powershell
$b = New-Object byte[] 48; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)
```

Не публикуйте и не вставляйте в переписку значения паролей и `JWT_SECRET`.

### 5.1.1. Рабочий `.env` тоже должен содержать `APP_REQUIRE_DB_NAME`

Защита обязательна для **любого** запуска. Если в вашем рабочем `.env` переменной нет, `npm run dev` перестанет запускаться с сообщением «не задана переменная APP_REQUIRE_DB_NAME». Добавьте в `.env` строку (я ваш `.env` не менял):

```text
APP_REQUIRE_DB_NAME=beauty_crm
```

Так приложение с рабочим `.env` запустится только на базе, имя которой содержит `beauty_crm`. Для тестов используйте только `.env.test` со значением `_test`.

### 5.2. Приоритет значений (важно для безопасности)

Проверено ✅ на `dotenv-cli` той же версии, что в проекте:

1. Переменная, **уже заданная в окне PowerShell** (`$env:DB_URL = ...` или в системных переменных Windows), **выигрывает** у значения из `.env`/`.env.test`.
2. Если переменной в окружении нет, берётся значение из файла.

Поэтому перед каждым запуском проверьте, нет ли в окне «забытых» переменных, указывающих на рабочую базу:

```powershell
Get-ChildItem Env: | Where-Object { $_.Name -match '^(DB_|APP_REQUIRE|SPRING_|MAIL_LOG)' } | Select-Object Name
```

⚠️ Ожидаемо: пусто (значения не выводятся). Если список не пуст и вы не задавали их сознательно:

```powershell
Remove-Item Env:DB_URL, Env:DB_USERNAME, Env:DB_PASSWORD -ErrorAction SilentlyContinue
```

Защита работает по принципу «запрещено, пока не подтверждено»: если `APP_REQUIRE_DB_NAME` не задана или пуста, если `DB_URL` пуст или неверного формата, или имя базы не содержит требуемый фрагмент, приложение останавливается **до** создания подключения и до миграций Flyway (сообщение вида «Запуск остановлен: имя базы данных … не содержит …», в нём только имя базы, без пароля). Это действует и при `npm run dev`, и при запуске тестов.

Что именно будет использовано (пароль не выводится):

```powershell
Select-String -Path .env.test -Pattern '^(DB_URL|APP_REQUIRE_DB_NAME|MAIL_LOG_ONLY)='
```

## 6. Создание тестовой БД и прав

Папка: любая. Команды запросят пароль root MySQL.

```powershell
mysql -u root -p
```

Затем **внутри** `mysql>` (SQL ✅ выполнен на MySQL 8.0.46):

```sql
CREATE DATABASE beauty_crm_flyway_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'beauty_crm_user'@'localhost' IDENTIFIED BY 'ВАШ_ПАРОЛЬ';
GRANT ALL PRIVILEGES ON beauty_crm_flyway_test.* TO 'beauty_crm_user'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

Ожидаемо: `Query OK`. Если пользователь `beauty_crm_user` уже существует и работает с рабочей базой, **не** создавайте нового и не меняйте пароль - достаточно строки `GRANT ... ON beauty_crm_flyway_test.*`. Пользователь получает права только на тестовую базу.

Проверка прав ✅:

```powershell
mysql -u beauty_crm_user -p -e "SHOW DATABASES;"
```

Ожидаемо: в списке есть `beauty_crm_flyway_test`.

### 6.1. (По желанию) скопировать данные рабочей БД в тестовую

Команда **только читает** рабочую БД. Не используйте конвейер `mysqldump | mysql` в PowerShell: он портит кириллицу. Используйте файл:

```powershell
mysqldump -u root -p --single-transaction --routines --result-file=copy_for_test.sql beauty_crm
mysql -u root -p beauty_crm_flyway_test -e "source copy_for_test.sql"
```

✅ (выполнено в Linux). Ожидаемо: файл `copy_for_test.sql` создан, ошибок нет. Проверка: `mysql -u root -p -e "SELECT COUNT(*) FROM clients" beauty_crm_flyway_test` - число такое же, как в рабочей БД.

Файл `copy_for_test.sql` содержит персональные данные и хеши паролей: не отправляйте и не коммитьте его, удалите после копирования (`Remove-Item copy_for_test.sql`).

Если пропустить копирование, Flyway создаст пустую схему с нуля, а владелец создастся из `OWNER_EMAIL`.

## 7. Миграции Flyway

Отдельной команды нет: Flyway запускается **вместе с backend** и применяет миграции к базе из `DB_URL`.

- Пустая БД: выполняются V1-V5.
- Копия существующей БД: Flyway принимает схему как версию 1 (`baseline`), выполняет V2-V5.

Перед первым запуском на копии существующей БД можно проверить данные ✅:

```powershell
mysql -u root -p beauty_crm_flyway_test -e "source scripts/pre-migration-check.sql"
```

Ожидаемо: три запроса без строк результата (мы запускаем скрипт командой `source`, потому что в PowerShell оператор `<` не работает; в пути используйте обычные `/`).

## 8. Запуск backend и frontend

Папка: корень проекта.

Вместе (backend + frontend), тестовая среда:

```powershell
npm run dev:test
```

Только backend:

```powershell
npx dotenv -e .env.test -- .\mvnw.cmd spring-boot:run
```

⚠️ Первый запуск скачивает Maven и зависимости (несколько минут, нужен интернет).

Что должно появиться в логе backend ⚠️ (по порядку):

1. `Database target: 'beauty_crm_flyway_test'` - **имя базы, к которой пойдёт подключение**. Если здесь другое имя - немедленно остановите (`Ctrl+C`).
2. `Successfully baselined schema with version: 1` (только для копии существующей БД) и `Migrating schema ... to version "2 - salons"` ... `"5 - appointments snapshot"` / `Successfully applied 4 migrations`.
3. `Tomcat started on port 8080`, `Started BeautyCrmApplication`.

Frontend: `http://localhost:5173`. Backend: `http://localhost:8080`.

Если backend не стартует:
- `Запуск остановлен: имя базы данных 'beauty_crm' не содержит '_test'` - сработала защита; `DB_URL` указывает не на тестовую БД (см. п. 5.2).
- `Access denied for user` - неверные `DB_USERNAME`/`DB_PASSWORD` или нет прав (п. 6).
- `Schema-validation: missing column/table` - миграции не применились или применились частично; см. `docs/FLYWAY.md`.
- `Port 8080 was already in use` - уже запущен другой экземпляр (п. 13).

## 9. Frontend отдельно и сборка

Папка: `frontend`.

```powershell
cd frontend
npm run dev        # режим разработки, http://localhost:5173
npm run build      # проверка типов (tsc) и сборка
cd ..
```

Тесты и линтер frontend ✅ (выполнены: 32 теста, 0 ошибок линтера):

```powershell
cd frontend
npm test
npx oxlint
cd ..
```

Ожидаемо: `Test Files  4 passed (4)`, `Tests  32 passed (32)`; линтер: `0 errors` (5 предупреждений в старом `App.tsx` известны). То же из корня: `npm run test:frontend`.

✅ `npm run build` выполнен. Ожидаемо: `✓ built in ...ms`, код возврата 0. Ошибки TypeScript останавливают сборку.

## 10. Тесты

Папка: корень проекта. Все команды используют `.env.test`.

Компиляция backend ⚠️:

```powershell
npx dotenv -e .env.test -- .\mvnw.cmd clean compile
```

Ожидаемо: `BUILD SUCCESS`.

Все тесты ⚠️:

```powershell
npm run test:backend
```

Состав: 23 юнит-теста (без БД), 70 интеграционных тестов (с реальным сервером и тестовой БД), плюс проверка загрузки контекста Spring.

Ожидаемо в конце: `Tests run: N, Failures: 0, Errors: 0, Skipped: 0` и `BUILD SUCCESS`.

- **Ошибка «Тесты остановлены до подключения к базе данных»** - защита сработала: `APP_REQUIRE_DB_NAME` не задан, не содержит `test` или имя базы в `DB_URL` его не содержит. Тесты в этом случае **не пропускаются**, а падают, и к базе не подключаются. Проверьте `.env.test` и переменные окружения (п. 5.2). Любое `Skipped` больше 0 для интеграционных тестов считайте проблемой.
- Один тестовый класс: `npx dotenv -e .env.test -- .\mvnw.cmd test "-Dtest=ScheduleRulesTest"`.
- Только быстрые юнит-тесты (не запускают Spring: ни БД, ни пароли не нужны): `npx dotenv -e .env.test -- .\mvnw.cmd test "-Dtest=ScheduleRulesTest,DatabaseTargetGuardTest"`.

Интеграционные тесты создают строки `it-...@test.local` и удаляют их в конце. Если тест упал и что-то осталось, удалите вручную в **тестовой** БД: `DELETE FROM users WHERE email LIKE 'it-%@test.local';`.

## 11. Как проверить, что backend работает с нужной БД

1. Строка `Database target: '...'` в начале лога (п. 8).
2. Список соединений ✅ (SQL выполнен; замените `beauty_crm_user` на ваш `DB_USERNAME`): пока backend запущен,

```powershell
mysql -u root -p -e "SELECT COALESCE(db,'(none)') AS db, COUNT(*) AS connections FROM information_schema.processlist WHERE user='beauty_crm_user' GROUP BY db;"
```

   ⚠️ Ожидаемо: только `beauty_crm_flyway_test`. Если там есть `beauty_crm` - backend подключён к рабочей базе: остановите его.
3. Flyway оставил следы **только в тестовой** БД ✅:

```powershell
mysql -u root -p -e "SELECT version, description, success FROM flyway_schema_history" beauty_crm_flyway_test
mysql -u root -p -N -e "SHOW TABLES LIKE 'flyway_schema_history'" beauty_crm
```

   Первая команда: список миграций с `success = 1`. Вторая (рабочая БД): **пустой вывод**. Если таблица есть, миграции уже были применены к рабочей БД.

## 12. Проверка API (PowerShell)

Backend должен быть запущен (п. 8). Используйте e-mail и пароль владельца из `.env.test`. Для простоты примеры с латиницей: Windows PowerShell 5.1 портит кириллицу в `-Body`; для русского текста кодируйте тело в UTF-8: `-Body ([Text.Encoding]::UTF8.GetBytes($json))`.

⚠️ Все команды этого раздела не выполнялись (нет Windows и запуска Spring), примеры ответов см. в `REPORT-v3.md`.

```powershell
$base = 'http://localhost:8080/api'

# 1. вход: ожидаемо объект с token и role = OWNER
$body = @{ email = 'owner-test@example.test'; password = 'ВАШ_ПАРОЛЬ' } | ConvertTo-Json
$login = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType 'application/json' -Body $body
$h = @{ Authorization = "Bearer $($login.token)" }

# 2. каталог: создать услугу, получить список
$svc = @{ name = 'Test facial'; description = 'demo'; price = 3500; durationMinutes = 60 } | ConvertTo-Json
$service = Invoke-RestMethod -Method Post -Uri "$base/services" -Headers $h -ContentType 'application/json' -Body $svc
Invoke-RestMethod -Uri "$base/services" -Headers $h

# 3. мастер (id существующей карточки) оказывает услугу
$masterId = 1
$link = @{ serviceId = $service.id } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "$base/masters/$masterId/services" -Headers $h -ContentType 'application/json' -Body $link

# 4. расписание: понедельник 10:00-14:00 (weekday: 1 = понедельник ... 7 = воскресенье)
$wh = @{ weekday = 1; startTime = '10:00'; endTime = '14:00' } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "$base/masters/$masterId/working-hours" -Headers $h -ContentType 'application/json' -Body $wh

# 5. свободные слоты на ближайший понедельник
$d = (Get-Date); while ($d.DayOfWeek -ne 'Monday') { $d = $d.AddDays(1) }
$date = $d.ToString('yyyy-MM-dd')
Invoke-RestMethod -Uri "$base/masters/$masterId/availability?serviceId=$($service.id)&date=$date" -Headers $h
```

Ожидаемо в п. 5: объект с `slots` (`start`/`end` вида `10:00`, `10:30`, ... `13:00`). Ошибка вида `(409) Conflict` или `(404)` - тело ответа с причиной читается так:

```powershell
try { Invoke-RestMethod -Uri "$base/services/999999" -Headers $h } catch { $_.ErrorDetails.Message }
```

Ожидаемо: `{"message":"Услуга не найдена"}` (код 404).

Проверка защиты: запрос без токена должен вернуть **401**, а не 403 и не 500:

```powershell
try { Invoke-RestMethod -Uri "$base/services" } catch { $_.Exception.Response.StatusCode.value__ }
```

## 13. Остановка

- `npm run dev:test` / `npm run dev`: нажмите `Ctrl+C` в этом окне (backend и frontend останавливаются вместе).
- Если процессы остались ⚠️:

```powershell
Get-NetTCPConnection -LocalPort 8080,5173 -State Listen -ErrorAction SilentlyContinue | Select-Object LocalPort, OwningProcess
Stop-Process -Id <номер_из_OwningProcess> -Force
```

- MySQL (если нужно) ⚠️: `Stop-Service MySQL80` (от имени администратора).
- Docker: в проекте не используется. Если вы запускали MySQL в контейнере: `docker ps`, затем `docker stop <имя_контейнера>`.

## 14. Частые проблемы

| Симптом | Причина и действие |
|---|---|
| `mysql` / `java` не распознаны | Нет в PATH: полный путь к `.exe` или новое окно PowerShell после установки |
| `выполнение сценариев отключено` | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| Backend: `имя базы данных ... не содержит '_test'` | `DB_URL` указывает не на тестовую БД. Проверьте п. 5.2 (в том числе переменные окружения) |
| Backend: `Access denied for user` | Неверный пароль или нет прав на тестовую БД (п. 6) |
| Backend: `Schema-validation: missing column` | Миграции не применились. Лог Flyway и `docs/FLYWAY.md` |
| Backend: `JWT secret ...` / `Could not resolve placeholder 'JWT_SECRET'` | Не задан `JWT_SECRET` в `.env.test` |
| Регистрация: 503 «Не удалось отправить письмо» | SMTP не настроен. Поставьте `MAIL_LOG_ONLY=true` и возьмите ссылку из лога backend |
| Ссылка подтверждения ведёт не туда | `FRONTEND_URL` должен быть `http://localhost:5173` |
| Тесты: `Тесты остановлены до подключения к базе данных` | Не задан `APP_REQUIRE_DB_NAME` (с `test` внутри) или `DB_URL` указывает на другую базу (защита от запуска на рабочей БД) |
| `Port 8080 was already in use` | Остался прежний экземпляр, п. 13 |
| Кракозябры вместо кириллицы при копировании БД | Не используйте `mysqldump \| mysql` в PowerShell, только `--result-file` и `source` (п. 6.1) |
| 401 на всех запросах после долгой работы | Токен действует 24 часа: войдите заново (frontend делает это сам) |
