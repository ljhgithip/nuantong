/**
 * 暖邻通 · 政府管理后台逻辑
 * 职责：统计汇总、纯 CSS 图表（环形图 / 条形图）、问题总表与筛选
 */
(function () {
  'use strict';

  var Data = window.NuanTongData;
  if (!Data) {
    console.error('[暖邻通] 数据层未加载，请检查 js/data.js');
    return;
  }

  var GROUP_LABEL = {
    road: '道路通行',
    facility: '设施损坏',
    clean: '环境卫生',
    light: '照明',
    other: '其它'
  };

  var GROUP_ORDER = ['road', 'facility', 'clean', 'light', 'other'];

  var STATUS_META = {
    pending: { text: '待认领', cls: 'tag--pending' },
    claimed: { text: '处理中', cls: 'tag--claimed' },
    resolved: { text: '已解决', cls: 'tag--resolved' }
  };

  var state = { status: 'all', category: 'all' };
  var issues = [];
  var toastTimer = null;

  var els = {
    stats: document.querySelectorAll('[data-stat]'),
    donut: document.getElementById('donut'),
    donutTotal: document.getElementById('donutTotal'),
    donutLegend: document.getElementById('donutLegend'),
    barList: document.getElementById('barList'),
    table: document.getElementById('adminTable'),
    tableBody: document.getElementById('adminTableBody'),
    tableMeta: document.getElementById('tableMeta'),
    empty: document.getElementById('adminEmpty'),
    statusFilters: document.getElementById('adminStatusFilters'),
    categoryFilters: document.getElementById('adminCategoryFilters'),
    resetBtn: document.getElementById('resetDemoBtn'),
    navToggle: document.getElementById('navToggle'),
    navMenu: document.getElementById('navMenu'),
    toast: document.getElementById('toast')
  };

  /* ---------- 工具 ---------- */

  function showToast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove('is-show');
    }, 2200);
  }

  /** 与广场/详情一致的分组逻辑，仅用于展示与筛选，不修改原始数据 */
  function groupOf(issue) {
    var text = (issue.category || '') + ' ' + (issue.title || '');
    if (/照明|路灯|灯光|灯不亮/.test(text)) return 'light';
    if (/占道|外摆|通行|道路|路面|井盖|违停/.test(text)) return 'road';
    if (/环境|卫生|垃圾|脏乱|杂物|异味/.test(text)) return 'clean';
    if (/设施|损坏|破损|长椅|座椅|器材/.test(text)) return 'facility';
    return 'other';
  }

  /* ---------- 统计卡片 ---------- */

  function renderStats(stats) {
    var values = {
      total: String(stats.total),
      pending: String(stats.pending),
      claimed: String(stats.claimed),
      resolved: String(stats.resolved),
      rate: stats.resolveRate + '%'
    };

    Array.prototype.forEach.call(els.stats, function (node) {
      var key = node.getAttribute('data-stat');
      if (values[key] !== undefined) node.textContent = values[key];
    });

    var totalNote = document.querySelector('[data-note="total"]');
    if (totalNote) totalNote.textContent = '近 7 天新增 ' + stats.weekNew + ' 条';
  }

  /* ---------- 环形图 ---------- */

  function renderDonut(stats) {
    var total = stats.total;
    els.donutTotal.textContent = String(total);

    if (!total) {
      els.donut.style.background = 'var(--line)';
    } else {
      var pendingPct = (stats.pending / total) * 100;
      var claimedPct = (stats.claimed / total) * 100;

      els.donut.style.background =
        'conic-gradient(' +
          'var(--primary) 0% ' + pendingPct + '%,' +
          'var(--accent) ' + pendingPct + '% ' + (pendingPct + claimedPct) + '%,' +
          'var(--success) ' + (pendingPct + claimedPct) + '% 100%)';
    }

    var legendRows = [
      { key: 'pending', label: '待认领', count: stats.pending, color: 'pending' },
      { key: 'claimed', label: '处理中', count: stats.claimed, color: 'claimed' },
      { key: 'resolved', label: '已解决', count: stats.resolved, color: 'resolved' }
    ];

    els.donutLegend.innerHTML = '';

    legendRows.forEach(function (row) {
      var li = document.createElement('li');
      li.className = 'legend-item';

      var dot = document.createElement('i');
      dot.className = 'legend-dot legend-dot--' + row.color;

      var label = document.createElement('span');
      label.textContent = row.label;

      var count = document.createElement('strong');
      count.textContent = String(row.count);

      var pct = document.createElement('em');
      pct.textContent = total ? Math.round((row.count / total) * 100) + '%' : '0%';

      li.appendChild(dot);
      li.appendChild(label);
      li.appendChild(count);
      li.appendChild(pct);
      els.donutLegend.appendChild(li);
    });
  }

  /* ---------- 分类柱状图 ---------- */

  function renderBars() {
    var counts = { road: 0, facility: 0, clean: 0, light: 0, other: 0 };
    issues.forEach(function (issue) {
      counts[groupOf(issue)]++;
    });

    var max = 1;
    GROUP_ORDER.forEach(function (key) {
      if (counts[key] > max) max = counts[key];
    });

    var total = issues.length;
    els.barList.innerHTML = '';

    GROUP_ORDER.forEach(function (key) {
      var count = counts[key];
      var width = count ? Math.max((count / max) * 100, 6) : 0;

      var row = document.createElement('div');
      row.className = 'bar-row';

      var label = document.createElement('span');
      label.className = 'bar-label';
      label.textContent = GROUP_LABEL[key];

      var track = document.createElement('div');
      track.className = 'bar-track';
      var fill = document.createElement('div');
      fill.className = 'bar-fill';
      fill.style.width = width + '%';
      track.appendChild(fill);

      var value = document.createElement('span');
      value.className = 'bar-value';
      value.textContent = String(count);
      var pct = document.createElement('span');
      pct.textContent = total ? ' ' + Math.round((count / total) * 100) + '%' : ' 0%';
      value.appendChild(pct);

      row.appendChild(label);
      row.appendChild(track);
      row.appendChild(value);
      els.barList.appendChild(row);
    });
  }

  /* ---------- 问题总表 ---------- */

  function cell(label, className) {
    var td = document.createElement('td');
    td.setAttribute('data-label', label || '');
    if (className) td.className = className;
    return td;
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

  function renderTable() {
    var list = currentList();

    els.tableBody.innerHTML = '';

    list.forEach(function (issue) {
      var statusMeta = STATUS_META[issue.status] || STATUS_META.pending;
      var tr = document.createElement('tr');

      // 标题
      var titleTd = cell('', 'cell-title');
      titleTd.textContent = issue.title;
      tr.appendChild(titleTd);

      // 分类
      var catTd = cell('分类');
      var catTag = document.createElement('span');
      catTag.className = 'tag tag--cat';
      catTag.textContent = GROUP_LABEL[groupOf(issue)];
      catTd.appendChild(catTag);
      tr.appendChild(catTd);

      // 状态
      var statusTd = cell('状态');
      var statusTag = document.createElement('span');
      statusTag.className = 'tag ' + statusMeta.cls;
      statusTag.textContent = statusMeta.text;
      statusTd.appendChild(statusTag);
      tr.appendChild(statusTd);

      // 地点
      var locTd = cell('地点', 'cell-loc');
      locTd.textContent = issue.location || '地点未填写';
      tr.appendChild(locTd);

      // 时间
      var timeTd = cell('上报时间', 'cell-time');
      timeTd.textContent = Data.formatTime(issue.createdAt);
      tr.appendChild(timeTd);

      // 上报人
      var reporterTd = cell('上报人');
      reporterTd.textContent = issue.reporter || '匿名街坊';
      tr.appendChild(reporterTd);

      // 评论数
      var commentTd = cell('评论');
      commentTd.textContent = String((issue.comments || []).length);
      tr.appendChild(commentTd);

      // 操作
      var actionTd = cell('操作');
      var actions = document.createElement('div');
      actions.className = 'table-actions';

      var link = document.createElement('a');
      link.className = 'table-link';
      link.href = 'detail.html?id=' + encodeURIComponent(issue.id);
      link.textContent = '查看详情';
      actions.appendChild(link);

      if (issue.status !== Data.STATUS.RESOLVED) {
        var urgentBtn = document.createElement('button');
        urgentBtn.type = 'button';
        urgentBtn.className = 'btn-urgent' + (issue.urgent ? ' is-urgent' : '');
        urgentBtn.textContent = issue.urgent ? '取消督办' : '督办';
        urgentBtn.setAttribute('data-urgent-id', issue.id);
        actions.appendChild(urgentBtn);
      }

      actionTd.appendChild(actions);
      tr.appendChild(actionTd);

      els.tableBody.appendChild(tr);
    });

    var hasData = list.length > 0;
    els.table.hidden = !hasData;
    els.empty.hidden = hasData;
    els.tableMeta.textContent = '共 ' + list.length + ' 条问题 · 按上报时间倒序';
  }

  /* ---------- 督办 ---------- */

  function toggleUrgent(id) {
    var current = Data.getIssueById(id);
    if (!current) {
      showToast('问题不存在，请刷新后重试');
      return;
    }

    var next = !current.urgent;
    var updated = Data.updateIssue(id, { urgent: next });
    if (!updated) {
      showToast('操作失败，请重试');
      return;
    }

    issues = Data.loadIssues();
    renderTable();
    showToast(next ? '已标记督办' : '已取消督办');
  }

  function bindTableActions() {
    els.tableBody.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-urgent-id]');
      if (!btn) return;
      toggleUrgent(btn.getAttribute('data-urgent-id'));
    });
  }

  /* ---------- 重置演示数据 ---------- */

  function bindReset() {
    if (!els.resetBtn) return;

    els.resetBtn.addEventListener('click', function () {
      var confirmed = window.confirm('将清除本地新增或修改的问题，恢复为 6 条初始示例数据，确定要重置吗？');
      if (!confirmed) return;

      Data.resetIssues();
      issues = Data.loadIssues();

      var stats = Data.getStats();
      renderStats(stats);
      renderDonut(stats);
      renderBars();
      renderTable();

      showToast('演示数据已重置');
    });
  }

  /* ---------- 筛选 ---------- */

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
      renderTable();
    });

    els.categoryFilters.addEventListener('click', function (event) {
      var chip = event.target.closest('button[data-category]');
      if (!chip) return;
      activateChip(els.categoryFilters, chip);
      state.category = chip.getAttribute('data-category');
      renderTable();
    });
  }

  /* ---------- 导航 ---------- */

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

    var stats = Data.getStats();
    renderStats(stats);
    renderDonut(stats);
    renderBars();
    renderTable();

    bindFilters();
    bindTableActions();
    bindReset();
    bindNav();
    bindSoonLinks();

    var yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    console.log('[暖邻通] 政府后台已就绪：', stats);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
