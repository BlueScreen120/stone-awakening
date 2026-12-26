# Stone Awakening — официальный сайт

Сайт стимпанк-лаунчера и сборки Minecraft **Stone Awakening** (NeoForge 1.21.1).

- Публичный адрес: https://bluescreen120.github.io/stone-awakening/
- Лаунчер, моды, новости, раздел «Как играть» и личный кабинет.

## Структура

- `index.html` — единственная страница сайта;
- `css/`, `js/`, `assets/` — стили, скрипты, шрифты и изображения;
- `downloads/` — файлы для скачивания (моды, архивы, `Launcher.jar`);
- `robots.txt`, `sitemap.xml` — для поисковых систем.

Установщик лаунчера (`StoneAwakeningLauncher-Setup-1.5.0.exe`, ~186 МБ) размещён
в разделе **Releases** этого репозитория и подключён кнопкой «Скачать установщик».
Это лёгкий установщик: лаунчер ставится в `%APPDATA%\.awakening`, а Minecraft 1.21.1
с модами и ресурсы докачиваются при первом нажатии «Играть» в
`%APPDATA%\.awakening\versions\Stone Awakening` и `%APPDATA%\.awakening\assets`.
Перед запуском игры лаунчер 1.5.0+ автоматически проверяет официальные моды по
списку `mods.txt` на GitHub Pages и обновляет их, сохраняя моды, добавленные игроком.
Предыдущие версии (например, `v1.4.0`, `v1.3.1`, `v1.3.0` и `v1.2.0`) остаются в **Releases** для отката.

## Обновление модов

Официальные моды и список `mods.txt` лежат в отдельном репозитории GitHub Pages
`BlueScreen120/stone-awakening-game` (локальная папка `Game-hosting`). Чтобы выпустить
обновление модов после 1.5.0, пересобирать лаунчер не нужно:

1. Замените или добавьте `.jar` в `Launcher\LaunchServer\updates\Minecraft\mods`.
2. Выполните из корня проекта:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Site\build-game-hosting.ps1 -Push
```

Скрипт синхронизирует `Minecraft` в `Game-hosting`, пересчитает SHA-256 и размеры
`mods.txt` и запушит изменения в `main`. Лаунчер скачает новые и изменённые моды при
следующем нажатии «Играть»; удалённые из официального списка файлы он уберёт только
из числа тех, что устанавливал сам.

## Аккаунты (API)

Личный кабинет работает через отдельный API: Cloudflare Worker + база D1.
Исходники API — в папке `cloudflare/` рабочей копии проекта, в публикацию
GitHub Pages она не входит.

- Адрес API: https://stone-awakening-accounts.bluescreen120.workers.dev
- Этот же аккаунт используется для входа в лаунчер: лаунчер отправляет никнейм
  и пароль на `POST /api/login`, пароль не сохраняется локально.
- Пароли хранятся только в виде PBKDF2-SHA256-хешей (100 000 итераций, случайная соль).
- В D1 хранятся пользователи, хеши паролей, сессии (только SHA-256-хеши токенов)
  и данные профиля: избранное, сохранённые статьи, история загрузок.
- Доступ к API разрешён только с `https://bluescreen120.github.io`
  и `http://127.0.0.1:8090` (для разработки) — список задаётся в `ALLOWED_ORIGINS`
  в `cloudflare/wrangler.jsonc`.

Обновление API (нужен Node.js):

```powershell
cd cloudflare
npx wrangler deploy
```

Схема базы лежит в `cloudflare/schema.sql`.

## Обновление

Сайт статический: GitHub Pages раздаёт его напрямую из ветки `main`.
После сборки нового установщика прикрепите его к релизу в разделе **Releases**
(отметка Latest), обновите версию и ссылку в `index.html` и `README.md`, затем
пересоберите `Site-hosting`:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Site\build-hosting.ps1
```

Текущий релиз — `v1.5.0`; установщик — `StoneAwakeningLauncher-Setup-1.5.0.exe`.
