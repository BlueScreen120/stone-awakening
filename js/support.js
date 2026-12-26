/* ============================================================
   Stone Awakening — поддержка: тикеты в Discord
   Форма собирает обращение в тикет с уникальным номером и
   отправляет его через вебхук Discord. В форум-канале создаётся
   ветка-тикет, в обычном канале — сообщение-тикет.
   ============================================================ */
(function () {
  "use strict";

  const DEFAULTS = {
    webhookUrl: "",
    webhookMode: "auto",
    forumTagIds: [],
    botName: "Stone Awakening · Поддержка",
    cooldownSeconds: 30,
    publicUrl: "",
    discordInvite: "https://discord.gg/3p5yQKhKe",
    supportChannelUrl: ""
  };
  const LAST_KEY = "sa_support_last_v1";
  const TICKET_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const FALLBACK_TOPICS = [
    "Лаунчер и запуск игры",
    "Сборка и моды",
    "Аккаунт на сайте",
    "Идея или другое"
  ];
  const MAX_MESSAGE = 1500;

  const form = document.getElementById("supportForm");
  if (!form) return;

  const els = {
    name: document.getElementById("supportName"),
    topic: document.getElementById("supportTopic"),
    contact: document.getElementById("supportContact"),
    message: document.getElementById("supportMessage"),
    website: document.getElementById("supportWebsite"),
    count: document.getElementById("supportCount"),
    error: document.getElementById("supportError"),
    notice: document.getElementById("supportNotice"),
    success: document.getElementById("supportSuccess"),
    submit: document.getElementById("supportSubmit"),
    submitLabel: document.getElementById("supportSubmitLabel"),
    fallback: document.getElementById("supportFallback"),
    copyTicket: document.getElementById("supportCopyTicket"),
    fallbackOpen: document.getElementById("supportFallbackOpen"),
    manualWrap: document.getElementById("supportManualWrap"),
    manualText: document.getElementById("supportManualText"),
    share: document.getElementById("supportShare")
  };

  const FIELD_INPUTS = { name: els.name, contact: els.contact, message: els.message };

  let pendingTicket = null;
  let sending = false;

  /* ---------- Настройки и ссылки ---------- */

  function getConfig() {
    const raw = window.SA_SUPPORT_CONFIG && typeof window.SA_SUPPORT_CONFIG === "object"
      ? window.SA_SUPPORT_CONFIG
      : {};
    return Object.assign({}, DEFAULTS, raw);
  }

  function validHttpsUrl(raw) {
    if (!raw) return "";
    try {
      const url = new URL(String(raw).trim());
      return url.protocol === "https:" ? url.href : "";
    } catch (err) {
      return "";
    }
  }

  function inviteLink(config) {
    return validHttpsUrl(config.discordInvite) || DEFAULTS.discordInvite;
  }

  function channelLink(config) {
    return validHttpsUrl(config.supportChannelUrl) || inviteLink(config);
  }

  function isDiscordWebhookUrl(url) {
    const hostOk = /^(?:(?:canary|ptb)\.)?discord(?:app)?\.com$/i.test(url.hostname);
    const pathOk = /^\/api\/(?:v\d+\/)?webhooks\/\d+\/[\w-]+\/?$/.test(url.pathname);
    return hostOk && pathOk;
  }

  function resolveWebhook(config) {
    const raw = String(config.webhookUrl || "").trim();
    if (!raw) return null;

    let url;
    try {
      url = new URL(raw);
    } catch (err) {
      return null;
    }

    if (url.protocol !== "https:" || !isDiscordWebhookUrl(url)) return null;

    url.search = "?wait=true";
    url.hash = "";

    const mode = ["auto", "forum", "channel"].indexOf(config.webhookMode) !== -1
      ? config.webhookMode
      : "auto";
    let tagIds = [];
    if (Array.isArray(config.forumTagIds)) {
      tagIds = config.forumTagIds
        .map(function (value) { return String(value == null ? "" : value).trim(); })
        .filter(function (value) { return /^\d{5,25}$/.test(value); });
    }

    return { url: url.href, mode: mode, tagIds: tagIds };
  }

  function avatarUrl(config) {
    const pub = validHttpsUrl(config.publicUrl);
    if (!pub) return "";
    try {
      const base = pub.endsWith("/") ? pub : pub + "/";
      return new URL("assets/img/avatar-96.png", base).href;
    } catch (err) {
      return "";
    }
  }

  /* ---------- Тикет: номер, текст, payload ---------- */

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function makeTicketId() {
    const d = new Date();
    const date = String(d.getFullYear()) + pad2(d.getMonth() + 1) + pad2(d.getDate());
    let suffix = "";
    const cryptoObj = window.crypto || window.msCrypto;
    if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
      const buf = new Uint8Array(4);
      cryptoObj.getRandomValues(buf);
      for (let i = 0; i < 4; i++) suffix += TICKET_ALPHABET.charAt(buf[i] % TICKET_ALPHABET.length);
    } else {
      for (let i = 0; i < 4; i++) suffix += TICKET_ALPHABET.charAt(Math.floor(Math.random() * TICKET_ALPHABET.length));
    }
    return "SA-" + date + "-" + suffix;
  }

  function cleanText(value) {
    return String(value == null ? "" : value)
      .replace(/\r\n?/g, "\n")
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function cleanLine(value) {
    return cleanText(value).replace(/\s+/g, " ");
  }

  function clip(value, max) {
    const chars = Array.from(String(value));
    if (chars.length <= max) return String(value);
    return chars.slice(0, Math.max(0, max - 1)).join("") + "…";
  }

  function allowedTopics() {
    if (!els.topic || !els.topic.options || !els.topic.options.length) return FALLBACK_TOPICS.slice();
    return Array.prototype.slice.call(els.topic.options).map(function (option) { return option.value; });
  }

  function readForm() {
    const topics = allowedTopics();
    const topicValue = els.topic ? els.topic.value : "";
    return {
      name: cleanLine(els.name ? els.name.value : ""),
      topic: topics.indexOf(topicValue) !== -1 ? topicValue : topics[0],
      contact: cleanLine(els.contact ? els.contact.value : ""),
      message: cleanText(els.message ? els.message.value : ""),
      website: els.website ? String(els.website.value || "") : ""
    };
  }

  function validate(data) {
    const errors = {};
    if (data.name.length < 2) errors.name = "Укажите имя или ник — хотя бы 2 символа.";
    else if (data.name.length > 40) errors.name = "Имя или ник не должен быть длиннее 40 символов.";
    if (data.contact.length > 80) errors.contact = "Контакт не должен быть длиннее 80 символов.";
    if (!data.message) errors.message = "Напишите сообщение — без него мы не сможем помочь.";
    else if (data.message.length < 10) errors.message = "Опишите вопрос подробнее — хотя бы 10 символов.";
    else if (data.message.length > MAX_MESSAGE) errors.message = "Сообщение длиннее " + MAX_MESSAGE + " символов.";
    return errors;
  }

  function buildTicketText(data, ticketId) {
    return [
      "🎫 Тикет " + ticketId,
      "Тема: " + data.topic,
      "От: " + data.name,
      "Контакт: " + (data.contact || "не указан"),
      "",
      data.message,
      "",
      "— Stone Awakening · Поддержка"
    ].join("\n");
  }

  function buildPayload(data, ticketId, config, webhook, kind, withTags) {
    const payload = {
      username: clip(cleanLine(config.botName) || DEFAULTS.botName, 80),
      allowed_mentions: { parse: [] },
      embeds: [{
        title: clip("🎫 Тикет " + ticketId + " · " + data.topic, 256),
        description: clip(data.message, 4096),
        color: 0xffc668,
        fields: [
          { name: "Автор", value: clip(data.name, 1024), inline: true },
          { name: "Контакт", value: clip(data.contact || "не указан", 1024), inline: true },
          { name: "Статус", value: "Открыт", inline: true }
        ],
        footer: { text: clip("Stone Awakening · Поддержка · " + ticketId, 2048) },
        timestamp: new Date().toISOString()
      }]
    };

    const avatar = avatarUrl(config);
    if (avatar) payload.avatar_url = avatar;

    if (kind === "ticket") {
      payload.thread_name = clip("🎫 " + ticketId + " · " + data.topic + " · " + data.name, 100);
      if (withTags && webhook.tagIds.length) payload.applied_tags = webhook.tagIds.slice(0, 5);
    }
    return payload;
  }

  function buildVariants(webhook) {
    if (webhook.mode === "channel") return [{ kind: "message", tags: false }];

    const variants = [{ kind: "ticket", tags: webhook.tagIds.length > 0 }];
    if (webhook.tagIds.length) variants.push({ kind: "ticket", tags: false });
    if (webhook.mode === "forum") return variants;

    // auto: если канал не форумный, Discord отклонит thread_name — отправляем сообщением в канал.
    variants.push({ kind: "message", tags: false });
    return variants;
  }

  /* ---------- Отправка в Discord ---------- */

  function sleep(ms) {
    return new Promise(function (resolve) { window.setTimeout(resolve, ms); });
  }

  async function postOnce(url, payload) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      credentials: "omit",
      cache: "no-store"
    });
    let body = null;
    const contentType = res.headers.get("content-type") || "";
    if (contentType.indexOf("json") !== -1) {
      try { body = await res.json(); } catch (err) { body = null; }
    }
    return { res: res, body: body };
  }

  function retryAfterMs(result) {
    const body = result.body || {};
    let seconds = Number(body.retry_after);
    if (!(seconds > 0)) seconds = Number(result.res.headers.get("retry-after"));
    if (!(seconds > 0)) seconds = Number(result.res.headers.get("x-ratelimit-reset-after"));
    return seconds > 0 ? Math.ceil(seconds * 1000) : 1000;
  }

  function errorInfo(result) {
    const body = (result && result.body) || {};
    return {
      status: result ? result.res.status : 0,
      code: body.code || null,
      message: body.message || ""
    };
  }

  async function sendTicket(data, ticketId, config, webhook) {
    const variants = buildVariants(webhook);
    let last = null;

    for (let i = 0; i < variants.length; i++) {
      const variant = variants[i];
      const payload = buildPayload(data, ticketId, config, webhook, variant.kind, variant.tags);
      let attempts = 0;

      while (attempts < 2) {
        attempts++;
        let result;
        try {
          result = await postOnce(webhook.url, payload);
        } catch (err) {
          return { ok: false, reason: "network", detail: err && err.message ? err.message : "network error" };
        }

        const status = result.res.status;
        if (status >= 200 && status < 300) {
          return { ok: true, status: status, body: result.body, variant: variant.kind };
        }
        last = result;

        if (status === 429) {
          const waitMs = retryAfterMs(result);
          if (waitMs <= 5000 && attempts < 2) {
            await sleep(waitMs);
            continue;
          }
          return Object.assign({ ok: false, reason: "rate", retryAfter: Math.ceil(waitMs / 1000) }, errorInfo(result));
        }

        if (status >= 500 && attempts < 2) {
          await sleep(900);
          continue;
        }
        break;
      }

      const status = last ? last.res.status : 0;
      // 400 — пробуем следующий вариант (канал не форумный, не подошли теги и т. п.).
      if (status === 400 && i < variants.length - 1) continue;

      let reason = "rejected";
      if (status === 401 || status === 403 || status === 404) reason = "config";
      else if (status === 429) reason = "rate";
      return Object.assign(
        { ok: false, reason: reason, retryAfter: status === 429 ? Math.ceil(retryAfterMs(last) / 1000) : 0 },
        errorInfo(last)
      );
    }

    return { ok: false, reason: "rejected", status: 0, code: null, message: "" };
  }

  /* ---------- Сообщения формы ---------- */

  function hideMessages() {
    [els.error, els.notice, els.success].forEach(function (el) {
      if (!el) return;
      el.hidden = true;
      el.textContent = "";
    });
    if (els.fallback) els.fallback.hidden = true;
    if (els.manualWrap) els.manualWrap.hidden = true;
    if (els.manualText) {
      els.manualText.hidden = true;
      els.manualText.value = "";
    }
    pendingTicket = null;
  }

  function showError(text) {
    hideMessages();
    if (!els.error) return;
    els.error.textContent = text;
    els.error.hidden = false;
  }

  function showNotice(text) {
    hideMessages();
    if (!els.notice) return;
    els.notice.textContent = text;
    els.notice.hidden = false;
  }

  function showSuccess(text) {
    hideMessages();
    if (!els.success) return;
    els.success.textContent = text;
    els.success.hidden = false;
  }

  function revealFallback(message, ticketId, text, config) {
    // Сначала показываем уведомление (оно сбрасывает прошлые сообщения),
    // затем сохраняем тикет для кнопки «Скопировать тикет».
    showNotice(message);
    pendingTicket = { id: ticketId, text: text };
    if (!els.fallback) return;
    if (els.fallbackOpen) els.fallbackOpen.href = channelLink(config);
    if (els.manualWrap) els.manualWrap.hidden = true;
    if (els.manualText) {
      els.manualText.value = text;
      els.manualText.hidden = true;
    }
    els.fallback.hidden = false;
  }

  function clearFieldErrors() {
    Object.keys(FIELD_INPUTS).forEach(function (key) {
      const input = FIELD_INPUTS[key];
      if (!input) return;
      input.removeAttribute("aria-invalid");
      const field = input.closest(".field");
      if (field) field.classList.remove("has-error");
    });
  }

  function showFieldErrors(errors) {
    let first = null;
    Object.keys(FIELD_INPUTS).forEach(function (key) {
      const input = FIELD_INPUTS[key];
      if (!input) return;
      const hasError = !!errors[key];
      const field = input.closest(".field");
      if (field) field.classList.toggle("has-error", hasError);
      if (hasError) {
        input.setAttribute("aria-invalid", "true");
        if (!first) first = input;
      } else {
        input.removeAttribute("aria-invalid");
      }
    });
    if (first && typeof first.focus === "function") first.focus();
    const keys = Object.keys(errors);
    if (keys.length) showError(errors[keys[0]]);
  }

  function updateCounter() {
    if (!els.count || !els.message) return;
    els.count.textContent = String(els.message.value.length);
  }

  function resetMessageField() {
    if (!els.message) return;
    els.message.value = "";
    updateCounter();
  }

  /* ---------- Кулдаун ---------- */

  function cooldownLeft(config) {
    const limit = Math.max(0, Number(config.cooldownSeconds) || 0);
    if (!limit) return 0;
    let last = 0;
    try { last = Number(window.localStorage.getItem(LAST_KEY)) || 0; } catch (err) { last = 0; }
    if (!last) return 0;
    const left = last + limit * 1000 - Date.now();
    return left > 0 ? Math.ceil(left / 1000) : 0;
  }

  function markSent() {
    try { window.localStorage.setItem(LAST_KEY, String(Date.now())); } catch (err) { /* ignore */ }
  }

  /* ---------- Копирование и тосты ---------- */

  function toast(message, type) {
    if (window.SA_ACCOUNT && typeof window.SA_ACCOUNT.toast === "function") {
      window.SA_ACCOUNT.toast(message, type);
      return;
    }
    const region = document.getElementById("toastRegion");
    if (!region) return;
    const el = document.createElement("div");
    el.className = "toast toast--" + (type || "success");
    el.textContent = message;
    region.appendChild(el);
    window.setTimeout(function () {
      if (el.parentNode === region) region.removeChild(el);
    }, 3600);
  }

  function legacyCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return legacyCopy(text); }
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  async function handleCopyTicket() {
    if (!pendingTicket) return;
    const ok = await copyToClipboard(pendingTicket.text);
    if (ok) {
      if (els.manualWrap) els.manualWrap.hidden = true;
      if (els.manualText) els.manualText.hidden = true;
      toast("Тикет " + pendingTicket.id + " скопирован — вставьте его в Discord.", "success");
      return;
    }
    if (els.manualWrap) els.manualWrap.hidden = false;
    if (els.manualText) {
      els.manualText.hidden = false;
      els.manualText.value = pendingTicket.text;
      els.manualText.focus();
      els.manualText.select();
    }
    toast("Не удалось скопировать автоматически — скопируйте текст из поля ниже.", "error");
  }

  async function handleShare() {
    if (!els.share) return;
    const url = els.share.getAttribute("data-share-url") || "";
    if (!url) return;
    const title = "Stone Awakening";
    const text = "Stone Awakening — стимпанк-лаунчер и сборка Minecraft на NeoForge 1.21.1";
    const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (coarse && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: title, text: text, url: url });
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    const ok = await copyToClipboard(url);
    if (ok) toast("Ссылка на сайт скопирована — поделитесь ею с друзьями!", "success");
    else toast("Не удалось скопировать ссылку. Скопируйте вручную: " + url, "error");
  }

  /* ---------- Отправка формы ---------- */

  function setSending(on) {
    sending = on;
    if (els.submit) {
      els.submit.disabled = on;
      els.submit.setAttribute("aria-busy", on ? "true" : "false");
    }
    if (els.submitLabel) els.submitLabel.textContent = on ? "Отправляем в Discord…" : "Отправить в Discord";
    form.classList.toggle("is-sending", on);
  }

  function onFormInput(event) {
    const target = event.target;
    if (target && target.closest) {
      const field = target.closest(".field");
      if (field) field.classList.remove("has-error");
      if (target.removeAttribute) target.removeAttribute("aria-invalid");
    }
    if (els.error) {
      els.error.hidden = true;
      els.error.textContent = "";
    }
    if (els.notice) {
      els.notice.hidden = true;
      els.notice.textContent = "";
    }
    if (els.success) {
      els.success.hidden = true;
      els.success.textContent = "";
    }
    if (els.fallback) els.fallback.hidden = true;
    if (els.manualWrap) els.manualWrap.hidden = true;
    if (els.manualText) els.manualText.hidden = true;
    pendingTicket = null;
    updateCounter();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (sending) return;

    hideMessages();
    clearFieldErrors();

    const data = readForm();
    const config = getConfig();

    // Скрытое поле-ловушка: боты его заполняют, людям оно не видно.
    if (data.website) {
      const fakeId = makeTicketId();
      showSuccess("Тикет " + fakeId + " отправлен в Discord. Спасибо за обращение!");
      resetMessageField();
      return;
    }

    const errors = validate(data);
    if (Object.keys(errors).length) {
      showFieldErrors(errors);
      return;
    }

    const wait = cooldownLeft(config);
    if (wait > 0) {
      showError("Слишком часто: следующее обращение можно отправить через " + wait + " с.");
      return;
    }

    const ticketId = makeTicketId();
    const ticketText = buildTicketText(data, ticketId);
    const webhook = resolveWebhook(config);

    if (!webhook) {
      revealFallback(
        "Отправка в Discord сейчас недоступна (вебхук не настроен или указан неверно). Тикет " + ticketId + " готов — скопируйте его и отправьте в канале поддержки.",
        ticketId,
        ticketText,
        config
      );
      return;
    }

    setSending(true);
    try {
      const result = await sendTicket(data, ticketId, config, webhook);
      if (result.ok) {
        markSent();
        const sentText = result.variant === "ticket"
          ? "Тикет " + ticketId + " создан в Discord."
          : "Тикет " + ticketId + " отправлен в Discord.";
        showSuccess(sentText + " Мы ответим в канале поддержки — если указали контакт, сможем связаться с вами лично.");
        resetMessageField();
        toast(sentText, "success");
        return;
      }

      if (window.console && typeof console.warn === "function") {
        console.warn("[support] Discord webhook error:", {
          reason: result.reason,
          status: result.status,
          code: result.code,
          message: result.message
        });
      }

      let reasonText = "Не удалось отправить тикет в Discord.";
      if (result.reason === "rate") {
        const sec = result.retryAfter > 0 ? result.retryAfter : 5;
        reasonText = "Discord временно ограничил отправку — попробуйте ещё раз через " + sec + " с или отправьте тикет вручную.";
      } else if (result.reason === "network") {
        reasonText = "Нет связи с Discord (проверьте интернет-соединение).";
      } else if (result.reason === "config") {
        reasonText = "Вебхук поддержки в Discord настроен неверно.";
      }

      revealFallback(
        reasonText + " Тикет " + ticketId + " готов — скопируйте его и отправьте в канале поддержки.",
        ticketId,
        ticketText,
        config
      );
    } finally {
      setSending(false);
    }
  }

  /* ---------- Запуск ---------- */

  function init() {
    const config = getConfig();
    const invite = inviteLink(config);

    document.querySelectorAll("[data-support-invite]").forEach(function (link) {
      link.href = invite;
    });
    if (els.fallbackOpen) els.fallbackOpen.href = channelLink(config);

    const shareUrl = validHttpsUrl(config.publicUrl)
      || (els.share && validHttpsUrl(els.share.getAttribute("data-share-url")))
      || (window.location.protocol === "https:" ? window.location.href : "");
    if (els.share && shareUrl) els.share.setAttribute("data-share-url", shareUrl);

    if (els.name && !els.name.value && window.SA_ACCOUNT && typeof window.SA_ACCOUNT.getUsername === "function") {
      const username = window.SA_ACCOUNT.getUsername();
      if (username) els.name.value = username;
    }

    updateCounter();
    form.addEventListener("submit", handleSubmit);
    form.addEventListener("input", onFormInput);
    form.addEventListener("change", onFormInput);
    if (els.message) els.message.addEventListener("input", updateCounter);
    if (els.copyTicket) els.copyTicket.addEventListener("click", handleCopyTicket);
    if (els.share) els.share.addEventListener("click", handleShare);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
