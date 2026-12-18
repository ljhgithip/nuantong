/**
 * 暖邻通 · 页面逻辑（首页）
 * 职责：初始化示例数据、渲染数据概览、导航交互、建设中的提示
 */
(function () {
  'use strict';

  var Data = window.NuanTongData;
  if (!Data) {
    console.error('[暖邻通] 数据层未加载，请检查 js/data.js');
    return;
  }

  var toastTimer = null;

  function $(id) {
    return document.getElementById(id);
  }

  /* ---------- 提示 ---------- */

  function showToast(message) {
    var toast = $('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('is-show');
    }, 2200);
  }

  /* ---------- 数据概览 ---------- */

  function countUp(el, target) {
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || target <= 0) {
      el.textContent = String(target);
      return;
    }
    var duration = 900;
    var startTime = null;

    function step(now) {
      if (startTime === null) startTime = now;
      var progress = Math.min((now - startTime) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = String(Math.round(target * eased));
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function renderStats() {
    var stats = Data.getStats();

    var values = {
      total: stats.total,
      resolved: stats.resolved,
      people: stats.participants
    };

    var notes = {
      total: '近 7 天新增 ' + stats.weekNew + ' 条',
      resolved: '解决率 ' + stats.resolveRate + '%',
      people: '收到 ' + stats.comments + ' 条邻里留言'
    };

    Object.keys(values).forEach(function (key) {
      var valueEl = document.querySelector('[data-stat="' + key + '"]');
      var noteEl = document.querySelector('[data-note="' + key + '"]');
      if (valueEl) countUp(valueEl, values[key]);
      if (noteEl) noteEl.textContent = notes[key];
    });
  }

  /* ---------- 导航 ---------- */

  function closeNav() {
    var toggle = $('navToggle');
    var menu = $('navMenu');
    if (!menu || !menu.classList.contains('is-open')) return;
    menu.classList.remove('is-open');
    if (toggle) {
      toggle.classList.remove('is-active');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', '打开菜单');
    }
  }

  function bindNav() {
    var toggle = $('navToggle');
    var menu = $('navMenu');
    if (!toggle || !menu) return;

    toggle.addEventListener('click', function () {
      var open = menu.classList.toggle('is-open');
      toggle.classList.toggle('is-active', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
    });

    document.addEventListener('click', function (event) {
      if (!menu.classList.contains('is-open')) return;
      if (event.target.closest('#navMenu') || event.target.closest('#navToggle')) return;
      closeNav();
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeNav();
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 900) closeNav();
    });
  }

  /* ---------- 尚未开放的页面 ---------- */

  function bindSoonLinks() {
    var links = document.querySelectorAll('[data-soon]');
    Array.prototype.forEach.call(links, function (link) {
      link.addEventListener('click', function (event) {
        event.preventDefault();
        closeNav();
        showToast('「' + link.getAttribute('data-soon') + '」正在建设中，请稍后体验');
      });
    });
  }

  /* ---------- 启动 ---------- */

  function init() {
    Data.init();
    renderStats();
    bindNav();
    bindSoonLinks();

    var yearEl = $('year');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    console.log('[暖邻通] 首页已就绪，本地问题数据：', Data.getStats());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
