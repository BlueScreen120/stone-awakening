/* ============================================================
   Stone Awakening — загрузка актуальных модов с GitHub
   Сайт читает manifest.json репозитория stone-awakening-updates
   (папка server-files/mods), проверяет размер и SHA-256 каждого
   .jar и собирает ZIP прямо в браузере. При обновлении модов
   на GitHub сайт отдаёт новые версии без пересборки.
   ============================================================ */
(function () {
  "use strict";

  const MANIFEST_URL = "https://raw.githubusercontent.com/HonkyTonko/stone-awakening-updates/main/manifest.json";
  const ZIP_FILENAME = "stone-awakening-mods.zip";
  const ZIP_DOWNLOAD_NAME = "Архив официальных модов (ZIP)";
  const MAX_MANIFEST_BYTES = 1024 * 1024;
  const MAX_MODS = 500;
  const MAX_MOD_SIZE = 512 * 1024 * 1024;
  const MANIFEST_TIMEOUT = 15000;
  const MOD_TIMEOUT = 120000;
  const SHA256_HEX = /^[0-9a-fA-F]{64}$/;
  const MOD_PATH = /^mods\/([^/]+)$/;
  const SAFE_NAME = /^[^\\/:*?"<>|\x00-\x1F]+$/;

  const button = document.getElementById("downloadModsBtn");
  const statusEl = document.getElementById("modsDownloadStatus");
  let busy = false;
  let defaultButtonHtml = "";

  /* ---------- Сообщения ---------- */
  function errorText(err) {
    return err && err.message ? err.message : "неизвестная ошибка.";
  }

  function plural(n, one, few, many) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
  }

  function formatBytes(n) {
    if (n < 1024) return n + " Б";
    if (n < 1024 * 1024) return (n / 1024).toFixed(1).replace(".", ",") + " КБ";
    return (n / (1024 * 1024)).toFixed(1).replace(".", ",") + " МБ";
  }

  function setStatus(text, kind) {
    if (!statusEl) return;
    statusEl.classList.remove("is-success", "is-error");
    if (!text) {
      statusEl.hidden = true;
      statusEl.textContent = "";
      return;
    }
    statusEl.hidden = false;
    statusEl.textContent = text;
    if (kind === "success") statusEl.classList.add("is-success");
    else if (kind === "error") statusEl.classList.add("is-error");
  }

  function toast(message, kind) {
    if (window.SA_ACCOUNT && typeof window.SA_ACCOUNT.toast === "function") {
      window.SA_ACCOUNT.toast(message, kind || "info");
    }
  }

  /* ---------- Кнопка ---------- */
  function setButtonLoading(label, note) {
    if (!button) return;
    button.disabled = true;
    button.classList.add("is-loading");
    button.setAttribute("aria-busy", "true");
    button.innerHTML =
      '<span class="btn-spinner" aria-hidden="true"></span>' +
      '<span class="btn-label"></span>' +
      '<span class="btn-note"></span>';
    button.querySelector(".btn-label").textContent = label;
    button.querySelector(".btn-note").textContent = note;
  }

  function updateButtonProgress(label, note) {
    if (!button) return;
    const labelEl = button.querySelector(".btn-label");
    const noteEl = button.querySelector(".btn-note");
    if (labelEl) labelEl.textContent = label;
    if (noteEl) noteEl.textContent = note;
  }

  function resetButton() {
    if (!button) return;
    button.disabled = false;
    button.classList.remove("is-loading");
    button.removeAttribute("aria-busy");
    button.innerHTML = defaultButtonHtml;
  }

  function updateModsCount(count) {
    if (!count || count < 1) return;
    document.querySelectorAll("[data-mods-count]").forEach(function (el) {
      el.textContent = String(count);
    });
  }

  /* ---------- Сеть ---------- */
  function fetchWithTimeout(url, options, timeoutMs) {
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const opts = Object.assign({}, options);
    if (controller) opts.signal = controller.signal;
    let timer = 0;
    if (controller) {
      timer = window.setTimeout(function () { controller.abort(); }, timeoutMs);
    }
    return fetch(url, opts).catch(function (err) {
      if (err && err.name === "AbortError") {
        throw new Error("превышено время ожидания ответа GitHub.");
      }
      throw new Error("нет связи с GitHub. Проверьте подключение к интернету.");
    }).then(function (response) {
      if (timer) window.clearTimeout(timer);
      return response;
    }, function (err) {
      if (timer) window.clearTimeout(timer);
      throw err;
    });
  }

  async function readBytes(response, maxBytes) {
    function tooLarge() {
      const err = new Error("файл больше допустимого размера.");
      err.code = "TOO_LARGE";
      return err;
    }

    if (!response.body || typeof response.body.getReader !== "function") {
      const buffer = await response.arrayBuffer();
      if (buffer.byteLength > maxBytes) throw tooLarge();
      return new Uint8Array(buffer);
    }

    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    for (;;) {
      let step;
      try {
        step = await reader.read();
      } catch (err) {
        throw new Error("соединение прервалось во время загрузки.");
      }
      if (step.done) break;
      const chunk = step.value;
      total += chunk.byteLength;
      if (total > maxBytes) {
        try { await reader.cancel(); } catch (err) { /* поток уже закрыт */ }
        throw tooLarge();
      }
      chunks.push(chunk);
    }

    const bytes = new Uint8Array(total);
    let offset = 0;
    for (let i = 0; i < chunks.length; i++) {
      bytes.set(chunks[i], offset);
      offset += chunks[i].byteLength;
    }
    return bytes;
  }

  /* ---------- Список модов из manifest.json (server-files/mods) ---------- */
  function isSafeName(name) {
    if (!name || name.length <= 4 || name.length > 200) return false;
    if (!SAFE_NAME.test(name) || name.toLowerCase().slice(-4) !== ".jar") return false;
    return name.charAt(0) !== "." && name.slice(-1) !== " " && name.slice(-1) !== ".";
  }

  function parseManifest(text) {
    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      throw new Error("Список модов на GitHub повреждён. Попробуйте позже.");
    }
    const files = data && Array.isArray(data.files) ? data.files : null;
    if (!files) throw new Error("Список модов на GitHub повреждён. Попробуйте позже.");

    const entries = [];
    const seen = new Set();

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file || typeof file.path !== "string") {
        throw new Error("Список модов на GitHub содержит некорректную запись. Попробуйте позже.");
      }
      const pathMatch = MOD_PATH.exec(file.path);
      if (!pathMatch) continue; // не из папки mods/

      const name = pathMatch[1];
      if (name.toLowerCase().slice(-4) !== ".jar") continue; // в папке могут лежать не только моды

      const sha256 = typeof file.sha256 === "string" ? file.sha256.toLowerCase() : "";
      const size = Number(file.size);
      const url = typeof file.url === "string" ? file.url : "";
      if (!isSafeName(name) || !SHA256_HEX.test(sha256) || !Number.isFinite(size) || size < 0 || size > MAX_MOD_SIZE || !/^https:\/\//i.test(url)) {
        throw new Error("Список модов на GitHub содержит некорректную запись. Попробуйте позже.");
      }
      if (seen.has(name)) throw new Error("В списке модов на GitHub есть повторяющийся файл. Попробуйте позже.");
      seen.add(name);
      entries.push({ name: name, url: url, sha256: sha256, size: size });
      if (entries.length > MAX_MODS) {
        throw new Error("В списке модов на GitHub слишком много файлов. Попробуйте позже.");
      }
    }

    if (!entries.length) throw new Error("Список модов на GitHub пуст. Попробуйте позже.");
    return entries;
  }

  async function loadManifest() {
    const separator = MANIFEST_URL.indexOf("?") === -1 ? "?" : "&";
    const url = MANIFEST_URL + separator + "t=" + Date.now();
    let response;
    try {
      response = await fetchWithTimeout(url, {
        method: "GET",
        cache: "no-store",
        credentials: "omit"
      }, MANIFEST_TIMEOUT);
    } catch (err) {
      throw new Error("Не удалось получить список модов с GitHub: " + errorText(err));
    }
    if (!response.ok) {
      throw new Error("Не удалось получить список модов с GitHub: сервер ответил HTTP " + response.status + ".");
    }

    let bytes;
    try {
      bytes = await readBytes(response, MAX_MANIFEST_BYTES);
    } catch (err) {
      if (err && err.code === "TOO_LARGE") {
        throw new Error("Список модов на GitHub больше 1 МБ — похоже, файл повреждён.");
      }
      throw new Error("Не удалось прочитать список модов с GitHub: " + errorText(err));
    }
    if (!bytes.length) throw new Error("Список модов на GitHub пуст. Попробуйте позже.");

    let text;
    try {
      text = new TextDecoder("utf-8").decode(bytes);
    } catch (err) {
      throw new Error("Не удалось декодировать список модов с GitHub.");
    }
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    return parseManifest(text);
  }

  /* ---------- SHA-256 (crypto.subtle или запасной вариант на JS) ---------- */
  const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  function bytesToHex(bytes) {
    let hex = "";
    for (let i = 0; i < bytes.length; i++) {
      hex += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
    }
    return hex;
  }

  function sha256HexJs(bytes) {
    const len = bytes.length;
    const blockLen = Math.ceil((len + 9) / 64) * 64;
    const padded = new Uint8Array(blockLen);
    padded.set(bytes);
    padded[len] = 0x80;
    const view = new DataView(padded.buffer);
    view.setUint32(blockLen - 8, Math.floor(len / 0x20000000), false);
    view.setUint32(blockLen - 4, (len << 3) >>> 0, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);

    for (let offset = 0; offset < blockLen; offset += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const w15 = w[i - 15];
        const w2 = w[i - 2];
        const s0 = ((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3);
        const s1 = ((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }

      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }

      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    return [h0, h1, h2, h3, h4, h5, h6, h7].map(function (v) {
      return ("00000000" + v.toString(16)).slice(-8);
    }).join("");
  }

  async function sha256Hex(bytes) {
    const subtle = window.crypto && window.crypto.subtle;
    if (subtle && typeof subtle.digest === "function") {
      try {
        const digest = await subtle.digest("SHA-256", bytes);
        return bytesToHex(new Uint8Array(digest));
      } catch (err) {
        /* небезопасный контекст или ошибка Web Crypto — считаем на JS */
      }
    }
    return sha256HexJs(bytes);
  }

  /* ---------- Скачивание и проверка мода ---------- */
  async function downloadMod(entry) {
    const url = entry.url;
    let response;
    try {
      response = await fetchWithTimeout(url, {
        method: "GET",
        cache: "force-cache",
        credentials: "omit"
      }, MOD_TIMEOUT);
    } catch (err) {
      throw new Error("Не удалось скачать мод «" + entry.name + "»: " + errorText(err));
    }
    if (!response.ok) {
      throw new Error("Не удалось скачать мод «" + entry.name + "»: GitHub ответил HTTP " + response.status + ".");
    }

    let bytes;
    try {
      bytes = await readBytes(response, entry.size);
    } catch (err) {
      if (err && err.code === "TOO_LARGE") {
        throw new Error("Файл «" + entry.name + "» на GitHub больше, чем указано в списке (" + formatBytes(entry.size) + ").");
      }
      throw new Error("Не удалось скачать мод «" + entry.name + "»: " + errorText(err));
    }
    if (bytes.length !== entry.size) {
      throw new Error("Размер мода «" + entry.name + "» не совпадает со списком: ожидалось " + formatBytes(entry.size) + ", получено " + formatBytes(bytes.length) + ".");
    }

    const digest = await sha256Hex(bytes);
    if (digest !== entry.sha256) {
      throw new Error("Мод «" + entry.name + "» не прошёл проверку SHA-256. Файл на GitHub повреждён или изменился — попробуйте ещё раз позже.");
    }
    return bytes;
  }

  /* ---------- ZIP (метод store, файлы в корне архива) ---------- */
  const CRC32_TABLE = (function () {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function buildZip(files) {
    const encoder = new TextEncoder();
    const now = new Date();
    const dosTime = ((now.getHours() & 0x1F) << 11) | ((now.getMinutes() & 0x3F) << 5) | ((Math.floor(now.getSeconds() / 2)) & 0x1F);
    const dosDate = (((now.getFullYear() - 1980) & 0x7F) << 9) | (((now.getMonth() + 1) & 0x0F) << 5) | (now.getDate() & 0x1F);
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (let i = 0; i < files.length; i++) {
      const nameBytes = encoder.encode(files[i].name);
      const data = files[i].bytes;
      const crc = crc32(data);

      const local = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      local.set(nameBytes, 30);
      localParts.push(local, data);

      const central = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(central.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      central.set(nameBytes, 46);
      centralParts.push(central);

      offset += local.length + data.length;
    }

    let centralSize = 0;
    for (let i = 0; i < centralParts.length; i++) centralSize += centralParts[i].length;

    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob(localParts.concat(centralParts, [eocd]), { type: "application/zip" });
  }

  function triggerZipDownload(blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = ZIP_FILENAME;
    link.setAttribute("data-download-name", ZIP_DOWNLOAD_NAME);
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  /* ---------- Основной сценарий ---------- */
  async function handleDownload() {
    if (busy || !button) return;
    busy = true;
    setStatus("");

    try {
      setButtonLoading("Получение списка…", "GitHub");
      const entries = await loadManifest();
      updateModsCount(entries.length);

      const files = [];
      for (let i = 0; i < entries.length; i++) {
        updateButtonProgress("Загрузка модов…", (i + 1) + " / " + entries.length);
        const bytes = await downloadMod(entries[i]);
        files.push({ name: entries[i].name, bytes: bytes });
      }

      updateButtonProgress("Сборка архива…", "ZIP");
      // Даём браузеру перерисовать прогресс перед сборкой CRC32 и ZIP.
      await new Promise(function (resolve) { window.setTimeout(resolve, 30); });
      const blob = buildZip(files);
      triggerZipDownload(blob);

      setStatus(
        "Готово: архив с " + files.length + " " + plural(files.length, "модом", "модами", "модами") +
        " собран из репозитория stone-awakening-updates — загрузка началась.",
        "success"
      );
    } catch (err) {
      const message = errorText(err) || "Не удалось скачать моды. Попробуйте ещё раз.";
      setStatus(message, "error");
      toast(message, "error");
    } finally {
      busy = false;
      resetButton();
    }
  }

  function init() {
    if (!button) return;
    defaultButtonHtml = button.innerHTML;
    button.addEventListener("click", handleDownload);

    // Тихо обновляем счётчики модов в текстах страницы по живому manifest.json.
    loadManifest().then(function (entries) {
      updateModsCount(entries.length);
    }, function () {
      /* GitHub недоступен — остаются значения по умолчанию из разметки */
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
