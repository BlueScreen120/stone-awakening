/* ============================================================
   Stone Awakening — интерактивность сайта
   ============================================================ */
(function () {
  "use strict";

  /* ---------- Данные: моды ---------- */
  const CATEGORY_META = {
    render: { label: "Рендер", icon: "i-sun" },
    logic: { label: "Логика", icon: "i-bolt" },
    memory: { label: "Память", icon: "i-cpu" },
    world: { label: "Мир", icon: "i-globe" },
    client: { label: "Клиент", icon: "i-monitor" }
  };

  const MODS = [
    {
      name: "Sodium",
      version: "0.8.15",
      fullVersion: "0.8.15+mc1.21.1",
      category: "render",
      desc: "Полностью переписывает рендер Minecraft: выше и стабильнее FPS, быстрее загрузка чанков и меньше микролагов.",
      file: "downloads/mods/sodium-neoforge-0.8.15+mc1.21.1.jar",
      size: "1,24 МБ"
    },
    {
      name: "Reese's Sodium Options",
      version: "2.2.9",
      fullVersion: "2.2.9+mc1.21.1",
      category: "render",
      desc: "Удобное меню настроек Sodium: все параметры графики собраны на одном экране и применяются на лету.",
      file: "downloads/mods/reeses-sodium-options-neoforge-2.2.9+mc1.21.1.jar",
      size: "0,25 МБ"
    },
    {
      name: "Sodium Extra",
      version: "0.9.7",
      fullVersion: "0.9.7+mc1.21.1",
      category: "render",
      desc: "Дополнительные опции графики поверх Sodium: частицы, анимации, туман, облака и другие тонкие настройки.",
      file: "downloads/mods/sodium-extra-neoforge-0.9.7+mc1.21.1.jar",
      size: "0,46 МБ"
    },
    {
      name: "Lithium",
      version: "0.15.4",
      fullVersion: "0.15.4+mc1.21.1",
      category: "logic",
      desc: "Оптимизирует тики мира, физику, ИИ мобов и другие вычисления, не меняя поведение игры.",
      file: "downloads/mods/lithium-neoforge-0.15.4+mc1.21.1.jar",
      size: "0,74 МБ"
    },
    {
      name: "FerriteCore",
      version: "7.0.3",
      fullVersion: "7.0.3-neoforge",
      category: "memory",
      desc: "Снижает потребление оперативной памяти за счёт более компактного хранения моделей и игровых данных.",
      file: "downloads/mods/ferritecore-7.0.3-neoforge.jar",
      size: "0,12 МБ"
    },
    {
      name: "ModernFix",
      version: "5.29.1",
      fullVersion: "5.29.1+mc1.21.1",
      category: "memory",
      desc: "Ускоряет запуск игры, уменьшает расход памяти и оптимизирует загрузку мира и датапаков.",
      file: "downloads/mods/modernfix-neoforge-5.29.1+mc1.21.1.jar",
      size: "0,60 МБ"
    },
    {
      name: "ImmediatelyFast",
      version: "1.6.15",
      fullVersion: "1.6.15+1.21.1",
      category: "render",
      desc: "Ускоряет отрисовку интерфейса, HUD, текста и предметов в руке, разгружая процессор и видеокарту.",
      file: "downloads/mods/ImmediatelyFast-NeoForge-1.6.15+1.21.1.jar",
      size: "0,35 МБ"
    },
    {
      name: "EntityCulling",
      version: "1.12.3",
      fullVersion: "1.12.3 (NeoForge 1.21.1)",
      category: "render",
      desc: "Не тратит ресурсы на сущности, которые не видны игроку: за стенами, под землёй или вне зоны обзора.",
      file: "downloads/mods/entityculling-neoforge-1.12.3-mc1.21.1.jar",
      size: "1,46 МБ"
    },
    {
      name: "Noisium",
      version: "2.3.0",
      fullVersion: "2.3.0+mc1.21-1.21.1",
      category: "world",
      desc: "Ускоряет генерацию рельефа и биомов: новые чанки создаются быстрее, а исследование мира — плавнее.",
      file: "downloads/mods/noisium-neoforge-2.3.0+mc1.21-1.21.1.jar",
      size: "0,06 МБ"
    },
    {
      name: "Dynamic FPS",
      version: "3.11.4",
      fullVersion: "3.11.4 (NeoForge 1.21.x)",
      category: "client",
      desc: "Автоматически снижает FPS, когда окно Minecraft свёрнуто или не в фокусе, экономя ресурсы компьютера.",
      file: "downloads/mods/dynamic-fps-3.11.4+minecraft-1.21.0-neoforge.jar",
      size: "0,21 МБ"
    }
  ];

  /* ---------- Данные: новости ---------- */
  const NEWS = [
    {
      id: "launcher-site-131",
      date: "25.12.2026",
      category: "Обновление лаунчера",
      title: "Лаунчер 1.3.1: кнопка сайта и надёжная установка",
      excerpt: "Рядом с Discord в лаунчере появилась кнопка сайта, ссылка «Зарегистрироваться» ведёт на Stone Awakening, а установщик ставит лаунчер в постоянную папку.",
      image: "assets/img/news_hero1.jpg",
      imageAlt: "Небесный дирижабль над городом — обновление лаунчера Stone Awakening 1.3.1",
      body: [
        "В версии 1.3.1 в лаунчере рядом с кнопкой Discord появилась кнопка сайта: она открывает официальный сайт Stone Awakening с новостями и загрузками. Ссылка «Зарегистрироваться на сайте» на экране входа теперь тоже ведёт на наш сайт.",
        "Установщик обновлён: лаунчер ставится в постоянную папку пользователя, а ярлыки на рабочем столе и в меню «Пуск» всегда запускают именно её. Если у вас установлена 1.3.0, просто установите 1.3.1 поверх — лаунчер обновится на месте."
      ]
    },
    {
      id: "launcher-site-auth",
      date: "25.12.2026",
      category: "Обновление лаунчера",
      title: "Лаунчер 1.3.0: вход по аккаунту сайта",
      excerpt: "Теперь для запуска игры используется тот же аккаунт, что и на сайте: зарегистрируйтесь, войдите в лаунчер — и в путь.",
      image: "assets/img/news_hero1.jpg",
      imageAlt: "Небесный дирижабль над городом — обновление лаунчера Stone Awakening 1.3.0",
      body: [
        "В версии 1.3.0 лаунчер Stone Awakening научился входить по аккаунту сайта. Отдельная регистрация в лаунчере больше не нужна: никнейм и пароль проверяются на сервере аккаунтов Stone Awakening, а сам пароль не сохраняется на компьютере.",
        "Новичкам достаточно нажать «Создать аккаунт» на экране входа — откроется сайт, где можно зарегистрироваться и сразу вернуться в лаунчер. Подробная инструкция появилась в разделе «Как играть».",
        "Также в обновлении переработан экран входа, а установщик по-прежнему ставит лаунчер, встроенный сервер обновлений и Java 21 в один клик."
      ]
    },
    {
      id: "optimization",
      date: "25.12.2026",
      category: "Сборка",
      title: "Сборка стала быстрее: 10 модов на оптимизацию",
      excerpt: "Sodium, Lithium, FerriteCore, ModernFix, ImmediatelyFast и ещё пять модов уже добавлены в сборку и скачиваются автоматически.",
      image: "assets/img/news_optimization.svg",
      imageAlt: "График роста FPS и латунные шестерни — оптимизация сборки Stone Awakening",
      body: [
        "Мы добавили в Stone Awakening десять базовых модов на оптимизацию для NeoForge 1.21.1. Они подобраны так, чтобы ускорить игру и снизить нагрузку на компьютер, не меняя привычный геймплей.",
        "Sodium, Sodium Extra и Reese's Sodium Options отвечают за рендер и удобные настройки графики, ImmediatelyFast и EntityCulling разгружают отрисовку, Lithium оптимизирует логику мира, FerriteCore и ModernFix снижают расход памяти и ускоряют загрузку, Noisium ускоряет генерацию мира, а Dynamic FPS экономит ресурсы, когда окно игры свёрнуто.",
        "Устанавливать моды вручную не нужно: лаунчер сам скачает и подключит их при запуске. Полный список с версиями и описаниями — в разделе «Моды» на этой странице."
      ]
    },
    {
      id: "welcome",
      date: "24.04.2025",
      category: "Обновление лаунчера",
      title: "Stone Awakening — добро пожаловать на борт!",
      excerpt: "Мир пара, латуни и небесных дирижаблей открывает двери. Запустите NeoForge 1.21.1 и начните своё приключение в новом мире уже сегодня.",
      image: "assets/img/news_hero1.jpg",
      imageAlt: "Небесный дирижабль над городом в лучах заката",
      body: [
        "Мы открываем двери в мир пара, латуни и небесных дирижаблей. Stone Awakening — это лаунчер и игровой мир, где вас ждут летающие корабли, заводы с высокими трубами, шестерни и бескрайние облака.",
        "Всё готово к запуску: нажмите «Играть» на главной странице лаунчера, и NeoForge 1.21.1 откроется перед вами. Приятной игры в Stone Awakening!"
      ]
    },
    {
      id: "world",
      date: "18.04.2025",
      category: "Мир игры",
      title: "Эпоха пара: что вас ждёт в новом мире",
      excerpt: "Городские кварталы в золотистом свете заката, дирижабли над крышами и мастерские, полные механизмов.",
      image: "assets/img/news_hero2.jpg",
      imageAlt: "Заводские трубы и шестерни в свете заката",
      body: [
        "Городские кварталы утопают в золотистом свете заката, а над крышами проплывают дирижабли. Исследуйте улицы, поднимайтесь на смотровые площадки и любуйтесь механизмами, которые приводят этот мир в движение.",
        "Впереди — новые горизонты, уютные мастерские и большие приключения вместе с друзьями. Добро пожаловать в эпоху пара!"
      ]
    },
    {
      id: "tips",
      date: "10.04.2025",
      category: "Советы",
      title: "Советы инженера: первые шаги в Stone Awakening",
      excerpt: "Как выделить память, проверить Java и настроить игру под свой компьютер.",
      image: "assets/img/news_hero3.jpg",
      imageAlt: "Дирижабли и парящие платформы над городом",
      body: [
        "Для комфортной игры проверьте настройки: во вкладке «Настройки» можно выбрать версию Java и выделить оперативную память. Если игра тормозит, увеличьте объём памяти или включите дополнительные параметры запуска.",
        "А чтобы всегда быть в курсе событий, заглядывайте во вкладку «Новости» — здесь мы публикуем свежие объявления и полезные советы."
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

  function normalize(value) {
    return String(value).toLowerCase().replace(/ё/g, "е");
  }

  function isFavMod(name) {
    return !!(window.SA_ACCOUNT && window.SA_ACCOUNT.isFavorite && window.SA_ACCOUNT.isFavorite(name));
  }

  function isSavedNews(id) {
    return !!(window.SA_ACCOUNT && window.SA_ACCOUNT.isNewsSaved && window.SA_ACCOUNT.isNewsSaved(id));
  }

  /* ---------- Моды: отрисовка и фильтры ---------- */
  const modsGrid = document.getElementById("modsGrid");
  const modsEmpty = document.getElementById("modsEmpty");
  const modsShown = document.getElementById("modsShown");
  const modSearch = document.getElementById("modSearch");
  const modFilters = document.getElementById("modFilters");
  const modsEmptyReset = document.getElementById("modsEmptyReset");

  const modState = { category: "all", query: "" };

  function modCard(mod) {
    const meta = CATEGORY_META[mod.category];
    const fav = isFavMod(mod.name);
    const favLabel = fav ? "Убрать из избранного: " : "Добавить в избранное: ";
    return (
      '<article class="mod-card" data-category="' + esc(mod.category) + '">' +
        '<div class="mod-top">' +
          '<div class="mod-icon" aria-hidden="true"><svg><use href="#' + meta.icon + '"></use></svg></div>' +
          '<span class="mod-category">' + esc(meta.label) + "</span>" +
          '<span class="mod-version" title="' + esc("NeoForge 1.21.1 · " + mod.fullVersion) + '">' + esc(mod.version) + "</span>" +
          '<button class="mod-fav" type="button" data-fav-mod="' + esc(mod.name) + '" aria-pressed="' + (fav ? "true" : "false") + '" title="' + (fav ? "Убрать из избранного" : "В избранное") + '" aria-label="' + esc(favLabel + mod.name) + '">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-heart"></use></svg>' +
          "</button>" +
        "</div>" +
        '<h3 class="mod-name">' + esc(mod.name) + "</h3>" +
        '<p class="mod-desc">' + esc(mod.desc) + "</p>" +
        '<div class="mod-foot">' +
          '<span class="mod-size">' + esc(mod.size) + "</span>" +
          '<a class="mod-download" href="' + esc(mod.file) + '" download data-download-name="' + esc("Мод " + mod.name) + '" aria-label="' + esc("Скачать " + mod.name + " (.jar)") + '">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-download"></use></svg>Скачать .jar' +
          "</a>" +
        "</div>" +
      "</article>"
    );
  }

  function applyModFilters() {
    const query = normalize(modState.query.trim());
    const filtered = MODS.filter(function (mod) {
      const inCategory = modState.category === "all" || mod.category === modState.category;
      if (!inCategory) return false;
      if (!query) return true;
      const haystack = normalize(
        [mod.name, mod.desc, mod.version, mod.fullVersion, CATEGORY_META[mod.category].label].join(" ")
      );
      return haystack.indexOf(query) !== -1;
    });

    modsGrid.innerHTML = filtered.map(modCard).join("");
    modsGrid.hidden = filtered.length === 0;
    modsEmpty.hidden = filtered.length !== 0;
    modsShown.textContent = "Модов: " + filtered.length + " из " + MODS.length;

    if (modFilters) {
      modFilters.querySelectorAll(".chip").forEach(function (chip) {
        const active = chip.getAttribute("data-filter") === modState.category;
        chip.classList.toggle("is-active", active);
        chip.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }
  }

  function resetModFilters() {
    modState.category = "all";
    modState.query = "";
    if (modSearch) modSearch.value = "";
    applyModFilters();
  }

  function initMods() {
    if (!modsGrid) return;

    // Актуальные счётчики категорий
    document.querySelectorAll("[data-count]").forEach(function (el) {
      const key = el.getAttribute("data-count");
      if (key === "all") {
        el.textContent = String(MODS.length);
      } else {
        el.textContent = String(MODS.filter(function (m) { return m.category === key; }).length);
      }
    });

    if (modFilters) {
      modFilters.addEventListener("click", function (event) {
        const chip = event.target.closest(".chip");
        if (!chip) return;
        modState.category = chip.getAttribute("data-filter") || "all";
        applyModFilters();
      });
    }

    if (modSearch) {
      modSearch.addEventListener("input", function () {
        modState.query = modSearch.value;
        applyModFilters();
      });
      modSearch.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && modSearch.value) {
          modSearch.value = "";
          modState.query = "";
          applyModFilters();
        }
      });
    }

    if (modsEmptyReset) {
      modsEmptyReset.addEventListener("click", resetModFilters);
    }

    applyModFilters();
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
    const savedMark = function (item) {
      return isSavedNews(item.id)
        ? '<span class="news-saved-inline"><svg class="icon" aria-hidden="true"><use href="#i-bookmark"></use></svg>Сохранено</span>'
        : "";
    };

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
            savedMark(featured) +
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
              savedMark(item) +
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

    if (window.SA_ACCOUNT && window.SA_ACCOUNT.syncNewsModal) {
      window.SA_ACCOUNT.syncNewsModal(item.id);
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
  const sections = ["mods", "launcher", "news", "howto"]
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
    MODS: MODS,
    NEWS: NEWS,
    CATEGORY_META: CATEGORY_META,
    esc: esc,
    refreshMods: applyModFilters,
    refreshNews: renderNews,
    openNews: openNews,
    closeNews: closeNews,
    isNewsModalOpen: function () { return !!(newsModal && !newsModal.hidden); }
  };

  /* ---------- Запуск ---------- */
  function init() {
    initMods();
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
