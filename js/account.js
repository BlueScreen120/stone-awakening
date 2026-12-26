/* ============================================================
   Stone Awakening — система аккаунтов
   Профиль хранится в клиентском хранилище и не требует сервера.
   Пароль не сохраняется в открытом виде: хранится соль и
   SHA-256-хеш (Web Crypto в защищённом контексте, иначе —
   встроенная реализация SHA-256).
   ============================================================ */
(function () {
  "use strict";

  const USERS_KEY = "sa_accounts_v1";
  const SESSION_KEY = "sa_session_v1";
  const MAX_HISTORY = 30;
  const USERNAME_RE = /^[A-Za-zА-Яа-яЁё0-9_-]{3,20}$/;

  const accountModal = document.getElementById("accountModal");
  const accountDialog = accountModal ? accountModal.querySelector(".account-dialog") : null;
  const accountContent = document.getElementById("accountContent");
  const accountButton = document.getElementById("accountButton");
  const accountButtonAvatar = document.getElementById("accountButtonAvatar");
  const accountButtonLabel = document.getElementById("accountButtonLabel");
  const toastRegion = document.getElementById("toastRegion");
  const newsSaveButton = document.getElementById("modalSaveNews");
  const newsSaveLabel = document.getElementById("modalSaveNewsLabel");

  if (!accountModal || !accountDialog || !accountContent) return;

  /* ---------- Утилиты ---------- */
  function esc(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function normalizeLogin(value) {
    return String(value).trim().toLowerCase().replace(/ё/g, "е");
  }

  function getInitial(username) {
    const chars = Array.from(String(username || "").trim());
    return (chars[0] || "?").toUpperCase();
  }

  function plural(n, one, few, many) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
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

  /* ---------- Хранилище ---------- */
  let storageOk = true;
  try {
    window.localStorage.setItem("__sa_probe", "1");
    window.localStorage.removeItem("__sa_probe");
  } catch (err) {
    storageOk = false;
  }

  function emptyStore() {
    return { version: 1, users: {} };
  }

  function loadStore() {
    if (!storageOk) return emptyStore();
    try {
      const raw = window.localStorage.getItem(USERS_KEY);
      if (!raw) return emptyStore();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || !parsed.users || typeof parsed.users !== "object") {
        return emptyStore();
      }
      const users = {};
      Object.keys(parsed.users).forEach(function (key) {
        const u = parsed.users[key];
        if (!u || typeof u.username !== "string" || typeof u.salt !== "string" || typeof u.hash !== "string") return;
        users[key] = {
          username: u.username,
          salt: u.salt,
          hash: u.hash,
          createdAt: typeof u.createdAt === "string" ? u.createdAt : new Date().toISOString(),
          favorites: Array.isArray(u.favorites) ? u.favorites.filter(function (x) { return typeof x === "string"; }) : [],
          savedNews: Array.isArray(u.savedNews) ? u.savedNews.filter(function (x) { return typeof x === "string"; }) : [],
          downloads: Array.isArray(u.downloads) ? u.downloads.filter(function (d) {
            return d && typeof d.name === "string" && typeof d.at === "string";
          }).slice(0, MAX_HISTORY) : []
        };
      });
      return { version: 1, users: users };
    } catch (err) {
      return emptyStore();
    }
  }

  function loadSession() {
    if (!storageOk) return null;
    try {
      return window.localStorage.getItem(SESSION_KEY);
    } catch (err) {
      return null;
    }
  }

  let store = loadStore();
  let sessionKey = loadSession();
  if (sessionKey && !store.users[sessionKey]) sessionKey = null;

  function persistStore(silent) {
    if (!storageOk) return false;
    try {
      window.localStorage.setItem(USERS_KEY, JSON.stringify(store));
      return true;
    } catch (err) {
      if (!silent) showToast("Не удалось сохранить изменения. Попробуйте ещё раз.", "error");
      return false;
    }
  }

  function saveSession(key) {
    sessionKey = key;
    if (!storageOk) return;
    try {
      if (key) window.localStorage.setItem(SESSION_KEY, key);
      else window.localStorage.removeItem(SESSION_KEY);
    } catch (err) {
      /* сессия останется только до перезагрузки страницы */
    }
  }

  function currentUser() {
    return sessionKey && store.users[sessionKey] ? store.users[sessionKey] : null;
  }

  /* ---------- SHA-256: Web Crypto + переносимый fallback ---------- */
  const encoder = new TextEncoder();
  const SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function rotr(x, n) {
    return (x >>> n) | (x << (32 - n));
  }

  function toHex(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, "0");
    return out;
  }

  function sha256Hex(bytes) {
    const len = bytes.length;
    const paddedLen = ((len + 9 + 63) >> 6) << 6;
    const data = new Uint8Array(paddedLen);
    data.set(bytes);
    data[len] = 0x80;
    const view = new DataView(data.buffer);
    view.setUint32(paddedLen - 8, Math.floor(len / 0x20000000), false);
    view.setUint32(paddedLen - 4, (len << 3) >>> 0, false);

    const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const w = new Uint32Array(64);

    for (let offset = 0; offset < paddedLen; offset += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    return H.map(function (x) { return x.toString(16).padStart(8, "0"); }).join("");
  }

  function hasWebCrypto() {
    return !!(window.crypto && window.crypto.subtle && typeof window.crypto.subtle.digest === "function");
  }

  function defaultHashMode() {
    return hasWebCrypto() ? "wc" : "js";
  }

  function hashModeOf(user) {
    return user && typeof user.hash === "string" && user.hash.indexOf("wc:") === 0 ? "wc" : "js";
  }

  async function hashPassword(password, salt, mode) {
    const data = encoder.encode(salt + ":" + password);
    if (mode === "wc") {
      if (!hasWebCrypto()) throw new Error("Web Crypto is unavailable");
      const digest = await window.crypto.subtle.digest("SHA-256", data);
      return "wc:" + toHex(new Uint8Array(digest));
    }
    return "js:" + sha256Hex(data);
  }

  function makeSalt() {
    const bytes = new Uint8Array(16);
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    return toHex(bytes);
  }

  function safeEqual(a, b) {
    if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  async function verifyPassword(user, password) {
    const digest = await hashPassword(password, user.salt, hashModeOf(user));
    return safeEqual(digest, user.hash);
  }

  /* ---------- Состояние интерфейса ---------- */
  let authTab = "login";
  let profileTab = "favorites";
  let activeNewsId = null;
  let pendingAction = null;
  let accountOpen = false;
  let lastFocused = null;

  function isFavorite(name) {
    const user = currentUser();
    return !!(user && user.favorites.indexOf(name) !== -1);
  }

  function isNewsSaved(id) {
    const user = currentUser();
    return !!(user && id && user.savedNews.indexOf(id) !== -1);
  }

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

  function syncFavButtons() {
    document.querySelectorAll("[data-fav-mod]").forEach(function (btn) {
      const name = btn.getAttribute("data-fav-mod") || "";
      const fav = isFavorite(name);
      btn.setAttribute("aria-pressed", fav ? "true" : "false");
      btn.title = fav ? "Убрать из избранного" : "В избранное";
      btn.setAttribute("aria-label", (fav ? "Убрать из избранного: " : "Добавить в избранное: ") + name);
    });
  }

  function syncNewsModal(id) {
    if (id) activeNewsId = id;
    if (!newsSaveButton) return;
    const saved = activeNewsId ? isNewsSaved(activeNewsId) : false;
    const logged = !!currentUser();
    newsSaveButton.setAttribute("aria-pressed", saved ? "true" : "false");
    if (newsSaveLabel) newsSaveLabel.textContent = saved ? "Сохранено" : "Сохранить";
    const title = saved
      ? "Убрать статью из сохранённых"
      : logged
        ? "Сохранить статью в аккаунте"
        : "Войдите, чтобы сохранить статью";
    newsSaveButton.title = title;
    newsSaveButton.setAttribute("aria-label", title);
  }

  function syncAll() {
    if (window.SA) {
      if (typeof window.SA.refreshMods === "function") window.SA.refreshMods();
      if (typeof window.SA.refreshNews === "function") window.SA.refreshNews();
    }
    syncFavButtons();
    syncNewsModal(activeNewsId);
  }

  /* ---------- Разметка: гостевой экран ---------- */
  function storageWarningHtml() {
    if (storageOk) return "";
    return (
      '<div class="account-context account-context--warn">' +
        '<svg class="icon" aria-hidden="true"><use href="#i-info"></use></svg>' +
        "<p>Не удалось получить доступ к хранилищу данных: аккаунт может не сохраниться после перезагрузки страницы.</p>" +
      "</div>"
    );
  }

  function storageNoteHtml() {
    return (
      '<div class="account-storage-note">' +
        '<svg class="icon" aria-hidden="true"><use href="#i-lock"></use></svg>' +
        "<p><strong>Аккаунт надёжно защищён.</strong> Пароль хранится только в виде криптографического хеша, а избранное, сохранённые статьи и история загрузок — в вашем профиле и не передаются третьим лицам.</p>" +
      "</div>"
    );
  }

  function pendingContextHtml() {
    if (!pendingAction) return "";
    if (pendingAction.type === "favorite") {
      const mod = window.SA ? window.SA.MODS.find(function (m) { return m.name === pendingAction.name; }) : null;
      if (!mod) return "";
      return (
        '<div class="account-context">' +
          '<svg class="icon" aria-hidden="true"><use href="#i-heart"></use></svg>' +
          "<p>Войдите или зарегистрируйтесь — мод «" + esc(mod.name) + "» сразу добавится в избранное.</p>" +
        "</div>"
      );
    }
    if (pendingAction.type === "news") {
      const item = window.SA ? window.SA.NEWS.find(function (n) { return n.id === pendingAction.id; }) : null;
      if (!item) return "";
      return (
        '<div class="account-context">' +
          '<svg class="icon" aria-hidden="true"><use href="#i-bookmark"></use></svg>' +
          "<p>Войдите или зарегистрируйтесь — статья «" + esc(item.title) + "» сразу сохранится в личном кабинете.</p>" +
        "</div>"
      );
    }
    return "";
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
          '<input type="text" name="username" autocomplete="username" maxlength="20" placeholder="Например, Steampunk_Engineer" autocapitalize="off" spellcheck="false" required>' +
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
          '<input type="text" name="username" autocomplete="username" maxlength="20" placeholder="3–20 символов: буквы, цифры, «_», «-»" autocapitalize="off" spellcheck="false" required>' +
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
            '<p class="account-sub">Войдите, чтобы собирать избранные моды, сохранять статьи и видеть историю загрузок.</p>' +
          "</div>" +
        "</div>" +
      "</div>" +
      storageWarningHtml() +
      pendingContextHtml() +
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

  function favItemHtml(mod) {
    const meta = window.SA.CATEGORY_META[mod.category] || { label: mod.category };
    return (
      '<div class="fav-item">' +
        '<div class="fav-item-main">' +
          "<h4>" + esc(mod.name) + "</h4>" +
          "<p>" + esc(meta.label) + " · " + esc(mod.version) + " · " + esc(mod.size) + "</p>" +
        "</div>" +
        '<div class="fav-item-actions">' +
          '<a class="icon-btn" href="' + esc(mod.file) + '" download data-download-name="' + esc("Мод " + mod.name) + '" title="' + esc("Скачать " + mod.name) + '" aria-label="' + esc("Скачать " + mod.name + " (.jar)") + '">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-download"></use></svg>' +
          "</a>" +
          '<button class="icon-btn icon-btn--danger" type="button" data-profile-unfav="' + esc(mod.name) + '" title="Убрать из избранного" aria-label="' + esc("Убрать из избранного: " + mod.name) + '">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-heart"></use></svg>' +
          "</button>" +
        "</div>" +
      "</div>"
    );
  }

  function savedItemHtml(item) {
    return (
      '<div class="saved-item">' +
        '<div class="saved-item-main">' +
          '<span class="saved-item-meta">' + esc(item.date) + " · " + esc(item.category) + "</span>" +
          "<h4>" + esc(item.title) + "</h4>" +
        "</div>" +
        '<div class="fav-item-actions">' +
          '<button class="icon-btn" type="button" data-profile-read-news="' + esc(item.id) + '" title="Читать статью" aria-label="' + esc("Читать: " + item.title) + '">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-arrow-right"></use></svg>' +
          "</button>" +
          '<button class="icon-btn icon-btn--danger" type="button" data-profile-unsave-news="' + esc(item.id) + '" title="Убрать из сохранённых" aria-label="' + esc("Убрать из сохранённых: " + item.title) + '">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-bookmark"></use></svg>' +
          "</button>" +
        "</div>" +
      "</div>"
    );
  }

  function favoritesPanelHtml(user) {
    const favMods = user.favorites
      .map(function (name) { return window.SA.MODS.find(function (m) { return m.name === name; }); })
      .filter(Boolean);
    const savedItems = user.savedNews
      .map(function (id) { return window.SA.NEWS.find(function (n) { return n.id === id; }); })
      .filter(Boolean);

    return (
      '<div class="profile-block">' +
        '<div class="profile-block-head"><h3><svg class="icon" aria-hidden="true"><use href="#i-heart"></use></svg>Любимые моды</h3><span>' + favMods.length + " из " + window.SA.MODS.length + "</span></div>" +
        (favMods.length
          ? '<div class="fav-grid">' + favMods.map(favItemHtml).join("") + "</div>"
          : profileEmptyHtml("i-heart", "Пока пусто", "Нажмите на сердечко на карточке мода — он появится здесь.")) +
      "</div>" +
      '<div class="profile-block">' +
        '<div class="profile-block-head"><h3><svg class="icon" aria-hidden="true"><use href="#i-bookmark"></use></svg>Сохранённые статьи</h3><span>' + savedItems.length + " из " + window.SA.NEWS.length + "</span></div>" +
        (savedItems.length
          ? '<div class="saved-list">' + savedItems.map(savedItemHtml).join("") + "</div>"
          : profileEmptyHtml("i-bookmark", "Нет сохранённых статей", "Откройте новость и нажмите «Сохранить» — статья появится здесь.")) +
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
          : profileEmptyHtml("i-download", "Загрузок пока нет", "Скачайте лаунчер, архив модов или отдельный мод — всё сохранится здесь.")) +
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
        '<p class="danger-text">Аккаунт, избранное, сохранённые статьи и история загрузок будут удалены без возможности восстановления.</p>' +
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
    const favCount = user.favorites.length;
    const savedCount = user.savedNews.length;
    const dlCount = user.downloads.length;
    const joined = formatJoinDate(user.createdAt);
    const panelId = "profileTab" + profileTab.charAt(0).toUpperCase() + profileTab.slice(1);
    let panel = "";
    if (profileTab === "downloads") panel = downloadsPanelHtml(user);
    else if (profileTab === "settings") panel = settingsPanelHtml(user);
    else panel = favoritesPanelHtml(user);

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
      '<div class="account-stats">' +
        '<div class="account-stat"><strong data-stat="favorites">' + favCount + "</strong><span>" + plural(favCount, "мод в избранном", "мода в избранном", "модов в избранном") + "</span></div>" +
        '<div class="account-stat"><strong data-stat="saved">' + savedCount + "</strong><span>" + plural(savedCount, "статья", "статьи", "статей") + "</span></div>" +
        '<div class="account-stat"><strong data-stat="downloads">' + dlCount + "</strong><span>" + plural(dlCount, "загрузка", "загрузки", "загрузок") + "</span></div>" +
      "</div>" +
      '<div class="account-tabs" role="tablist" aria-label="Разделы личного кабинета">' +
        profileTabButton("favorites", "Избранное", favCount, "i-heart") +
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
  function openAccount() {
    if (accountOpen) {
      renderAccount();
      return;
    }
    lastFocused = document.activeElement;
    accountOpen = true;
    renderAccount();
    accountModal.hidden = false;
    document.body.classList.add("modal-open");
    accountDialog.scrollTop = 0;
    window.requestAnimationFrame(function () {
      accountDialog.focus({ preventScroll: true });
    });
  }

  function closeAccount(options) {
    if (!accountOpen) return;
    accountOpen = false;
    accountModal.hidden = true;
    pendingAction = null;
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
  function finishAuth(user, mode, extraToast) {
    const userKey = normalizeLogin(user.username);
    saveSession(userKey);

    let pendingToast = extraToast || null;
    if (pendingAction) {
      const action = pendingAction;
      pendingAction = null;
      if (action.type === "favorite" && window.SA.MODS.some(function (m) { return m.name === action.name; })) {
        if (user.favorites.indexOf(action.name) === -1) user.favorites.unshift(action.name);
        pendingToast = "Мод «" + action.name + "» добавлен в избранное.";
      } else if (action.type === "news" && window.SA.NEWS.some(function (n) { return n.id === action.id; })) {
        if (user.savedNews.indexOf(action.id) === -1) user.savedNews.unshift(action.id);
        const item = window.SA.NEWS.find(function (n) { return n.id === action.id; });
        pendingToast = item ? "Статья «" + item.title + "» сохранена." : "Статья сохранена.";
      }
      persistStore(true);
    }

    authTab = "login";
    profileTab = "favorites";
    renderHeaderAccount();
    syncAll();
    renderAccount('[data-profile-tab="favorites"]', true);
    showToast(mode === "register" ? "Аккаунт создан. Добро пожаловать!" : "Вы вошли как " + user.username, "success");
    if (pendingToast) showToast(pendingToast, "success");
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
      showFormError(form, "Никнейм: от 3 до 20 символов — буквы, цифры, «_» или «-».", "username");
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

    const key = normalizeLogin(usernameRaw);
    setFormBusy(form, true);

    try {
      if (mode === "login") {
        const user = store.users[key];
        if (!user) {
          setFormBusy(form, false);
          showFormError(form, "Аккаунт с таким никнеймом не найден. Проверьте раскладку или зарегистрируйтесь.", "username");
          return;
        }
        const ok = await verifyPassword(user, password);
        if (!ok) {
          setFormBusy(form, false);
          showFormError(form, "Неверный пароль. Попробуйте ещё раз.", "password");
          return;
        }
        finishAuth(user, "login");
      } else {
        if (store.users[key]) {
          setFormBusy(form, false);
          showFormError(form, "Этот никнейм уже зарегистрирован. Войдите или выберите другой.", "username");
          return;
        }
        const salt = makeSalt();
        const hash = await hashPassword(password, salt, defaultHashMode());
        const newUser = {
          username: usernameRaw,
          salt: salt,
          hash: hash,
          createdAt: new Date().toISOString(),
          favorites: [],
          savedNews: [],
          downloads: []
        };
        store.users[key] = newUser;
        if (!persistStore(true)) {
          delete store.users[key];
          setFormBusy(form, false);
          showFormError(form, storageOk
            ? "Не удалось сохранить аккаунт: недостаточно свободного места для данных профиля."
            : "Не удалось сохранить аккаунт: доступ к хранилищу данных ограничен. Разрешите сохранение данных для сайта и попробуйте снова.", null);
          return;
        }
        finishAuth(newUser, "register");
      }
    } catch (err) {
      setFormBusy(form, false);
      showFormError(form, "Не удалось выполнить действие. Обновите страницу и попробуйте снова.", null);
    }
  }

  function handleLogout() {
    saveSession(null);
    pendingAction = null;
    authTab = "login";
    profileTab = "favorites";
    renderHeaderAccount();
    syncAll();
    renderAccount('[data-auth-tab="login"]', true);
    showToast("Вы вышли из аккаунта.", "info");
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
      const ok = await verifyPassword(user, current);
      if (!ok) {
        setFormBusy(form, false);
        showFormError(form, "Текущий пароль указан неверно.", "current");
        return;
      }
      if (password === current) {
        setFormBusy(form, false);
        showFormError(form, "Новый пароль должен отличаться от текущего.", "password");
        return;
      }
      const salt = makeSalt();
      const hash = await hashPassword(password, salt, hashModeOf(user));
      user.salt = salt;
      user.hash = hash;
      persistStore();
      form.reset();
      setFormBusy(form, false);
      showToast("Пароль изменён.", "success");
      const currentField = form.querySelector('[name="current"]');
      if (currentField) currentField.focus();
    } catch (err) {
      setFormBusy(form, false);
      showFormError(form, "Не удалось сменить пароль. Попробуйте ещё раз.", null);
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
      const ok = await verifyPassword(user, password);
      if (!ok) {
        setFormBusy(form, false);
        showFormError(form, "Неверный пароль. Аккаунт не удалён.", "password");
        return;
      }
      delete store.users[sessionKey];
      persistStore();
      saveSession(null);
      pendingAction = null;
      authTab = "login";
      profileTab = "favorites";
      renderHeaderAccount();
      syncAll();
      renderAccount('[data-auth-tab="login"]', true);
      showToast("Аккаунт удалён.", "info");
    } catch (err) {
      setFormBusy(form, false);
      showFormError(form, "Не удалось удалить аккаунт. Попробуйте ещё раз.", null);
    }
  }

  /* ---------- Избранное, статьи, загрузки ---------- */
  function toggleFavorite(name) {
    const user = currentUser();
    if (!user) {
      pendingAction = { type: "favorite", name: name };
      openAccount();
      return;
    }
    const index = user.favorites.indexOf(name);
    if (index === -1) {
      user.favorites.unshift(name);
      showToast("Мод «" + name + "» добавлен в избранное.", "success");
    } else {
      user.favorites.splice(index, 1);
      showToast("Мод «" + name + "» убран из избранного.", "info");
    }
    persistStore();
    syncFavButtons();
  }

  function removeFavoriteFromProfile(name) {
    const user = currentUser();
    if (!user) return;
    const index = user.favorites.indexOf(name);
    if (index === -1) return;
    user.favorites.splice(index, 1);
    persistStore();
    syncFavButtons();
    renderAccount('[data-profile-tab="favorites"]');
    showToast("Мод «" + name + "» убран из избранного.", "info");
  }

  function toggleNewsSaved(id) {
    const user = currentUser();
    if (!user) {
      pendingAction = { type: "news", id: id };
      openAccount();
      return;
    }
    const index = user.savedNews.indexOf(id);
    if (index === -1) {
      user.savedNews.unshift(id);
      showToast("Статья сохранена в личном кабинете.", "success");
    } else {
      user.savedNews.splice(index, 1);
      showToast("Статья убрана из сохранённых.", "info");
    }
    persistStore();
    if (window.SA && typeof window.SA.refreshNews === "function") window.SA.refreshNews();
    syncNewsModal(id);
  }

  function removeSavedNewsFromProfile(id) {
    const user = currentUser();
    if (!user) return;
    const index = user.savedNews.indexOf(id);
    if (index === -1) return;
    user.savedNews.splice(index, 1);
    persistStore();
    if (window.SA && typeof window.SA.refreshNews === "function") window.SA.refreshNews();
    syncNewsModal(activeNewsId);
    renderAccount('[data-profile-tab="favorites"]');
    showToast("Статья убрана из сохранённых.", "info");
  }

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
    persistStore();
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

    const unfavBtn = event.target.closest("[data-profile-unfav]");
    if (unfavBtn) {
      removeFavoriteFromProfile(unfavBtn.getAttribute("data-profile-unfav") || "");
      return;
    }

    const unsaveBtn = event.target.closest("[data-profile-unsave-news]");
    if (unsaveBtn) {
      removeSavedNewsFromProfile(unsaveBtn.getAttribute("data-profile-unsave-news") || "");
      return;
    }

    const readBtn = event.target.closest("[data-profile-read-news]");
    if (readBtn) {
      const id = readBtn.getAttribute("data-profile-read-news");
      closeAccount({ restoreFocus: false });
      if (accountButton) accountButton.focus({ preventScroll: true });
      if (window.SA && typeof window.SA.openNews === "function") window.SA.openNews(id);
      return;
    }

    if (event.target.closest("[data-clear-downloads]")) {
      const user = currentUser();
      if (!user || !user.downloads.length) return;
      user.downloads = [];
      persistStore();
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
    const favButton = event.target.closest("[data-fav-mod]");
    if (favButton) {
      toggleFavorite(favButton.getAttribute("data-fav-mod") || "");
      return;
    }

    if (event.target.closest("#modalSaveNews")) {
      if (activeNewsId) toggleNewsSaved(activeNewsId);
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
    isFavorite: isFavorite,
    isNewsSaved: isNewsSaved,
    syncNewsModal: syncNewsModal,
    isLoggedIn: function () { return !!currentUser(); },
    getUsername: function () { const u = currentUser(); return u ? u.username : null; }
  };

  /* ---------- Инициализация ---------- */
  function pruneUserData() {
    if (!window.SA) return;
    let changed = false;
    Object.keys(store.users).forEach(function (key) {
      const user = store.users[key];
      const validFavs = user.favorites.filter(function (name) {
        return window.SA.MODS.some(function (m) { return m.name === name; });
      });
      if (validFavs.length !== user.favorites.length) {
        user.favorites = validFavs;
        changed = true;
      }
      const validNews = user.savedNews.filter(function (id) {
        return window.SA.NEWS.some(function (n) { return n.id === id; });
      });
      if (validNews.length !== user.savedNews.length) {
        user.savedNews = validNews;
        changed = true;
      }
    });
    if (changed) persistStore(true);
  }

  function initAccount() {
    pruneUserData();
    renderHeaderAccount();
    syncNewsModal(activeNewsId);
    syncAll();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAccount);
  } else {
    initAccount();
  }
})();
