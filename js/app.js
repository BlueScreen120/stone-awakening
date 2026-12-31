/* ============================================================
   Stone Awakening — интерактивность сайта
   ============================================================ */
(function () {
  "use strict";

  /* ---------- Данные: новости ---------- */
  const NEWS = [
    {
      id: "launcher-103",
      date: "30.12.2026",
      category: "Обновление лаунчера",
      title: "StoneAwakening Launcher 1.0.3: новый кремово-зелёный дизайн, RU/EN интерфейс и режим «Авто» для ОЗУ",
      excerpt: "Лаунчер получил обновлённый облик «Beach», выбор языка интерфейса (русский / English) и режим «Авто» для оперативной памяти. А в версии 1.0.2 появились поддержка системного прокси и резервные порты Cloudflare.",
      image: "assets/img/news_launcher_103.jpg",
      imageAlt: "Главный экран StoneAwakening Launcher 1.0.3: кремово-зелёный интерфейс, профиль NeoForge 1.21.1, кнопка «Играть» и пляжный пейзаж Minecraft",
      body: [
        "StoneAwakening Launcher 1.0.3 встречает обновлённым кремово-зелёным дизайном «Beach»: пляжный пейзаж Minecraft, аккуратный сайдбар с иконками, карточка профиля NeoForge 1.21.1 и крупная кнопка «Играть».",
        "В «Настройках» теперь можно выбрать язык интерфейса — русский или English. Выбор применяется сразу, без перезапуска, и сохраняется в launcher_config.json до следующего запуска.",
        "Ползунок оперативной памяти получил режим «Авто»: крайнее левое положение выделяет игре 50% общей ОЗУ с округлением до шага 512 МБ; ручные значения и старые конфиги продолжают работать.",
        "В версии 1.0.2 лаунчер также научился работать через системный прокси и автоматически пробовать резервные HTTPS-порты Cloudflare (2053, 2083, 2087, 2096), если основной адрес API недоступен. Профиль NeoForge 1.21.1, автоматическое обновление официальных модов и личные моды остались на месте — обновитесь кнопкой «Скачать установщик»!"
      ]
    },
    {
      id: "launcher-131",
      date: "26.12.2026",
      category: "Обновление лаунчера",
      title: "Новый облик Stone Awakening Launcher 1.3.1 уже здесь!",
      excerpt: "Переработали лаунчер: индустриальный дизайн в тёплых латунных тонах, новый фон и удобный интерфейс — настройки, новости и профиль всегда под рукой.",
      image: "assets/img/news_launcher_131.jpg",
      imageAlt: "Обновлённый интерфейс Stone Awakening Launcher 1.3.1: небесный дирижабль на фоне и кнопка «Играть»",
      body: [
        "Лаунчер Stone Awakening 1.3.1 получил новый облик: индустриальный дизайн в тёплых латунных тонах и новый фон с небесным дирижаблем. Интерфейс стал удобнее — быстрый доступ к настройкам, новостям и профилю.",
        "NeoForge 1.21.1 и запуск игры в один клик остались на месте: проверяйте обновления, открывайте новости и отправляйтесь в мир пара, латуни и небесных дирижаблей.",
        "Зацените обновлённый интерфейс на скриншоте и делитесь впечатлениями в комментариях!"
      ]
    },
    {
      id: "new-weapon",
      date: "26.12.2026",
      category: "Сборка",
      title: "Добавили новое оружие — самописный мод",
      excerpt: "В Stone Awakening появилось огнестрельное оружие из собственного мода: винтовка с барабанным магазином, модулями и честными характеристиками.",
      image: "assets/img/news_weapon.jpg",
      imageAlt: "Винтовка с барабанным магазином из самописного мода Stone Awakening и её характеристики",
      body: [
        "В сборке появилось новое оружие — самописный мод, который добавляет в Stone Awakening винтовку с барабанным магазином. У неё собственный внешний вид и модули, которые можно менять под свой стиль игры.",
        "Характеристики винтовки: урон до 19,2 (8×2,4), темп 109 выстр./мин, дальность 22 блока, отдача −27%, барабан 3/6 и перезарядка 1,7 секунды.",
        "Обновите игру через лаунчер, чтобы попробовать новинку, и делитесь впечатлениями в Discord или Telegram."
      ]
    },
    {
      id: "telegram",
      date: "26.12.2026",
      category: "Сообщество",
      title: "У нас появился Telegram-канал",
      excerpt: "Теперь новости Stone Awakening, анонсы обновлений и закулисье разработки можно читать в Telegram — подписывайтесь на @qpyrock.",
      image: "assets/img/news_telegram.svg",
      imageAlt: "Telegram-канал Stone Awakening — t.me/qpyrock",
      link: { href: "https://t.me/qpyrock", label: "Подписаться на Telegram-канал" },
      body: [
        "У нас появился Telegram-канал: https://t.me/qpyrock. Теперь анонсы обновлений, новости лаунчера и сборки, а также закулисье разработки можно читать в удобном мессенджере.",
        "Подписывайтесь на канал, чтобы не пропустить новые версии лаунчера, моды и события Stone Awakening. Кнопка Telegram также появилась рядом с Discord на сайте — присоединяйтесь к сообществу!"
      ]
    }
  ];

  /* ---------- Утилиты ---------- */
  function esc(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ---------- Новости: отрисовка и модальное окно ---------- */
  const newsFeatured = document.getElementById("newsFeatured");
  const newsSide = document.getElementById("newsSide");
  const newsModal = document.getElementById("newsModal");
  const modalDialog = newsModal ? newsModal.querySelector(".modal-dialog") : null;
  const modalImage = document.getElementById("modalImage");
  const modalDate = document.getElementById("modalDate");
  const modalCategory = document.getElementById("modalCategory");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  let lastFocused = null;

  function renderNews() {
    if (!newsFeatured || !newsSide || NEWS.length === 0) return;
    const featured = NEWS[0];
    const rest = NEWS.slice(1);

    newsFeatured.innerHTML =
      '<article class="news-featured">' +
        '<div class="news-featured-media">' +
          '<img src="' + esc(featured.image) + '" alt="' + esc(featured.imageAlt) + '" width="400" height="225">' +
        "</div>" +
        '<div class="news-featured-body">' +
          '<div class="news-meta">' +
            '<span class="news-date">' + esc(featured.date) + "</span>" +
            '<span class="news-sep" aria-hidden="true"></span>' +
            '<span class="news-cat">' + esc(featured.category) + "</span>" +
          "</div>" +
          '<h3 class="news-featured-title">' + esc(featured.title) + "</h3>" +
          '<p class="news-featured-excerpt">' + esc(featured.excerpt) + "</p>" +
          '<span class="news-read">Читать статью <svg class="icon" aria-hidden="true"><use href="#i-arrow-right"></use></svg></span>' +
        "</div>" +
        '<button class="news-hit" type="button" data-news-open="' + esc(featured.id) + '" aria-label="' + esc("Читать статью: " + featured.title) + '"></button>' +
      "</article>";

    newsSide.innerHTML = rest.map(function (item) {
      return (
        '<article class="news-item">' +
          '<div class="news-item-media">' +
            '<img src="' + esc(item.image) + '" alt="" loading="lazy">' +
          "</div>" +
          '<div class="news-item-body">' +
            '<div class="news-meta">' +
              '<span class="news-date">' + esc(item.date) + "</span>" +
              '<span class="news-sep" aria-hidden="true"></span>' +
              '<span class="news-cat">' + esc(item.category) + "</span>" +
            "</div>" +
            '<h3 class="news-item-title">' + esc(item.title) + "</h3>" +
          "</div>" +
          '<button class="news-hit" type="button" data-news-open="' + esc(item.id) + '" aria-label="' + esc("Читать статью: " + item.title) + '"></button>' +
        "</article>"
      );
    }).join("");
  }

  function openNews(id) {
    const item = NEWS.find(function (n) { return n.id === id; });
    if (!item || !newsModal) return;
    lastFocused = document.activeElement;

    modalImage.src = item.image;
    modalImage.alt = item.imageAlt || "";
    modalDate.textContent = item.date;
    modalCategory.textContent = item.category;
    modalTitle.textContent = item.title;
    modalBody.innerHTML = "";
    item.body.forEach(function (paragraph) {
      const p = document.createElement("p");
      p.textContent = paragraph;
      modalBody.appendChild(p);
    });
    if (item.link && item.link.href) {
      const p = document.createElement("p");
      p.className = "modal-link-row";
      const a = document.createElement("a");
      a.href = item.link.href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = item.link.label || item.link.href;
      p.appendChild(a);
      modalBody.appendChild(p);
    }

    newsModal.hidden = false;
    document.body.classList.add("modal-open");
    modalDialog.scrollTop = 0;
    window.requestAnimationFrame(function () {
      if (modalDialog) modalDialog.focus({ preventScroll: true });
    });
  }

  function closeNews() {
    if (!newsModal || newsModal.hidden) return;
    newsModal.hidden = true;
    document.body.classList.remove("modal-open");
    if (lastFocused && typeof lastFocused.focus === "function") {
      lastFocused.focus({ preventScroll: true });
    }
    lastFocused = null;
  }

  function initNews() {
    renderNews();
    if (!newsModal) return;

    document.addEventListener("click", function (event) {
      const opener = event.target.closest("[data-news-open]");
      if (opener) {
        openNews(opener.getAttribute("data-news-open"));
        return;
      }
      if (event.target.closest("[data-modal-close]")) {
        closeNews();
      }
    });

    newsModal.addEventListener("click", function (event) {
      if (event.target === newsModal) closeNews();
    });
  }

  /* ---------- Фоновый параллакс: только декоративные слои (шестерни, искры, пар) ---------- */
  function initParallax() {
    const scopes = Array.prototype.slice.call(document.querySelectorAll("[data-parallax-scope]"));
    if (!scopes.length) return;

    // Общая сила фонового параллакса: 0.45 — мягче и незаметнее для контента
    const PARALLAX_STRENGTH = 0.45;
    const reduceQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

    const items = scopes.map(function (scope) {
      const layers = Array.prototype.slice.call(scope.querySelectorAll(".parallax-layer[data-parallax]"))
        .map(function (el) {
          return {
            el: el,
            scroll: (parseFloat(el.getAttribute("data-parallax")) || 0) * PARALLAX_STRENGTH,
            mouse: (parseFloat(el.getAttribute("data-parallax-mouse")) || 0) * PARALLAX_STRENGTH,
            last: ""
          };
        });
      return {
        scope: scope,
        isHero: scope.id === "top",
        layers: layers,
        px: 0,
        py: 0,
        tpx: 0,
        tpy: 0
      };
    }).filter(function (item) { return item.layers.length; });

    if (!items.length) return;

    let reduced = !!(reduceQuery && reduceQuery.matches);
    let rafId = 0;

    function clamp(value, min, max) {
      return Math.max(min, Math.min(max, value));
    }

    function scrollOffset(item, rect) {
      if (item.isHero) {
        const y = window.scrollY || window.pageYOffset || 0;
        return clamp(y, 0, 1200);
      }
      const vh = window.innerHeight || document.documentElement.clientHeight || 0;
      const center = rect.top + rect.height / 2 - vh / 2;
      return clamp(center, -640, 640);
    }

    function applyItem(item) {
      const rect = item.scope.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight || 0;
      const visible = rect.bottom > -220 && rect.top < vh + 220;

      if (!visible) {
        item.tpx = 0;
        item.tpy = 0;
        item.px = 0;
        item.py = 0;
      }

      // Плавно догоняем курсор (сдвиг от прокрутки применяется сразу)
      let pointerMoving = false;
      if (!reduced) {
        item.px += (item.tpx - item.px) * 0.14;
        item.py += (item.tpy - item.py) * 0.14;
        if (Math.abs(item.tpx - item.px) < 0.002) item.px = item.tpx;
        else pointerMoving = true;
        if (Math.abs(item.tpy - item.py) < 0.002) item.py = item.tpy;
        else pointerMoving = true;
      } else {
        item.px = 0;
        item.py = 0;
      }

      const offset = visible ? scrollOffset(item, rect) : 0;

      item.layers.forEach(function (layer) {
        let transform = "";
        if (visible) {
          const x = -offset * layer.scroll + item.px * layer.mouse;
          const y = -offset * layer.scroll * 0.55 + item.py * layer.mouse * 0.55;
          if (Math.abs(x) > 0.01 || Math.abs(y) > 0.01) {
            transform = "translate3d(" + x.toFixed(2) + "px, " + y.toFixed(2) + "px, 0)";
          }
        }
        if (transform !== layer.last) {
          layer.el.style.transform = transform;
          layer.last = transform;
        }
      });

      return pointerMoving;
    }

    function step() {
      rafId = 0;
      if (reduced) return;
      let keepGoing = false;
      items.forEach(function (item) {
        if (applyItem(item)) keepGoing = true;
      });
      if (keepGoing) requestTick();
    }

    function requestTick() {
      if (reduced || rafId) return;
      rafId = window.requestAnimationFrame(step);
    }

    function resetAll() {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      items.forEach(function (item) {
        item.px = 0;
        item.py = 0;
        item.tpx = 0;
        item.tpy = 0;
        item.layers.forEach(function (layer) {
          if (layer.last !== "") {
            layer.el.style.transform = "";
            layer.last = "";
          }
        });
      });
    }

    if (reduced) resetAll();

    items.forEach(function (item) {
      item.scope.addEventListener("pointermove", function (event) {
        if (reduced) return;
        if (event.pointerType === "touch") return;
        const rect = item.scope.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
        item.tpx = clamp(nx, -1, 1);
        item.tpy = clamp(ny, -1, 1);
        requestTick();
      }, { passive: true });

      item.scope.addEventListener("pointerleave", function () {
        item.tpx = 0;
        item.tpy = 0;
        requestTick();
      });

      item.scope.addEventListener("pointercancel", function () {
        item.tpx = 0;
        item.tpy = 0;
        requestTick();
      });
    });

    window.addEventListener("scroll", requestTick, { passive: true });
    window.addEventListener("resize", function () {
      items.forEach(function (item) {
        item.tpx = 0;
        item.tpy = 0;
      });
      requestTick();
    });

    if (reduceQuery) {
      const onReduceChange = function () {
        reduced = reduceQuery.matches;
        if (reduced) resetAll();
        else requestTick();
      };
      if (typeof reduceQuery.addEventListener === "function") reduceQuery.addEventListener("change", onReduceChange);
      else if (typeof reduceQuery.addListener === "function") reduceQuery.addListener(onReduceChange);
    }

    requestTick();
  }

  /* ---------- Шапка: меню, прокрутка, активный раздел ---------- */
  const header = document.getElementById("siteHeader");
  const navToggle = document.getElementById("navToggle");
  const primaryNav = document.getElementById("primaryNav");
  const navLinks = Array.prototype.slice.call(document.querySelectorAll("[data-nav]"));
  const sections = ["launcher", "news", "howto"]
    .map(function (id) { return document.getElementById(id); })
    .filter(Boolean);

  function closeNav() {
    if (!header || !navToggle) return;
    header.classList.remove("nav-open");
    navToggle.setAttribute("aria-expanded", "false");
    navToggle.setAttribute("aria-label", "Открыть меню");
  }

  function initHeader() {
    if (!header) return;

    if (navToggle && primaryNav) {
      navToggle.addEventListener("click", function (event) {
        event.stopPropagation();
        const open = header.classList.toggle("nav-open");
        navToggle.setAttribute("aria-expanded", open ? "true" : "false");
        navToggle.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
      });

      primaryNav.querySelectorAll("a").forEach(function (link) {
        link.addEventListener("click", closeNav);
      });

      document.addEventListener("click", function (event) {
        if (header.classList.contains("nav-open") && !header.contains(event.target)) {
          closeNav();
        }
      });

      window.addEventListener("resize", function () {
        if (window.innerWidth > 900) closeNav();
      });
    }

    let ticking = false;
    function update() {
      ticking = false;
      header.classList.toggle("is-scrolled", window.scrollY > 10);

      const headerHeight = header.offsetHeight || 78;
      const probe = window.scrollY + headerHeight + Math.min(window.innerHeight * 0.28, 200);
      let current = null;
      sections.forEach(function (section) {
        const top = section.getBoundingClientRect().top + window.scrollY;
        if (probe >= top) current = section.id;
      });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4 && sections.length) {
        current = sections[sections.length - 1].id;
      }
      navLinks.forEach(function (link) {
        link.classList.toggle("is-active", link.getAttribute("data-nav") === current);
      });
    }

    function requestUpdate() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    update();
  }

  /* ---------- Клавиатура: Esc и фокус в модальном окне ---------- */
  function initKeyboard() {
    const accountModal = document.getElementById("accountModal");

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        if (accountModal && !accountModal.hidden) {
          document.dispatchEvent(new CustomEvent("sa:close-account"));
        } else if (newsModal && !newsModal.hidden) {
          closeNews();
        } else if (header && header.classList.contains("nav-open")) {
          closeNav();
          if (navToggle) navToggle.focus();
        }
        return;
      }

      if (event.key === "Tab" && accountModal && !accountModal.hidden) {
        return;
      }

      if (event.key === "Tab" && newsModal && !newsModal.hidden) {
        const focusable = newsModal.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || active === modalDialog || !newsModal.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
  }

  /* ---------- Публичный интерфейс для модуля аккаунтов ---------- */
  window.SA = {
    NEWS: NEWS,
    esc: esc,
    refreshNews: renderNews,
    openNews: openNews,
    closeNews: closeNews,
    isNewsModalOpen: function () { return !!(newsModal && !newsModal.hidden); }
  };

  /* ---------- Запуск ---------- */
  function init() {
    initNews();
    initHeader();
    initParallax();
    initKeyboard();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
