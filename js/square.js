/**
 * 暖邻通 · 问题广场页逻辑
 * 职责：读取本地问题数据、按状态/分类即时筛选、渲染问题卡片
 */
(function () {
  'use strict';

  var Data = window.NuanTongData;
  if (!Data) {
    console.error('[暖邻通] 数据层未加载，请检查 js/data.js');
    return;
  }

  var STATUS_META = {
    pending: { text: '待认领', cls: 'tag--pending' },
    claimed: { text: '处理中', cls: 'tag--claimed' },
    resolved: { text: '已解决', cls: 'tag--resolved' }
  };

  /**
   * 分类筛选分组
   * 示例数据沿用原始分类（占道经营 / 设施损坏 / 环境卫生 / 安全隐患），
   * 这里只在展示层归类，不修改 data.js 的数据结构。
   */
  var GROUP_LABEL = {
    road: '道路通行',
    facility: '设施损坏',
    clean: '环境卫生',
    light: '照明',
    other: '其它'
  };

  var state = { status: 'all', category: 'all' };
  var issues = [];
  var toastTimer = null;

  var els = {
    grid: document.getElementById('issuesGrid'),
    empty: document.getElementById('emptyState'),
    resultMeta: document.getElementById('resultMeta'),
    statusFilters: document.getElementById('statusFilters'),
    categoryFilters: document.getElementById('categoryFilters'),
    navToggle: document.getElementById('navToggle'),
    navMenu: document.getElementById('navMenu'),
    toast: document.getElementById('toast')
  };

  /* ---------- 工具 ---------- */

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof text === 'string') node.textContent = text;
    return node;
  }

  function showToast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove('is-show');
    }, 2400);
  }

  /** 把问题归入展示分组，仅用于筛选与分类标签展示 */
  function groupOf(issue) {
    var text = (issue.category || '') + ' ' + (issue.title || '');
    if (/照明|路灯|灯光|灯不亮/.test(text)) return 'light';
    if (/占道|外摆|通行|道路|路面|井盖|违停/.test(text)) return 'road';
    if (/环境|卫生|垃圾|脏乱|杂物|异味/.test(text)) return 'clean';
    if (/设施|损坏|破损|长椅|座椅|器材/.test(text)) return 'facility';
    return 'other';
  }

  /* ---------- 渲染 ---------- */

  function createCard(issue) {
    var meta = STATUS_META[issue.status] || STATUS_META.pending;
    var isResolved = issue.status === Data.STATUS.RESOLVED;

    // 已解决的问题优先展示「解决后」照片，其余展示问题现场照片
    var photo = isResolved && issue.afterPhoto
      ? issue.afterPhoto
      : issue.beforePhoto || issue.afterPhoto || null;
    var photoLabel = photo
      ? (isResolved && issue.afterPhoto ? '解决后' : '现场照片')
      : '暂无照片';

    var card = document.createElement('a');
    card.className = 'issue-card';
    card.href = 'detail.html?id=' + encodeURIComponent(issue.id);

    var thumbTone = photo ? (photo.tone === 'good' ? 'good' : 'warn') : 'none';
    var thumb = el('div', 'issue-thumb thumb--' + thumbTone);

    // 真实上传的照片（base64）优先作为缩略图，示例数据仍用 emoji 占位
    var cover = photo && Array.isArray(photo.photos) && photo.photos.length ? photo.photos[0] : null;
    if (cover) {
      var img = document.createElement('img');
      img.className = 'issue-thumb-img';
      img.src = cover;
      img.alt = photo.label || '现场照片';
      thumb.appendChild(img);
    } else {
      thumb.appendChild(el('span', 'issue-thumb-emoji', photo && photo.emoji ? photo.emoji : '📷'));
    }
    thumb.appendChild(el('em', 'issue-thumb-tag', photoLabel));

    var body = el('div', 'issue-body');

    var tags = el('div', 'issue-tags');
    tags.appendChild(el('span', 'tag tag--cat', GROUP_LABEL[groupOf(issue)]));
    tags.appendChild(el('span', 'tag ' + meta.cls, meta.text));
    if (issue.urgent) tags.appendChild(el('span', 'tag tag--urgent', '督办中'));

    var metaList = el('ul', 'issue-meta');

    var locItem = el('li', 'issue-meta-item meta-loc');
    locItem.appendChild(el('span', 'meta-icon', '📍'));
    locItem.appendChild(el('span', 'meta-text', issue.location || '地点未填写'));

    var timeItem = el('li', 'issue-meta-item');
    timeItem.appendChild(el('span', 'meta-icon', '🕘'));
    timeItem.appendChild(el('span', 'meta-text', Data.formatTime(issue.createdAt)));

    var reporterItem = el('li', 'issue-meta-item');
    reporterItem.appendChild(el('span', 'meta-icon', '👤'));
    reporterItem.appendChild(el('span', 'meta-text', issue.reporter || '匿名街坊'));

    var commentCount = (issue.comments || []).length;
    var commentItem = el('li', 'issue-meta-item');
    commentItem.appendChild(el('span', 'meta-icon', '💬'));
    commentItem.appendChild(el('span', 'meta-text', String(commentCount)));

    metaList.appendChild(locItem);
    metaList.appendChild(timeItem);
    metaList.appendChild(reporterItem);
    metaList.appendChild(commentItem);

    body.appendChild(tags);
    body.appendChild(el('h3', 'issue-title', issue.title));
    body.appendChild(el('p', 'issue-desc', issue.description || '暂无更多描述'));
    body.appendChild(metaList);
    body.appendChild(el('span', 'issue-more', '查看详情 →'));

    card.appendChild(thumb);
    card.appendChild(body);

    return card;
  }

  function currentList() {
    return issues
      .filter(function (issue) {
        if (state.status !== 'all' && issue.status !== state.status) return false;
        if (state.category !== 'all' && groupOf(issue) !== state.category) return false;
        return true;
      })
      .sort(function (a, b) {
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
  }

  function render() {
    var list = currentList();

    els.grid.innerHTML = '';
    list.forEach(function (issue) {
      els.grid.appendChild(createCard(issue));
    });

    els.grid.hidden = list.length === 0;
    els.empty.hidden = list.length !== 0;
    els.resultMeta.textContent = '共 ' + list.length + ' 条问题';
  }

  /* ---------- 筛选交互 ---------- */

  function activateChip(group, chip) {
    Array.prototype.forEach.call(group.querySelectorAll('.chip'), function (item) {
      item.classList.remove('is-active');
      item.setAttribute('aria-pressed', 'false');
    });
    chip.classList.add('is-active');
    chip.setAttribute('aria-pressed', 'true');
  }

  function bindFilters() {
    els.statusFilters.addEventListener('click', function (event) {
      var chip = event.target.closest('button[data-status]');
      if (!chip) return;
      activateChip(els.statusFilters, chip);
      state.status = chip.getAttribute('data-status');
      render();
    });

    els.categoryFilters.addEventListener('click', function (event) {
      var chip = event.target.closest('button[data-category]');
      if (!chip) return;
      activateChip(els.categoryFilters, chip);
      state.category = chip.getAttribute('data-category');
      render();
    });
  }

  /* ---------- 导航与提示 ---------- */

  function closeNav() {
    if (!els.navMenu || !els.navMenu.classList.contains('is-open')) return;
    els.navMenu.classList.remove('is-open');
    els.navToggle.classList.remove('is-active');
    els.navToggle.setAttribute('aria-expanded', 'false');
    els.navToggle.setAttribute('aria-label', '打开菜单');
  }

  function bindNav() {
    if (!els.navToggle || !els.navMenu) return;

    els.navToggle.addEventListener('click', function () {
      var open = els.navMenu.classList.toggle('is-open');
      els.navToggle.classList.toggle('is-active', open);
      els.navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      els.navToggle.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
    });

    document.addEventListener('click', function (event) {
      if (!els.navMenu.classList.contains('is-open')) return;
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
    issues = Data.init();
    render();
    bindFilters();
    bindNav();
    bindSoonLinks();

    var yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    console.log('[暖邻通] 问题广场已就绪，共 ' + issues.length + ' 条问题');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
