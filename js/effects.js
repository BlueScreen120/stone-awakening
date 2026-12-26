/* ============================================================
   Stone Awakening — интерактивные эффекты
   • кнопки и карточки реагируют на положение курсора (наклон,
     магнит, блик под курсором, рябь по клику);
   • курсор-компаньон: тёплое свечение и латунное кольцо;
   • параллакс-слои в секциях (координаты курсора отдаёт app.js);
   • плавное появление блоков при прокрутке;
   • полоса прогресса чтения в шапке и кнопка «наверх».
   ============================================================ */
(function () {
  "use strict";

  const reduceQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  const coarseQuery = window.matchMedia ? window.matchMedia("(hover: none), (pointer: coarse)") : null;
  const reduced = !!(reduceQuery && reduceQuery.matches);
  const coarse = !!(coarseQuery && coarseQuery.matches);

  /* Элементы, для которых считаем позицию курсора внутри элемента */
  const TARGET_SEL = [
    ".btn",
    ".chip",
    ".account-btn",
    ".account-tab",
    ".news-save",
    ".mod-fav",
    ".icon-btn",
    ".nav-toggle",
    ".footer-discord",
    ".mod-download",
    ".primary-nav a",
    ".footer-nav a",
    ".link-btn",
    ".mod-card",
    ".news-featured",
    ".news-item",
    ".feature",
    ".howto-step",
    ".howto-cta",
    ".meta-pill",
    ".mods-cta",
    ".showcase-frame",
    ".float-badge",
    ".faq-item"
  ].join(",");

  const RIPPLE_SEL = [
    ".btn",
    ".chip",
    ".account-btn",
    ".account-tab",
    ".news-save",
    ".mod-fav",
    ".icon-btn",
    ".nav-toggle",
    ".footer-discord",
    ".mod-download"
  ].join(",");

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function isElement(node) {
    return !!(node && node.nodeType === 1);
  }

  /* ============================================================
     1. Курсор, наклон, магнит и блик под курсором
     ============================================================ */
  function initPointerFx() {
    if (reduced || coarse) return;

    let active = [];
    let lastEvent = null;
    let rafId = 0;

    /* ---------- курсор-компаньон ---------- */
    const cursorWrap = document.createElement("div");
    cursorWrap.className = "fx-cursor";
    cursorWrap.setAttribute("aria-hidden", "true");
    const cursorGlow = document.createElement("span");
    cursorGlow.className = "fx-cursor-glow";
    const cursorRing = document.createElement("span");
    cursorRing.className = "fx-cursor-ring";
    cursorWrap.appendChild(cursorGlow);
    cursorWrap.appendChild(cursorRing);
    document.body.appendChild(cursorWrap);

    const cur = { tx: -999, ty: -999, gx: -999, gy: -999, rx: -999, ry: -999, raf: 0, shown: false };

    function cursorTick() {
      cur.gx += (cur.tx - cur.gx) * 0.16;
      cur.gy += (cur.ty - cur.gy) * 0.16;
      cur.rx += (cur.tx - cur.rx) * 0.38;
      cur.ry += (cur.ty - cur.ry) * 0.38;
      cursorGlow.style.transform = "translate3d(" + cur.gx.toFixed(1) + "px," + cur.gy.toFixed(1) + "px,0)";
      cursorRing.style.transform = "translate3d(" + cur.rx.toFixed(1) + "px," + cur.ry.toFixed(1) + "px,0)";
      if (Math.abs(cur.tx - cur.gx) + Math.abs(cur.ty - cur.gy) + Math.abs(cur.tx - cur.rx) + Math.abs(cur.ty - cur.ry) > 0.35) {
        cur.raf = window.requestAnimationFrame(cursorTick);
      } else {
        cur.raf = 0;
      }
    }

    function moveCursor(x, y, hover) {
      cur.tx = x;
      cur.ty = y;
      if (!cur.shown) {
        cur.shown = true;
        cur.gx = x;
        cur.gy = y;
        cur.rx = x;
        cur.ry = y;
        cursorWrap.classList.add("is-on");
      }
      cursorWrap.classList.toggle("is-hover", !!hover);
      if (!cur.raf) cur.raf = window.requestAnimationFrame(cursorTick);
    }

    /* ---------- цели под курсором ---------- */
    function resetTarget(el) {
      el.classList.remove("is-fx-hover");
      el.style.removeProperty("--fx-x");
      el.style.removeProperty("--fx-y");
      el.style.removeProperty("--fx-px");
      el.style.removeProperty("--fx-py");
    }

    function ensureSpot(el) {
      for (let i = 0; i < el.children.length; i++) {
        if (el.children[i].classList && el.children[i].classList.contains("fx-spot")) return;
      }
      const spot = document.createElement("span");
      spot.className = "fx-spot";
      spot.setAttribute("aria-hidden", "true");
      el.appendChild(spot);
    }

    function applyVars(el, event) {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = clamp(event.clientX - rect.left, 0, rect.width);
      const y = clamp(event.clientY - rect.top, 0, rect.height);
      const px = clamp((x / rect.width) * 2 - 1, -1, 1);
      const py = clamp((y / rect.height) * 2 - 1, -1, 1);
      const st = el.style;
      st.setProperty("--fx-x", x.toFixed(1) + "px");
      st.setProperty("--fx-y", y.toFixed(1) + "px");
      st.setProperty("--fx-px", px.toFixed(3));
      st.setProperty("--fx-py", py.toFixed(3));
    }

    function collectTargets(target) {
      const list = [];
      let node = isElement(target) ? target : null;
      while (node && node !== document.body && list.length < 4) {
        if (node.matches && node.matches(TARGET_SEL)) list.push(node);
        node = node.parentElement;
      }
      return list;
    }

    function processMove() {
      rafId = 0;
      if (!lastEvent) return;
      const event = lastEvent;
      const list = collectTargets(event.target);

      for (let i = active.length - 1; i >= 0; i--) {
        if (list.indexOf(active[i]) === -1) {
          resetTarget(active[i]);
          active.splice(i, 1);
        }
      }

      list.forEach(function (el) {
        ensureSpot(el);
        applyVars(el, event);
        el.classList.add("is-fx-hover");
        if (active.indexOf(el) === -1) active.push(el);
      });

      moveCursor(event.clientX, event.clientY, list.length > 0);
    }

    function clearAll() {
      active.forEach(resetTarget);
      active = [];
      lastEvent = null;
      cursorWrap.classList.remove("is-on", "is-hover", "is-down");
      cur.shown = false;
    }

    document.addEventListener("pointermove", function (event) {
      if (event.pointerType === "touch") return;
      lastEvent = event;
      if (!rafId) rafId = window.requestAnimationFrame(processMove);
    }, { passive: true });

    document.addEventListener("pointerdown", function (event) {
      if (event.pointerType === "touch") return;
      cursorWrap.classList.add("is-down");
      window.setTimeout(function () { cursorWrap.classList.remove("is-down"); }, 200);
      // мгновенно обновляем позицию под курсором, чтобы блик не отставал
      lastEvent = event;
      if (!rafId) rafId = window.requestAnimationFrame(processMove);
    }, { passive: true });

    document.documentElement.addEventListener("pointerleave", clearAll);
    document.addEventListener("mouseleave", clearAll);
    window.addEventListener("blur", clearAll);
    window.addEventListener("scroll", function () {
      if (active.length) clearAll();
    }, { passive: true });
  }

  /* ============================================================
     2. Рябь по нажатию
     ============================================================ */
  function initRipple() {
    if (reduced) return;

    document.addEventListener("pointerdown", function (event) {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const host = isElement(event.target) && event.target.closest ? event.target.closest(RIPPLE_SEL) : null;
      if (!host || host.disabled || host.getAttribute("aria-disabled") === "true") return;

      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const size = Math.max(rect.width, rect.height) * 2.2;

      const ripple = document.createElement("span");
      ripple.className = "fx-ripple";
      ripple.setAttribute("aria-hidden", "true");
      ripple.style.width = size + "px";
      ripple.style.height = size + "px";
      ripple.style.left = (event.clientX - rect.left - size / 2).toFixed(1) + "px";
      ripple.style.top = (event.clientY - rect.top - size / 2).toFixed(1) + "px";
      host.appendChild(ripple);

      const remove = function () {
        if (ripple.parentNode) ripple.parentNode.removeChild(ripple);
      };
      ripple.addEventListener("animationend", remove);
      window.setTimeout(remove, 900);
    }, { passive: true });
  }

  /* ============================================================
     3. Появление блоков при прокрутке
     ============================================================ */
  function initReveal() {
    if (reduced || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        observer.unobserve(el);
        el.classList.add("is-inview");
        window.setTimeout(function () {
          el.classList.remove("fx-reveal", "is-inview");
          el.style.removeProperty("--fx-delay");
        }, 1250);
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -5% 0px" });

    function reveal(el, delay) {
      if (!isElement(el) || el.dataset.fxReveal === "1") return;
      el.dataset.fxReveal = "1";
      el.classList.add("fx-reveal");
      if (delay) el.style.setProperty("--fx-delay", delay + "ms");
      observer.observe(el);
    }

    function revealList(nodes, step, maxDelay) {
      Array.prototype.forEach.call(nodes, function (el, index) {
        reveal(el, Math.min(index * step, maxDelay));
      });
    }

    function revealChildren(container, step, maxDelay) {
      if (!container) return;
      revealList(container.children, step, maxDelay);
    }

    /* статичные блоки страницы */
    revealList(document.querySelectorAll(".section-head"), 90, 180);
    revealList(document.querySelectorAll(".mods-toolbar, .mods-status"), 70, 140);
    revealList(document.querySelectorAll(".mods-cta"), 0, 0);
    revealList(document.querySelectorAll(".launcher-meta, .launcher-actions, .launcher-note, .launcher-visual"), 80, 320);
    revealList(document.querySelectorAll(".launcher-copy .features .feature"), 70, 280);
    revealList(document.querySelectorAll(".howto-steps .howto-step"), 75, 300);
    revealList(document.querySelectorAll(".howto-cta"), 0, 0);
    revealList(document.querySelectorAll(".howto-faq .faq-item"), 55, 330);
    revealList(document.querySelectorAll(".site-footer .footer-inner"), 0, 0);

    /* динамические списки: моды и новости перерисовываются из app.js */
    const dynamicContainers = [
      { el: document.getElementById("modsGrid"), step: 55, max: 440 },
      { el: document.getElementById("newsSide"), step: 80, max: 240 }
    ];

    function watchContainer(item) {
      if (!item.el) return;
      revealChildren(item.el, item.step, item.max);
      if ("MutationObserver" in window) {
        const mo = new MutationObserver(function () {
          revealChildren(item.el, item.step, item.max);
        });
        mo.observe(item.el, { childList: true });
      }
    }

    dynamicContainers.forEach(watchContainer);

    const featured = document.getElementById("newsFeatured");
    if (featured) {
      revealChildren(featured, 0, 0);
      if ("MutationObserver" in window) {
        new MutationObserver(function () {
          revealChildren(featured, 0, 0);
        }).observe(featured, { childList: true });
      }
    }

    if (reduceQuery && typeof reduceQuery.addEventListener === "function") {
      reduceQuery.addEventListener("change", function () {
        if (!reduceQuery.matches) return;
        document.querySelectorAll(".fx-reveal").forEach(function (el) {
          el.classList.add("is-inview");
        });
      });
    }
  }

  /* ============================================================
     4. Полоса прогресса в шапке и кнопка «наверх»
     ============================================================ */
  function initScrollUi() {
    const header = document.getElementById("siteHeader");
    let progress = null;
    if (header) {
      progress = document.createElement("span");
      progress.className = "header-progress";
      progress.setAttribute("aria-hidden", "true");
      header.appendChild(progress);
    }

    const topBtn = document.createElement("button");
    topBtn.type = "button";
    topBtn.className = "to-top";
    topBtn.setAttribute("aria-label", "Наверх");
    topBtn.title = "Наверх";
    topBtn.innerHTML = '<svg class="to-top-gear" aria-hidden="true"><use href="#deco-gear"></use></svg>';
    document.body.appendChild(topBtn);

    let ticking = false;

    function update() {
      ticking = false;
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop || 0;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      const value = clamp(scrollTop / max, 0, 1);
      if (progress) progress.style.transform = "scaleX(" + value.toFixed(4) + ")";
      topBtn.classList.toggle("is-visible", scrollTop > 620);
    }

    function requestUpdate() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    topBtn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    });
    update();
  }

  /* ============================================================
     Запуск
     ============================================================ */
  function init() {
    initPointerFx();
    initRipple();
    initReveal();
    initScrollUi();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
