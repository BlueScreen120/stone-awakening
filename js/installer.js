/* ============================================================
   Stone Awakening — кнопки «Скачать установщик»
   Ссылки всегда ведут на последний релиз лаунчера:
   https://github.com/HonkyTonko/stone-awakening-launcher
   ============================================================ */
(function () {
  "use strict";

  const RELEASE_API = "https://api.github.com/repos/HonkyTonko/stone-awakening-launcher/releases/latest";
  const CACHE_KEY = "sa_launcher_release_v1";
  const CACHE_TTL_MS = 10 * 60 * 1000;

  function formatSize(bytes) {
    if (!bytes || bytes <= 0) return "";
    const mb = bytes / (1024 * 1024);
    const rounded = mb >= 100 ? Math.round(mb) : Math.round(mb * 10) / 10;
    return String(rounded).replace(".", ",") + " МБ";
  }

  function pickInstaller(assets) {
    const list = Array.isArray(assets) ? assets : [];
    let fallback = null;
    for (const asset of list) {
      const name = String((asset && asset.name) || "");
      if (/^StoneAwakening-Setup-.+\.exe$/i.test(name)) return asset;
      if (!fallback && /\.exe$/i.test(name)) fallback = asset;
    }
    return fallback;
  }

  function applyRelease(release) {
    if (!release || release.draft || release.prerelease) return;
    const installer = pickInstaller(release.assets);
    if (!installer || !/^https:\/\//i.test(String(installer.browser_download_url || ""))) return;

    const version = String(release.tag_name || "").replace(/^v/i, "");
    const size = formatSize(installer.size);

    document.querySelectorAll("[data-installer-link]").forEach(function (link) {
      link.href = installer.browser_download_url;
      if (version) {
        link.setAttribute("data-download-name", "Установщик лаунчера Stone Awakening " + version + " (EXE)");
      }
    });
    if (version) {
      document.querySelectorAll("[data-installer-version]").forEach(function (el) {
        el.textContent = version;
      });
    }
    if (size) {
      document.querySelectorAll("[data-installer-note]").forEach(function (el) {
        el.textContent = "EXE · " + size;
      });
    }
  }

  function readCache() {
    try {
      const raw = window.localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const cached = JSON.parse(raw);
      if (!cached || !cached.release || Date.now() - cached.time > CACHE_TTL_MS) return null;
      return cached.release;
    } catch (e) {
      return null;
    }
  }

  function writeCache(release) {
    try {
      window.localStorage.setItem(CACHE_KEY, JSON.stringify({
        time: Date.now(),
        release: {
          tag_name: release.tag_name,
          draft: release.draft,
          prerelease: release.prerelease,
          assets: (release.assets || []).map(function (asset) {
            return { name: asset.name, size: asset.size, browser_download_url: asset.browser_download_url };
          })
        }
      }));
    } catch (e) {
      /* localStorage может быть недоступен — не страшно */
    }
  }

  function init() {
    const cached = readCache();
    if (cached) {
      applyRelease(cached);
      return;
    }
    if (typeof window.fetch !== "function") return;
    window.fetch(RELEASE_API, {
      headers: { Accept: "application/vnd.github+json" },
      cache: "no-store"
    })
      .then(function (response) {
        if (!response.ok) throw new Error("GitHub API " + response.status);
        return response.json();
      })
      .then(function (release) {
        applyRelease(release);
        writeCache(release);
      })
      .catch(function () {
        /* Оставляем запасную ссылку на страницу последнего релиза */
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
