# Stone Awakening — сайт

Статический сайт сборки Minecraft **Stone Awakening** (NeoForge 1.21.1), который раздаётся через GitHub Pages.

В этом репозитории лежит **только сайт**: HTML, CSS, JavaScript и картинки. Исходников лаунчера, установщиков и релизов здесь нет — они находятся в отдельных репозиториях (см. таблицу ниже).

- Публичный адрес: https://honkytonko.github.io/stone-awakening/
- Публикация: GitHub Pages, ветка `main`, корень репозитория

## Что есть на сайте

- главная страница с описанием сборки и лаунчера;
- новости;
- раздел «Как играть» и FAQ;
- кнопка **«Скачать установщик»** — всегда ведёт на последний релиз лаунчера;
- кнопка **«Скачать моды»** — собирает ZIP с официальными модами прямо в браузере;
- личный кабинет: регистрация, вход, история загрузок;
- ссылки на Discord и Telegram.

## Структура

- `index.html` — единственная страница сайта;
- `css/styles.css` — стили (тема «Beach»);
- `js/app.js` — новости, шапка, меню, модальные окна, параллакс;
- `js/account.js` — личный кабинет и запросы к API аккаунтов;
- `js/mods.js` — загрузка списка модов, проверка размера и SHA-256, сборка `stone-awakening-mods.zip` в браузере;
- `js/installer.js` — кнопки «Скачать установщик»: запрашивает последний релиз репозитория лаунчера через GitHub API, подставляет прямую ссылку на `StoneAwakening-Setup-*.exe`, обновляет версию лаунчера и размер файла в кнопках (кеш в `localStorage` на 10 минут; запасная ссылка — страница последнего релиза);
- `js/effects.js` — визуальные эффекты;
- `assets/` — изображения, шрифты, иконки;
- `robots.txt`, `sitemap.xml` — для поисковых систем;
- `google9cbed1a21073cd8f.html` — подтверждение прав на сайт для Google;
- `.nojekyll` — отключает сборку через Jekyll на GitHub Pages.

## Установщик лаунчера

Установщик не хранится в этом репозитории и не привязан к нему. Кнопка «Скачать установщик» на сайте автоматически берёт последний релиз из репозитория
[`HonkyTonko/stone-awakening-launcher`](https://github.com/HonkyTonko/stone-awakening-launcher/releases/latest).

Чтобы выпустить новую версию лаунчера, достаточно опубликовать релиз (не черновик и не prerelease) с установщиком `StoneAwakening-Setup-<версия>.exe` в репозитории лаунчера — сайт подхватит его сам, править `index.html` не нужно.

## Загрузка модов на сайте

Кнопка **«Скачать моды»** собирает архив прямо в браузере: `js/mods.js` читает
`manifest.json` репозитория [`HonkyTonko/stone-awakening-updates`](https://github.com/HonkyTonko/stone-awakening-updates/blob/main/manifest.json), берёт из него записи `mods/*.jar` (папка [`server-files/mods`](https://github.com/HonkyTonko/stone-awakening-updates/tree/main/server-files/mods)), скачивает каждый `.jar` по ссылке из манифеста, проверяет размер и SHA-256 и только после успешной проверки всех файлов отдаёт `stone-awakening-mods.zip` (файлы лежат в корне архива). Если список или какой-либо мод недоступен либо не прошёл проверку, архив не скачивается и показывается ошибка. Счётчики «N модов» на странице также обновляются по манифесту при загрузке.

Чтобы добавить или обновить мод, положите `.jar` в `server-files/mods` репозитория `stone-awakening-updates` и запушьте в `main` — workflow **Publish manifest** пересчитает `manifest.json`, и сайт сразу начнёт отдавать новый набор модов без пересборки сайта.

## Аккаунты (API)

Личный кабинет работает через отдельный API: Cloudflare Worker + база D1. Исходники API в этот репозиторий не входят.

- Адрес API: https://stone-awakening-accounts.bluescreen120.workers.dev
- Этот же аккаунт используется для входа в лаунчер: лаунчер отправляет никнейм и пароль на `POST /api/login`, пароль не сохраняется локально.
- Пароли хранятся только в виде PBKDF2-SHA256-хешей (100 000 итераций, случайная соль).
- В D1 хранятся пользователи, хеши паролей, сессии (только SHA-256-хеши токенов) и история загрузок.
- Доступ к API разрешён только с `https://honkytonko.github.io` и `http://127.0.0.1:8090` / `http://localhost:8090` (для разработки) — список задаётся в `ALLOWED_ORIGINS`.

## Обновление сайта

Сайт статический: GitHub Pages раздаёт файлы напрямую из ветки `main`. Измените нужные файлы, закоммитьте и запушьте в `main` — Pages пересоберётся автоматически. Пересобирать лаунчер или установщик для обновления сайта не нужно.

## Связанные репозитории

| Репозиторий | Что там |
|---|---|
| [`HonkyTonko/stone-awakening`](https://github.com/HonkyTonko/stone-awakening) | этот репозиторий — только сайт (GitHub Pages) |
| [`HonkyTonko/stone-awakening-launcher`](https://github.com/HonkyTonko/stone-awakening-launcher) | исходники, релизы и установщики лаунчера |
| [`HonkyTonko/stone-awakening-updates`](https://github.com/HonkyTonko/stone-awakening-updates) | файлы для лаунчера: `server-files/`, `manifest.json`, `launcher-release.json` |
| [`HonkyTonko/stone-awakening-game`](https://github.com/HonkyTonko/stone-awakening-game) | файлы игры и официальные моды (`mods.txt`, `Minecraft/mods/`) |
