/* ============================================================
   Stone Awakening — система аккаунтов
   Профиль хранится на сервере аккаунтов (Cloudflare Workers + D1):
   вход, история загрузок и настройки доступны с любого устройства
   после входа. Пароль не хранится в открытом виде: на сервере
   только соль и PBKDF2-хеш.
   ============================================================ */
(function () {
  "use strict";

  const API_BASE = "https://stone-awakening-accounts.bluescreen120.workers.dev";
  const SESSION_KEY = "sa_session_v1";
  const LEGACY_USERS_KEY = "sa_accounts_v1";
  const MAX_HISTORY = 30;
  // Тот же формат ника, что в лаунчере и Minecraft: латиница, цифры и «_», 3–16 символов.
  const USERNAME_RE = /^[A-Za-z0-9_]{3,16}$/;

  const accountModal = document.getElementById("accountModal");
  const accountDialog = accountModal ? accountModal.querySelector(".account-dialog") : null;
  const accountContent = document.getElementById("accountContent");
  const accountButton = document.getElementById("accountButton");
  const accountButtonAvatar = document.getElementById("accountButtonAvatar");
  const accountButtonLabel = document.getElementById("accountButtonLabel");
  const toastRegion = document.getElementById("toastRegion");

  if (!accountModal || !accountDialog || !accountContent) return;

  /* ---------- Утилиты ---------- */
  function esc(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getInitial(username) {
    const chars = Array.from(String(username || "").trim());
    return (chars[0] || "?").toUpperCase();
  }

  function formatJoinDate(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    try {
      return new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" })
        .format(d)
        .replace(/\s*г\.$/, "");
    } catch (err) {
      return d.toLocaleDateString();
    }
  }

  function formatDateTime(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    try {
      return new Intl.DateTimeFormat("ru-RU", {
        day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"
      }).format(d);
    } catch (err) {
      return d.toLocaleString();
    }
  }

  function showToast(message, type) {
    if (!toastRegion) return;
    const kind = type || "success";
    const el = document.createElement("div");
    el.className = "toast toast--" + kind;
    const iconId = kind === "error" ? "i-info" : kind === "info" ? "i-info" : "i-check";
    el.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#' + iconId + '"></use></svg><span></span>';
    el.querySelector("span").textContent = message;
    toastRegion.appendChild(el);

    while (toastRegion.children.length > 3) {
      toastRegion.removeChild(toastRegion.firstElementChild);
    }

    window.setTimeout(function () {
      if (el.parentNode !== toastRegion) return;
      el.classList.add("is-leaving");
      window.setTimeout(function () {
        if (el.parentNode === toastRegion) toastRegion.removeChild(el);
      }, 240);
    }, 3600);
  }

  /* ---------- Сервер аккаунтов (Cloudflare Worker + D1) ---------- */
  let storageOk = true;
  let sessionToken = null;

  try {
    window.localStorage.setItem("__sa_probe", "1");
    window.localStorage.removeItem("__sa_probe");
    window.localStorage.removeItem(LEGACY_USERS_KEY);
    const savedToken = window.localStorage.getItem(SESSION_KEY);
    if (savedToken && /^[a-f0-9]{64}$/i.test(savedToken)) sessionToken = savedToken.toLowerCase();
    else if (savedToken) window.localStorage.removeItem(SESSION_KEY);
  } catch (err) {
    storageOk = false;
  }

  let accountUser = null;
  let authEpoch = 0;
  let writeChain = Promise.resolve();

  function currentUser() {
    return accountUser;
  }

  function saveSession(nextToken) {
    sessionToken = nextToken || null;
    if (!storageOk) return;
    try {
      if (sessionToken) window.localStorage.setItem(SESSION_KEY, sessionToken);
      else window.localStorage.removeItem(SESSION_KEY);
    } catch (err) {
      /* сессия останется активной до перезагрузки страницы */
    }
  }

  function normalizeUser(raw) {
    raw = raw || {};
    return {
      username: typeof raw.username === "string" ? raw.username : "",
      createdAt: typeof raw.createdAt === "string" ? raw.createdAt : "",
      // Поля favorites и savedNews сохранены в модели для совместимости с API
      // и старыми профилями: сайт их больше не показывает и не изменяет.
      favorites: Array.isArray(raw.favorites)
        ? raw.favorites.filter(function (x) { return typeof x === "string"; })
        : [],
      savedNews: Array.isArray(raw.savedNews)
        ? raw.savedNews.filter(function (x) { return typeof x === "string"; })
        : [],
      downloads: Array.isArray(raw.downloads)
        ? raw.downloads.filter(function (d) { return d && typeof d.name === "string" && typeof d.at === "string"; })
        : []
    };
  }

  async function apiRequest(method, path, body, options) {
    options = options || {};
    let token = null;
    if (options.token) token = options.token;
    else if (options.auth !== false) token = sessionToken;

    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;

    const init = { method: method, headers: headers, cache: "no-store" };
    if (body !== undefined) init.body = JSON.stringify(body);

    let response;
    try {
      response = await fetch(API_BASE + path, init);
    } catch (err) {
      const networkError = new Error("Нет связи с сервером аккаунтов. Проверьте подключение к интернету и попробуйте ещё раз.");
      networkError.code = "NETWORK";
      networkError.status = 0;
      throw networkError;
    }

    let data = null;
    const text = await response.text();
    if (text) {
      try { data = JSON.parse(text); } catch (err) { data = null; }
    }

    if (response.ok) return data || {};

    const apiError = new Error((data && data.message) || "Не удалось выполнить действие. Попробуйте ещё раз.");
    apiError.code = (data && data.error) || "HTTP_" + response.status;
    apiError.status = response.status;
    throw apiError;
  }

  function queueProfileWrite() {
    const user = accountUser;
    if (!user) return;
    const payload = {
      favorites: user.favorites.slice(),
      savedNews: user.savedNews.slice(),
      downloads: user.downloads.slice()
    };
    const epoch = authEpoch;
    writeChain = writeChain.then(function () {
      if (!accountUser || epoch !== authEpoch) return;
      return apiRequest("PATCH", "/api/me", payload, { auth: true }).then(function () {}, function (err) {
        if (epoch !== authEpoch) return;
        if (err && err.status === 401) {
          expireSession();
        } else {
          showToast(err && err.message ? err.message : "Не удалось сохранить изменения. Попробуйте ещё раз.", "error");
        }
      });
    });
  }

  function expireSession() {
    authEpoch += 1;
    accountUser = null;
    saveSession(null);
    authTab = "login";
    profileTab = "downloads";
    renderHeaderAccount();
    if (accountOpen) renderAccount('[data-auth-tab="login"]', true);
    showToast("Сессия истекла. Войдите снова.", "info");
  }

  /* ---------- Состояние интерфейса ---------- */
  let authTab = "login";
  let profileTab = "downloads";
  let accountOpen = false;
  let lastFocused = null;

  /* ---------- Шапка и синхронизация со страницей ---------- */
  function renderHeaderAccount() {
    if (!accountButton || !accountButtonAvatar || !accountButtonLabel) return;
    const user = currentUser();
    if (user) {
      accountButton.classList.add("is-logged");
      accountButtonAvatar.innerHTML = "";
      accountButtonAvatar.textContent = getInitial(user.username);
      accountButtonLabel.textContent = user.username;
      accountButton.setAttribute("aria-label", "Личный кабинет: " + user.username);
      accountButton.title = "Личный кабинет — " + user.username;
    } else {
      accountButton.classList.remove("is-logged");
      accountButtonAvatar.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-user"></use></svg>';
      accountButtonLabel.textContent = "Войти";
      accountButton.setAttribute("aria-label", "Войти в личный кабинет");
      accountButton.title = "Войти в личный кабинет";
    }
  }

  /* ---------- Разметка: гостевой экран ---------- */
  function storageWarningHtml() {
    if (storageOk) return "";
    return (
      '<div class="account-context account-context--warn">' +
        '<svg class="icon" aria-hidden="true"><use href="#i-info"></use></svg>' +
        "<p>Не удалось сохранить сессию: после перезагрузки страницы потребуется войти снова.</p>" +
      "</div>"
    );
  }

  function storageNoteHtml() {
    return (
      '<div class="account-storage-note">' +
        '<svg class="icon" aria-hidden="true"><use href="#i-lock"></use></svg>' +
        "<p><strong>Аккаунт надёжно защищён.</strong> Пароль хранится только в виде криптографического хеша, а история загрузок и настройки доступны после входа с любого устройства.</p>" +
      "</div>"
    );
  }

  function authTabButton(kind, label) {
    const active = authTab === kind;
    const id = kind === "login" ? "accountTabLogin" : "accountTabRegister";
    return (
      '<button class="account-tab' + (active ? " is-active" : "") + '" type="button" role="tab" id="' + id + '"' +
        ' data-auth-tab="' + kind + '" aria-selected="' + (active ? "true" : "false") + '" aria-controls="accountAuthPanel"' +
        ' tabindex="' + (active ? "0" : "-1") + '">' + label + "</button>"
    );
  }

  function loginFormHtml() {
    return (
      '<form class="account-form" data-auth-form="login" novalidate>' +
        '<label class="field">' +
          '<span class="field-label">Никнейм</span>' +
          '<input type="text" name="username" autocomplete="username" maxlength="16" placeholder="Например, Steve_Builder" autocapitalize="off" spellcheck="false" required>' +
        "</label>" +
        '<label class="field">' +
          '<span class="field-label">Пароль</span>' +
          '<input type="password" name="password" autocomplete="current-password" maxlength="100" placeholder="Ваш пароль" required>' +
        "</label>" +
        '<p class="form-error" data-form-error role="alert" hidden></p>' +
        '<button class="btn btn-primary account-submit" type="submit">' +
          '<svg class="icon" aria-hidden="true"><use href="#i-lock"></use></svg>Войти' +
        "</button>" +
      "</form>" +
      '<p class="account-switch">Впервые здесь? <button class="link-btn" type="button" data-auth-tab="register">Создать аккаунт</button></p>'
    );
  }

  function registerFormHtml() {
    return (
      '<form class="account-form" data-auth-form="register" novalidate>' +
        '<label class="field">' +
          '<span class="field-label">Никнейм</span>' +
          '<input type="text" name="username" autocomplete="username" maxlength="16" placeholder="3–16 символов: латиница, цифры, «_»" autocapitalize="off" spellcheck="false" required>' +
        "</label>" +
        '<div class="form-row">' +
          '<label class="field">' +
            '<span class="field-label">Пароль</span>' +
            '<input type="password" name="password" autocomplete="new-password" maxlength="100" placeholder="Минимум 6 символов" required>' +
          "</label>" +
          '<label class="field">' +
            '<span class="field-label">Повторите пароль</span>' +
            '<input type="password" name="confirm" autocomplete="new-password" maxlength="100" placeholder="Ещё раз" required>' +
          "</label>" +
        "</div>" +
        '<p class="form-error" data-form-error role="alert" hidden></p>' +
        '<button class="btn btn-primary account-submit" type="submit">' +
          '<svg class="icon" aria-hidden="true"><use href="#i-user"></use></svg>Создать аккаунт' +
        "</button>" +
      "</form>" +
      '<p class="account-switch">Уже есть аккаунт? <button class="link-btn" type="button" data-auth-tab="login">Войти</button></p>'
    );
  }

  function guestHtml() {
    const panelLabel = authTab === "login" ? "accountTabLogin" : "accountTabRegister";
    return (
      '<div class="account-head">' +
        '<div class="account-identity">' +
          '<img class="account-logo" src="assets/img/avatar-96.png" width="72" height="72" alt="">' +
          "<div>" +
            '<p class="account-kicker">Stone Awakening</p>' +
            '<h2 id="accountModalTitle" class="account-title">Личный кабинет</h2>' +
            '<p class="account-sub">Войдите, чтобы видеть историю загрузок и управлять настройками аккаунта.</p>' +
          "</div>" +
        "</div>" +
      "</div>" +
      storageWarningHtml() +
      '<div class="account-tabs" role="tablist" aria-label="Вход и регистрация">' +
        authTabButton("login", "Вход") +
        authTabButton("register", "Регистрация") +
      "</div>" +
      '<div class="account-panel" id="accountAuthPanel" role="tabpanel" aria-labelledby="' + panelLabel + '">' +
        (authTab === "login" ? loginFormHtml() : registerFormHtml()) +
      "</div>" +
      storageNoteHtml()
    );
  }

  /* ---------- Разметка: личный кабинет ---------- */
  function profileEmptyHtml(iconId, title, text) {
    return (
      '<div class="profile-empty">' +
        '<span class="profile-empty-icon" aria-hidden="true"><svg class="icon"><use href="#' + iconId + '"></use></svg></span>' +
        "<div><strong>" + esc(title) + "</strong><p>" + esc(text) + "</p></div>" +
      "</div>"
    );
  }

  function downloadsPanelHtml(user) {
    return (
      '<div class="profile-block">' +
        '<div class="profile-block-head"><h3><svg class="icon" aria-hidden="true"><use href="#i-download"></use></svg>История загрузок</h3>' +
          (user.downloads.length ? '<button class="link-btn" type="button" data-clear-downloads>Очистить историю</button>' : "") +
        "</div>" +
        (user.downloads.length
          ? '<ul class="history-list">' + user.downloads.map(function (d) {
              return (
                '<li class="history-item">' +
                  '<span class="history-icon" aria-hidden="true"><svg class="icon"><use href="#i-download"></use></svg></span>' +
                  '<div class="history-main"><p>' + esc(d.name) + "</p><time datetime=\"" + esc(d.at) + "\">" + esc(formatDateTime(d.at)) + "</time></div>" +
                "</li>"
              );
            }).join("") + "</ul>"
          : profileEmptyHtml("i-download", "Загрузок пока нет", "Скачайте установщик лаунчера или архив модов — всё сохранится здесь.")) +
        '<p class="profile-hint">Здесь сохраняются последние ' + MAX_HISTORY + " загрузок, выполненных под вашим аккаунтом.</p>" +
      "</div>"
    );
  }

  function settingsPanelHtml(user) {
    return (
      '<div class="profile-block">' +
        '<div class="profile-block-head"><h3><svg class="icon" aria-hidden="true"><use href="#i-lock"></use></svg>Смена пароля</h3></div>' +
        '<form class="account-form" data-account-form="change-password" novalidate>' +
          '<input type="text" name="username" autocomplete="username" value="' + esc(user.username) + '" hidden readonly>' +
          '<label class="field">' +
            '<span class="field-label">Текущий пароль</span>' +
            '<input type="password" name="current" autocomplete="current-password" maxlength="100" required>' +
          "</label>" +
          '<div class="form-row">' +
            '<label class="field">' +
              '<span class="field-label">Новый пароль</span>' +
              '<input type="password" name="password" autocomplete="new-password" maxlength="100" placeholder="Минимум 6 символов" required>' +
            "</label>" +
            '<label class="field">' +
              '<span class="field-label">Повторите новый пароль</span>' +
              '<input type="password" name="confirm" autocomplete="new-password" maxlength="100" placeholder="Ещё раз" required>' +
            "</label>" +
          "</div>" +
          '<p class="form-error" data-form-error role="alert" hidden></p>' +
          '<div class="form-actions"><button class="btn btn-primary btn-small" type="submit">Сменить пароль</button></div>' +
        "</form>" +
      "</div>" +
      '<div class="profile-block profile-block--danger">' +
        '<div class="profile-block-head"><h3><svg class="icon" aria-hidden="true"><use href="#i-trash"></use></svg>Удаление аккаунта</h3></div>' +
        '<p class="danger-text">Аккаунт, история загрузок и настройки будут удалены без возможности восстановления.</p>' +
        '<form class="account-form" data-account-form="delete-account" novalidate>' +
          '<label class="field">' +
            '<span class="field-label">Пароль для подтверждения</span>' +
            '<input type="password" name="password" autocomplete="current-password" maxlength="100" required>' +
          "</label>" +
          '<p class="form-error" data-form-error role="alert" hidden></p>' +
          '<div class="form-actions"><button class="btn btn-danger btn-small" type="submit"><svg class="icon" aria-hidden="true"><use href="#i-trash"></use></svg>Удалить аккаунт навсегда</button></div>' +
        "</form>" +
      "</div>"
    );
  }

  function profileTabButton(kind, label, count, iconId) {
    const active = profileTab === kind;
    const id = "profileTab" + kind.charAt(0).toUpperCase() + kind.slice(1);
    const countHtml = count === null || count === undefined
      ? ""
      : ' <span class="account-tab-count">' + count + "</span>";
    return (
      '<button class="account-tab' + (active ? " is-active" : "") + '" type="button" role="tab" id="' + id + '"' +
        ' data-profile-tab="' + kind + '" aria-selected="' + (active ? "true" : "false") + '" aria-controls="profilePanel"' +
        ' tabindex="' + (active ? "0" : "-1") + '">' +
        '<svg class="icon" aria-hidden="true"><use href="#' + iconId + '"></use></svg>' + label + countHtml +
      "</button>"
    );
  }

  function profileHtml(user) {
    const dlCount = user.downloads.length;
    const joined = formatJoinDate(user.createdAt);
    const panelId = "profileTab" + profileTab.charAt(0).toUpperCase() + profileTab.slice(1);
    const panel = profileTab === "settings" ? settingsPanelHtml(user) : downloadsPanelHtml(user);

    return (
      '<div class="account-head">' +
        '<div class="account-identity">' +
          '<span class="account-avatar account-avatar--lg" aria-hidden="true">' + esc(getInitial(user.username)) + "</span>" +
          "<div>" +
            '<p class="account-kicker">Личный кабинет</p>' +
            '<h2 id="accountModalTitle" class="account-title">' + esc(user.username) + "</h2>" +
            (joined ? '<p class="account-sub">В Stone Awakening с ' + esc(joined) + "</p>" : "") +
          "</div>" +
        "</div>" +
        '<button class="btn btn-secondary btn-small" type="button" data-account-logout>' +
          '<svg class="icon" aria-hidden="true"><use href="#i-logout"></use></svg>Выйти' +
        "</button>" +
      "</div>" +
      storageWarningHtml() +
      '<div class="account-tabs" role="tablist" aria-label="Разделы личного кабинета">' +
        profileTabButton("downloads", "Загрузки", dlCount, "i-download") +
        profileTabButton("settings", "Настройки", null, "i-lock") +
      "</div>" +
      '<div class="account-panel" id="profilePanel" role="tabpanel" aria-labelledby="' + panelId + '">' +
        panel +
      "</div>" +
      '<div class="account-storage-note">' +
        '<svg class="icon" aria-hidden="true"><use href="#i-lock"></use></svg>' +
        "<p><strong>Данные аккаунта защищены</strong> и не передаются третьим лицам.</p>" +
      "</div>"
    );
  }

  function renderAccount(focusSelector, resetScroll) {
    const user = currentUser();
    accountContent.innerHTML = user ? profileHtml(user) : guestHtml();
    if (resetScroll) accountDialog.scrollTop = 0;
    if (focusSelector) {
      window.requestAnimationFrame(function () {
        const target = accountContent.querySelector(focusSelector);
        if (target) target.focus({ preventScroll: false });
      });
    }
  }

  /* ---------- Открытие и закрытие окна аккаунта ---------- */
  function clearRegisterHash() {
    if (window.location.hash !== "#register") return;
    try {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    } catch (err) {
      /* если изменить адрес не удалось — просто игнорируем */
    }
  }

  function openAccount(focusSelector) {
    if (accountOpen) {
      renderAccount(focusSelector);
      return;
    }
    lastFocused = document.activeElement;
    accountOpen = true;
    renderAccount(focusSelector);
    accountModal.hidden = false;
    document.body.classList.add("modal-open");
    accountDialog.scrollTop = 0;
    window.requestAnimationFrame(function () {
      if (focusSelector && accountContent.querySelector(focusSelector)) return;
      accountDialog.focus({ preventScroll: true });
    });
  }

  function openRegister() {
    if (currentUser()) {
      clearRegisterHash();
      openAccount();
      return;
    }
    authTab = "register";
    clearRegisterHash();
    openAccount('form[data-auth-form="register"] [name="username"]');
  }

  function syncHashRoute() {
    if (window.location.hash !== "#register") return;
    if (currentUser()) {
      clearRegisterHash();
      return;
    }
    if (accountOpen) {
      authTab = "register";
      clearRegisterHash();
      renderAccount('form[data-auth-form="register"] [name="username"]', true);
      return;
    }
    openRegister();
  }

  function closeAccount(options) {
    if (!accountOpen) return;
    clearRegisterHash();
    accountOpen = false;
    accountModal.hidden = true;
    const newsStillOpen = !!(window.SA && typeof window.SA.isNewsModalOpen === "function" && window.SA.isNewsModalOpen());
    if (!newsStillOpen) document.body.classList.remove("modal-open");

    const restore = !options || options.restoreFocus !== false;
    if (restore) {
      let target = lastFocused && lastFocused !== document.body && document.contains(lastFocused) ? lastFocused : null;
      if (!target && accountButton) target = accountButton;
      if (target && typeof target.focus === "function") {
        target.focus({ preventScroll: true });
      }
    }
    lastFocused = null;
  }

  /* ---------- Действия с аккаунтом ---------- */
  function finishAuth(token, user, mode, extraToast) {
    authEpoch += 1;
    saveSession(token);
    accountUser = normalizeUser(user);

    authTab = "login";
    profileTab = "downloads";
    renderHeaderAccount();
    renderAccount('[data-profile-tab="downloads"]', true);
    showToast(mode === "register" ? "Аккаунт создан. Добро пожаловать!" : "Вы вошли как " + accountUser.username, "success");
    if (extraToast) showToast(extraToast, "success");
  }

  function showFormError(form, message, fieldName) {
    const errorEl = form.querySelector("[data-form-error]");
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.hidden = false;
    } else {
      showToast(message, "error");
    }
    if (fieldName) {
      const field = form.querySelector('[name="' + fieldName + '"]');
      if (field && typeof field.focus === "function") field.focus();
    }
  }

  function clearFormError(form) {
    const errorEl = form.querySelector("[data-form-error]");
    if (errorEl) {
      errorEl.hidden = true;
      errorEl.textContent = "";
    }
  }

  function setFormBusy(form, busy) {
    form.dataset.busy = busy ? "1" : "0";
    form.classList.toggle("is-busy", busy);
    const button = form.querySelector('button[type="submit"]');
    if (button) button.disabled = busy;
  }

  async function handleAuthSubmit(form, mode) {
    if (form.dataset.busy === "1") return;
    clearFormError(form);

    const data = new FormData(form);
    const usernameRaw = String(data.get("username") || "").trim();
    const password = String(data.get("password") || "");
    const confirmValue = mode === "register" ? String(data.get("confirm") || "") : "";

    if (!usernameRaw) {
      showFormError(form, "Введите никнейм.", "username");
      return;
    }
    if (!USERNAME_RE.test(usernameRaw)) {
      showFormError(form, "Никнейм: от 3 до 16 символов — латиница, цифры и «_».", "username");
      return;
    }
    if (!password) {
      showFormError(form, "Введите пароль.", "password");
      return;
    }
    if (password.length > 100) {
      showFormError(form, "Пароль слишком длинный (максимум 100 символов).", "password");
      return;
    }
    if (mode === "register") {
      if (password.length < 6) {
        showFormError(form, "Пароль должен содержать минимум 6 символов.", "password");
        return;
      }
      if (password !== confirmValue) {
        showFormError(form, "Пароли не совпадают. Проверьте раскладку и повторите ввод.", "confirm");
        return;
      }
    }

    setFormBusy(form, true);

    try {
      if (mode === "login") {
        const data = await apiRequest("POST", "/api/login", { username: usernameRaw, password: password }, { auth: false });
        finishAuth(data.token, data.user, "login");
      } else {
        const data = await apiRequest("POST", "/api/register", { username: usernameRaw, password: password }, { auth: false });
        finishAuth(data.token, data.user, "register");
      }
    } catch (err) {
      const message = err && err.message ? err.message : "Не удалось выполнить действие. Попробуйте ещё раз.";
      const code = err && err.code;
      if (code === "USER_NOT_FOUND" || code === "USERNAME_TAKEN" || code === "INVALID_USERNAME") {
        showFormError(form, message, "username");
      } else if (code === "WRONG_PASSWORD" || code === "WEAK_PASSWORD" || code === "LONG_PASSWORD") {
        showFormError(form, message, "password");
      } else {
        showFormError(form, message, null);
      }
    } finally {
      setFormBusy(form, false);
    }
  }

  function handleLogout() {
    const token = sessionToken;
    authEpoch += 1;
    accountUser = null;
    saveSession(null);
    authTab = "login";
    profileTab = "downloads";
    renderHeaderAccount();
    renderAccount('[data-auth-tab="login"]', true);
    showToast("Вы вышли из аккаунта.", "info");
    if (token) {
      apiRequest("POST", "/api/logout", {}, { token: token }).catch(function () {});
    }
  }

  async function handleChangePassword(form) {
    if (form.dataset.busy === "1") return;
    clearFormError(form);
    const user = currentUser();
    if (!user) return;

    const data = new FormData(form);
    const current = String(data.get("current") || "");
    const password = String(data.get("password") || "");
    const confirmValue = String(data.get("confirm") || "");

    if (!current) {
      showFormError(form, "Введите текущий пароль.", "current");
      return;
    }
    if (password.length < 6) {
      showFormError(form, "Новый пароль должен содержать минимум 6 символов.", "password");
      return;
    }
    if (password.length > 100) {
      showFormError(form, "Пароль слишком длинный (максимум 100 символов).", "password");
      return;
    }
    if (password !== confirmValue) {
      showFormError(form, "Новые пароли не совпадают.", "confirm");
      return;
    }

    setFormBusy(form, true);
    try {
      await apiRequest("POST", "/api/change-password", { currentPassword: current, newPassword: password }, { auth: true });
      form.reset();
      setFormBusy(form, false);
      showToast("Пароль изменён.", "success");
      const currentField = form.querySelector('[name="current"]');
      if (currentField) currentField.focus();
    } catch (err) {
      setFormBusy(form, false);
      if (err && err.code === "WRONG_PASSWORD") {
        showFormError(form, err.message, "current");
        return;
      }
      if (err && (err.code === "WEAK_PASSWORD" || err.code === "SAME_PASSWORD" || err.code === "LONG_PASSWORD")) {
        showFormError(form, err.message, "password");
        return;
      }
      if (err && err.code === "UNAUTHORIZED") {
        expireSession();
        return;
      }
      showFormError(form, err && err.message ? err.message : "Не удалось сменить пароль. Попробуйте ещё раз.", null);
    }
  }

  async function handleDeleteAccount(form) {
    if (form.dataset.busy === "1") return;
    clearFormError(form);
    const user = currentUser();
    if (!user) return;

    const password = String(new FormData(form).get("password") || "");
    if (!password) {
      showFormError(form, "Введите пароль для подтверждения удаления.", "password");
      return;
    }

    setFormBusy(form, true);
    try {
      await apiRequest("POST", "/api/delete-account", { password: password }, { auth: true });
      authEpoch += 1;
      accountUser = null;
      saveSession(null);
      authTab = "login";
      profileTab = "downloads";
      renderHeaderAccount();
      renderAccount('[data-auth-tab="login"]', true);
      showToast("Аккаунт удалён.", "info");
    } catch (err) {
      setFormBusy(form, false);
      if (err && err.code === "WRONG_PASSWORD") {
        showFormError(form, err.message, "password");
        return;
      }
      if (err && err.code === "UNAUTHORIZED") {
        expireSession();
        return;
      }
      showFormError(form, err && err.message ? err.message : "Не удалось удалить аккаунт. Попробуйте ещё раз.", null);
    }
  }

  /* ---------- История загрузок ---------- */
  function recordDownload(link) {
    const user = currentUser();
    if (!user) return;
    let name = link.getAttribute("data-download-name");
    if (!name) {
      const downloadAttr = (link.getAttribute("download") || "").trim();
      if (downloadAttr) {
        name = downloadAttr;
      } else {
        const href = link.getAttribute("href") || "";
        const last = href.split("/").pop() || "";
        try { name = decodeURIComponent(last) || "Файл"; } catch (err) { name = last || "Файл"; }
      }
    }
    user.downloads.unshift({ name: String(name).slice(0, 120), at: new Date().toISOString() });
    if (user.downloads.length > MAX_HISTORY) user.downloads.length = MAX_HISTORY;
    queueProfileWrite();
    const stat = accountContent.querySelector('[data-stat="downloads"]');
    if (stat) stat.textContent = String(user.downloads.length);
    const tabCount = accountContent.querySelector('[data-profile-tab="downloads"] .account-tab-count');
    if (tabCount) tabCount.textContent = String(user.downloads.length);
  }

  /* ---------- События ---------- */
  if (accountButton) {
    accountButton.addEventListener("click", function () {
      if (accountOpen) closeAccount();
      else openAccount();
    });
  }

  accountModal.addEventListener("click", function (event) {
    if (event.target.closest("[data-account-close]")) closeAccount();
  });

  document.addEventListener("sa:close-account", function () {
    closeAccount();
  });

  window.addEventListener("hashchange", syncHashRoute);

  accountContent.addEventListener("click", function (event) {
    const authTabBtn = event.target.closest("[data-auth-tab]");
    if (authTabBtn) {
      const next = authTabBtn.getAttribute("data-auth-tab");
      if (next && next !== authTab) {
        authTab = next;
        renderAccount('[data-auth-tab="' + authTab + '"]');
        accountDialog.scrollTop = 0;
      }
      return;
    }

    const profileTabBtn = event.target.closest("[data-profile-tab]");
    if (profileTabBtn) {
      const next = profileTabBtn.getAttribute("data-profile-tab");
      if (next) {
        profileTab = next;
        renderAccount('[data-profile-tab="' + profileTab + '"]', true);
      }
      return;
    }

    if (event.target.closest("[data-account-logout]")) {
      handleLogout();
      return;
    }

    if (event.target.closest("[data-clear-downloads]")) {
      const user = currentUser();
      if (!user || !user.downloads.length) return;
      user.downloads = [];
      queueProfileWrite();
      renderAccount('[data-profile-tab="downloads"]');
      showToast("История загрузок очищена.", "info");
    }
  });

  accountContent.addEventListener("submit", function (event) {
    const authForm = event.target.closest("form[data-auth-form]");
    if (authForm) {
      event.preventDefault();
      handleAuthSubmit(authForm, authForm.getAttribute("data-auth-form"));
      return;
    }
    const accountForm = event.target.closest("form[data-account-form]");
    if (accountForm) {
      event.preventDefault();
      const kind = accountForm.getAttribute("data-account-form");
      if (kind === "change-password") handleChangePassword(accountForm);
      else if (kind === "delete-account") handleDeleteAccount(accountForm);
    }
  });

  accountContent.addEventListener("keydown", function (event) {
    const tab = event.target.closest('[role="tab"]');
    if (!tab) return;
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft" && event.key !== "Home" && event.key !== "End") return;
    const tabs = Array.prototype.slice.call(accountContent.querySelectorAll('[role="tab"]'));
    let index = tabs.indexOf(tab);
    if (index === -1) return;
    if (event.key === "ArrowRight") index = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") index = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") index = 0;
    else index = tabs.length - 1;
    event.preventDefault();
    tabs[index].click();
  });

  document.addEventListener("click", function (event) {
    const registerLink = event.target.closest("[data-open-register], a[href='#register']");
    if (registerLink) {
      event.preventDefault();
      openRegister();
      return;
    }

    const downloadLink = event.target.closest("a[download]");
    if (downloadLink) recordDownload(downloadLink);
  });

  document.addEventListener("keydown", function (event) {
    if (!accountOpen || event.key !== "Tab") return;
    const focusables = Array.prototype.slice
      .call(accountDialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), [tabindex]:not([tabindex="-1"])'))
      .filter(function (el) { return !el.hidden && el.offsetParent !== null; });

    if (!focusables.length) {
      event.preventDefault();
      accountDialog.focus({ preventScroll: true });
      return;
    }

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;

    if (event.shiftKey) {
      if (active === first || active === accountDialog || !accountDialog.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || active === accountDialog || !accountDialog.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  });

  /* ---------- Публичный интерфейс ---------- */
  window.SA_ACCOUNT = {
    toast: showToast,
    isLoggedIn: function () { return !!currentUser(); },
    getUsername: function () { const u = currentUser(); return u ? u.username : null; }
  };

  /* ---------- Инициализация ---------- */
  function restoreSession() {
    if (!sessionToken) return;
    const epoch = authEpoch;
    apiRequest("GET", "/api/me", undefined, { auth: true }).then(function (data) {
      if (epoch !== authEpoch || !sessionToken) return;
      if (!data || !data.user) {
        expireSession();
        return;
      }
      accountUser = normalizeUser(data.user);
      renderHeaderAccount();
      if (accountOpen) renderAccount(null, false);
    }, function (err) {
      if (epoch !== authEpoch) return;
      if (err && err.status === 401) {
        expireSession();
      }
      /* При сетевой ошибке токен сохраняется: сессия восстановится при следующей загрузке. */
    });
  }

  function initAccount() {
    renderHeaderAccount();
    restoreSession();
    syncHashRoute();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAccount);
  } else {
    initAccount();
  }
})();
