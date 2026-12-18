/**
 * 暖邻通 · 政府管理后台逻辑
 * 职责：统计汇总、纯 CSS 图表（环形图 / 条形图）、问题总表（搜索 / 排序 / 分页 / 导出 / 弹窗）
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

  var PAGE_SIZE = 6;

  var state = {
    status: 'all',
    category: 'all',
    keyword: '',
    sortKey: 'createdAt',
    sortDir: 'desc',
    page: 1
  };

  var issues = [];
  var toastTimer = null;
  var lastFocused = null;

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
    pager: document.getElementById('adminPager'),
    statusFilters: document.getElementById('adminStatusFilters'),
    categoryFilters: document.getElementById('adminCategoryFilters'),
    search: document.getElementById('adminSearch'),
    searchClear: document.getElementById('searchClearBtn'),
    exportBtn: document.getElementById('exportCsvBtn'),
    resetBtn: document.getElementById('resetDemoBtn'),
    rateFormula: document.getElementById('rateFormula'),
    modal: document.getElementById('detailModal'),
    modalBody: document.getElementById('modalBody'),
    modalClose: document.getElementById('modalClose'),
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

  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function fullTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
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

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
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

    if (els.rateFormula) {
      els.rateFormula.textContent =
        '已解决(' + stats.resolved + ') / 全部(' + stats.total + ') = ' + stats.resolveRate + '%';
    }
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
      var li = el('li', 'legend-item');
      li.appendChild(el('i', 'legend-dot legend-dot--' + row.color));
      li.appendChild(el('span', '', row.label));
      li.appendChild(el('strong', '', String(row.count)));
      li.appendChild(el('em', '', total ? Math.round((row.count / total) * 100) + '%' : '0%'));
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

      var row = el('div', 'bar-row');
      row.appendChild(el('span', 'bar-label', GROUP_LABEL[key]));

      var track = el('div', 'bar-track');
      var fill = el('div', 'bar-fill');
      fill.style.width = width + '%';
      track.appendChild(fill);
      row.appendChild(track);

      var value = el('span', 'bar-value', String(count));
      value.appendChild(el('span', '', total ? ' ' + Math.round((count / total) * 100) + '%' : ' 0%'));
      row.appendChild(value);

      els.barList.appendChild(row);
    });
  }

  /* ---------- 问题总表：筛选 / 排序 / 分页 ---------- */

  function matchesKeyword(issue, keyword) {
    if (!keyword) return true;
    var haystack = [issue.title, issue.location, issue.reporter, issue.claimer]
      .join(' ')
      .toLowerCase();
    return haystack.indexOf(keyword) !== -1;
  }

  function sortedList(list) {
    var dir = state.sortDir === 'asc' ? 1 : -1;
    var key = state.sortKey;

    return list.slice().sort(function (a, b) {
      if (key === 'comments') {
        var diff = ((a.comments || []).length - (b.comments || []).length) * dir;
        if (diff) return diff;
        return new Date(b.createdAt) - new Date(a.createdAt);
      }
      return (new Date(a.createdAt) - new Date(b.createdAt)) * dir;
    });
  }

  function currentList() {
    var keyword = state.keyword.trim().toLowerCase();

    var list = issues.filter(function (issue) {
      if (state.status !== 'all' && issue.status !== state.status) return false;
      if (state.category !== 'all' && groupOf(issue) !== state.category) return false;
      if (!matchesKeyword(issue, keyword)) return false;
      return true;
    });

    return sortedList(list);
  }

  function cell(label, className) {
    var td = document.createElement('td');
    td.setAttribute('data-label', label || '');
    if (className) td.className = className;
    return td;
  }

  function renderSortHeaders() {
    var buttons = els.table.querySelectorAll('[data-sort]');
    Array.prototype.forEach.call(buttons, function (btn) {
      var key = btn.getAttribute('data-sort');
      var active = key === state.sortKey;
      var arrow = btn.querySelector('.sort-arrow');

      btn.classList.toggle('is-active', active);
      btn.parentNode.setAttribute('aria-sort', active ? (state.sortDir === 'asc' ? 'ascending' : 'descending') : 'none');

      if (arrow) {
        arrow.textContent = active ? (state.sortDir === 'asc' ? '↑' : '↓') : '↕';
      }
    });
  }

  function renderPager(total, pages) {
    if (!els.pager) return;

    els.pager.innerHTML = '';
    els.pager.hidden = pages <= 1;
    if (pages <= 1) return;

    function pagerBtn(label, page, disabled, active) {
      var btn = el('button', 'pager-btn', label);
      btn.type = 'button';
      btn.disabled = !!disabled;
      if (active) {
        btn.classList.add('is-active');
        btn.setAttribute('aria-current', 'page');
      }
      btn.setAttribute('data-page', String(page));
      return btn;
    }

    els.pager.appendChild(pagerBtn('上一页', state.page - 1, state.page === 1, false));

    for (var i = 1; i <= pages; i++) {
      els.pager.appendChild(pagerBtn(String(i), i, false, i === state.page));
    }

    els.pager.appendChild(pagerBtn('下一页', state.page + 1, state.page === pages, false));

    var info = el('span', 'pager-info', '共 ' + total + ' 条 / ' + pages + ' 页');
    els.pager.appendChild(info);
  }

  function renderTable() {
    var list = currentList();
    var total = list.length;
    var pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    if (state.page > pages) state.page = pages;
    if (state.page < 1) state.page = 1;

    var start = (state.page - 1) * PAGE_SIZE;
    var rows = list.slice(start, start + PAGE_SIZE);

    els.tableBody.innerHTML = '';

    rows.forEach(function (issue) {
      var statusMeta = STATUS_META[issue.status] || STATUS_META.pending;
      var tr = document.createElement('tr');

      // 标题
      var titleTd = cell('', 'cell-title');
      titleTd.textContent = issue.title;
      titleTd.title = issue.title;
      tr.appendChild(titleTd);

      // 分类
      var catTd = cell('分类');
      catTd.appendChild(el('span', 'tag tag--cat', GROUP_LABEL[groupOf(issue)]));
      tr.appendChild(catTd);

      // 状态
      var statusTd = cell('状态', 'cell-status');
      var badges = el('span', 'status-badges');
      badges.appendChild(el('span', 'tag ' + statusMeta.cls, statusMeta.text));
      if (issue.urgent) {
        badges.appendChild(el('span', 'tag tag--danger', '督办·紧急'));
      }
      statusTd.appendChild(badges);
      tr.appendChild(statusTd);

      // 地点
      var locTd = cell('地点', 'cell-loc');
      locTd.textContent = issue.location || '地点未填写';
      tr.appendChild(locTd);

      // 时间
      var timeTd = cell('上报时间', 'cell-time');
      timeTd.textContent = Data.formatTime(issue.createdAt);
      timeTd.title = fullTime(issue.createdAt);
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
      var actions = el('div', 'table-actions');

      var detailBtn = el('button', 'table-btn', '查看详情');
      detailBtn.type = 'button';
      detailBtn.setAttribute('data-detail-id', issue.id);
      actions.appendChild(detailBtn);

      if (issue.status !== Data.STATUS.RESOLVED) {
        var urgentBtn = el('button', 'btn-urgent' + (issue.urgent ? ' is-urgent' : ''), issue.urgent ? '取消督办' : '督办');
        urgentBtn.type = 'button';
        urgentBtn.setAttribute('data-urgent-id', issue.id);
        actions.appendChild(urgentBtn);
      }

      actionTd.appendChild(actions);
      tr.appendChild(actionTd);

      els.tableBody.appendChild(tr);
    });

    var hasData = total > 0;
    els.table.hidden = !hasData;
    els.empty.hidden = hasData;
    els.tableMeta.textContent = hasData
      ? '共 ' + total + ' 条匹配记录 · 第 ' + state.page + '/' + pages + ' 页'
      : '共 0 条匹配记录';

    renderSortHeaders();
    renderPager(total, pages);
  }

  /* ---------- 详情弹窗 ---------- */

  function photoTiles(photo, isAfter) {
    var wall = el('div', 'photo-wall modal-photo-wall');
    var photos = photo && Array.isArray(photo.photos)
      ? photo.photos.filter(function (src) { return !!src; })
      : [];

    if (photos.length) {
      photos.forEach(function (src, index) {
        var tile = el('div', 'photo-tile ' + (isAfter ? 'tone-good' : 'tone-warn'));
        var img = document.createElement('img');
        img.src = src;
        img.alt = ((photo && photo.label) || '工单照片') + ' ' + (index + 1);
        tile.appendChild(img);
        wall.appendChild(tile);
      });
    } else {
      var emojiTile = el(
        'div',
        'photo-tile photo-tile--emoji ' + (isAfter ? 'tone-good' : 'tone-warn'),
        (photo && photo.emoji) || '📷'
      );
      wall.appendChild(emojiTile);
    }

    return wall;
  }

  function photoPanel(label, photo, isAfter) {
    var figure = el('figure', 'modal-photo' + (isAfter ? ' is-after' : ''));
    figure.appendChild(photoTiles(photo, isAfter));
    figure.appendChild(el('figcaption', '', photo ? (photo.label || label) : '暂无照片'));
    return figure;
  }

  function metaItem(label, value) {
    var li = el('li', 'modal-meta-item');
    li.appendChild(el('span', 'modal-meta-label', label));
    li.appendChild(el('strong', 'modal-meta-value', value || '—'));
    return li;
  }

  function openModal(issue) {
    if (!els.modal) return;

    lastFocused = document.activeElement;
    els.modalBody.innerHTML = '';

    var head = el('div', 'modal-head');
    var tags = el('div', 'modal-tags');
    var statusMeta = STATUS_META[issue.status] || STATUS_META.pending;
    tags.appendChild(el('span', 'tag ' + statusMeta.cls, statusMeta.text));
    tags.appendChild(el('span', 'tag tag--cat', GROUP_LABEL[groupOf(issue)]));
    if (issue.urgent) tags.appendChild(el('span', 'tag tag--danger', '督办·紧急'));

    var title = el('h2', 'modal-title', issue.title);
    title.id = 'modalTitle';

    head.appendChild(tags);
    head.appendChild(title);
    head.appendChild(el('p', 'modal-id', '工单编号：' + issue.id));
    els.modalBody.appendChild(head);

    var meta = el('ul', 'modal-meta');
    meta.appendChild(metaItem('详细地点', issue.location));
    meta.appendChild(metaItem('上报人', issue.reporter || '匿名街坊'));
    meta.appendChild(metaItem('认领人', issue.claimer || '待认领'));
    meta.appendChild(metaItem('上报时间', fullTime(issue.createdAt)));
    meta.appendChild(metaItem('解决时间', issue.resolvedAt ? fullTime(issue.resolvedAt) : '暂未解决'));
    meta.appendChild(metaItem('邻里支持', (issue.supporters || 0) + ' 人'));
    els.modalBody.appendChild(meta);

    var photos = el('div', 'modal-photos');

    if (issue.beforePhoto || !issue.afterPhoto) {
      photos.appendChild(photoPanel('解决前 · 现场照片', issue.beforePhoto, false));
    }
    if (issue.afterPhoto) {
      photos.appendChild(photoPanel('解决后照片', issue.afterPhoto, true));
    }
    els.modalBody.appendChild(photos);

    var desc = el('div', 'modal-section');
    desc.appendChild(el('h3', '', '问题描述'));
    desc.appendChild(el('p', '', issue.description || '暂无描述'));
    els.modalBody.appendChild(desc);

    var comments = el('div', 'modal-section');
    comments.appendChild(el('h3', '', '邻里留言（' + (issue.comments || []).length + '）'));

    if ((issue.comments || []).length) {
      var list = el('ul', 'modal-comments');
      issue.comments.forEach(function (comment) {
        var li = el('li', 'modal-comment');
        var line = el('div', 'modal-comment-head');
        line.appendChild(el('strong', '', comment.author || '匿名街坊'));
        line.appendChild(el('span', '', comment.role || '居民'));
        line.appendChild(el('em', '', Data.formatTime(comment.createdAt)));
        li.appendChild(line);
        li.appendChild(el('p', '', comment.content || ''));
        list.appendChild(li);
      });
      comments.appendChild(list);
    } else {
      comments.appendChild(el('p', 'modal-comment-empty', '还没有留言'));
    }
    els.modalBody.appendChild(comments);

    var foot = el('div', 'modal-foot');
    var openLink = el('a', 'btn btn-primary btn-sm', '在详情页打开');
    openLink.href = 'detail.html?id=' + encodeURIComponent(issue.id);
    foot.appendChild(openLink);
    els.modalBody.appendChild(foot);

    els.modal.hidden = false;
    document.body.classList.add('modal-open');
    if (els.modalClose) els.modalClose.focus();
  }

  function closeModal() {
    if (!els.modal || els.modal.hidden) return;
    els.modal.hidden = true;
    document.body.classList.remove('modal-open');
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  function bindModal() {
    if (!els.modal) return;

    els.modal.addEventListener('click', function (event) {
      if (event.target.closest('[data-modal-close]') || event.target === els.modal) {
        closeModal();
      }
    });

    if (els.modalClose) els.modalClose.addEventListener('click', closeModal);

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeModal();
    });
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
    document.dispatchEvent(new CustomEvent('nuantong:data-changed'));
    showToast(next ? '已标记督办' : '已取消督办');
  }

  function bindTableActions() {
    els.tableBody.addEventListener('click', function (event) {
      var detailBtn = event.target.closest('[data-detail-id]');
      if (detailBtn) {
        var issue = Data.getIssueById(detailBtn.getAttribute('data-detail-id'));
        if (issue) openModal(issue);
        return;
      }

      var urgentBtn = event.target.closest('[data-urgent-id]');
      if (urgentBtn) toggleUrgent(urgentBtn.getAttribute('data-urgent-id'));
    });

    els.table.addEventListener('click', function (event) {
      var sortBtn = event.target.closest('[data-sort]');
      if (!sortBtn) return;

      var key = sortBtn.getAttribute('data-sort');
      if (state.sortKey === key) {
        state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
      } else {
        state.sortKey = key;
        state.sortDir = 'desc';
      }
      state.page = 1;
      renderTable();
    });

    if (els.pager) {
      els.pager.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-page]');
        if (!btn || btn.disabled) return;
        var page = Number(btn.getAttribute('data-page'));
        if (!page || page === state.page) return;
        state.page = page;
        renderTable();
      });
    }
  }

  /* ---------- 搜索 ---------- */

  function bindSearch() {
    if (!els.search) return;

    els.search.addEventListener('input', function () {
      state.keyword = els.search.value || '';
      state.page = 1;
      renderTable();
    });

    if (els.searchClear) {
      els.searchClear.addEventListener('click', function () {
        els.search.value = '';
        state.keyword = '';
        state.page = 1;
        renderTable();
        els.search.focus();
      });
    }
  }

  /* ---------- CSV 导出 ---------- */

  function csvCell(value) {
    var text = value === null || value === undefined ? '' : String(value);
    return '"' + text.replace(/"/g, '""') + '"';
  }

  function exportCsv() {
    var list = currentList();

    if (!list.length) {
      showToast('当前没有可导出的记录');
      return;
    }

    var header = ['工单编号', '标题', '分类', '状态', '紧急', '地点', '上报人', '认领人', '上报时间', '解决时间', '评论数', '支持数'];
    var lines = [header.map(csvCell).join(',')];

    list.forEach(function (issue) {
      lines.push([
        issue.id,
        issue.title,
        GROUP_LABEL[groupOf(issue)],
        (STATUS_META[issue.status] || STATUS_META.pending).text,
        issue.urgent ? '督办·紧急' : '普通',
        issue.location,
        issue.reporter,
        issue.claimer || '待认领',
        fullTime(issue.createdAt),
        fullTime(issue.resolvedAt),
        (issue.comments || []).length,
        issue.supporters || 0
      ].map(csvCell).join(','));
    });

    var csv = '\uFEFF' + lines.join('\r\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    var now = new Date();

    link.href = url;
    link.download = '暖邻通-问题数据-' + now.getFullYear() + pad2(now.getMonth() + 1) + pad2(now.getDate()) + '.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1200);

    showToast('已导出 ' + list.length + ' 条记录');
  }

  function bindExport() {
    if (!els.exportBtn) return;
    els.exportBtn.addEventListener('click', exportCsv);
  }

  /* ---------- 重置演示数据 ---------- */

  function bindReset() {
    if (!els.resetBtn) return;

    els.resetBtn.addEventListener('click', function () {
      var confirmed = window.confirm('将清除本地新增或修改的问题，恢复为 12 条初始示例数据，确定要重置吗？');
      if (!confirmed) return;

      Data.resetIssues();
      issues = Data.loadIssues();

      var stats = Data.getStats();
      renderStats(stats);
      renderDonut(stats);
      renderBars();
      renderTable();

      document.dispatchEvent(new CustomEvent('nuantong:data-changed'));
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
      state.page = 1;
      renderTable();
    });

    els.categoryFilters.addEventListener('click', function (event) {
      var chip = event.target.closest('button[data-category]');
      if (!chip) return;
      activateChip(els.categoryFilters, chip);
      state.category = chip.getAttribute('data-category');
      state.page = 1;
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
    bindSearch();
    bindExport();
    bindReset();
    bindModal();
    bindNav();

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
