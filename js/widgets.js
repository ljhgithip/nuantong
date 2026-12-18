/**
 * 暖邻通 · 全站通用组件
 * 职责：右上角「我要解决」快捷窗口、本地演示数据角标、热心市民榜
 * 说明：依赖 js/data.js，五个页面共用
 */
(function (global) {
  'use strict';

  var Data = global.NuanTongData;
  if (!Data) return;

  var AVATARS = ['🐼', '🐰', '🦊', '🐻', '🐯', '🐨', '🦉', '🐶', '🐱', '🐹'];

  function avatarOf(name) {
    var sum = 0;
    for (var i = 0; i < name.length; i++) sum += name.charCodeAt(i);
    return AVATARS[sum % AVATARS.length];
  }

  function statusText(status) {
    return Data.STATUS_TEXT[status] || '待认领';
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  /* ---------- 1. 我要解决：右下角快捷窗口 ---------- */

  function buildSolveWidget() {
    if (document.getElementById('solveFab')) return;

    var fab = el('button', 'solve-fab');
    fab.id = 'solveFab';
    fab.type = 'button';
    fab.setAttribute('aria-expanded', 'false');
    fab.setAttribute('aria-controls', 'solvePanel');
    fab.setAttribute('aria-label', '我要解决，查看待认领工单');
    fab.appendChild(el('span', 'solve-fab-icon', '🤝'));
    fab.appendChild(el('span', 'solve-fab-text', '我要解决'));
    var count = el('em', 'solve-fab-count', '0');
    fab.appendChild(count);

    var panel = el('div', 'solve-panel');
    panel.id = 'solvePanel';
    panel.hidden = true;

    var head = el('div', 'solve-panel-head');
    head.appendChild(el('h2', '', '待认领的工单'));
    var closeBtn = el('button', 'solve-close', '×');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '关闭我要解决窗口');
    head.appendChild(closeBtn);

    var sub = el('p', 'solve-panel-sub', '挑一件力所能及的事，帮邻居解决');
    var list = el('ul', 'solve-list');
    list.id = 'solveList';

    panel.appendChild(head);
    panel.appendChild(sub);
    panel.appendChild(list);

    document.body.appendChild(panel);
    document.body.appendChild(fab);

    function renderList() {
      var pending = Data.loadIssues()
        .filter(function (item) {
          return item.status === Data.STATUS.PENDING;
        })
        .sort(function (a, b) {
          if (!!b.urgent !== !!a.urgent) return b.urgent ? 1 : -1;
          return new Date(b.createdAt) - new Date(a.createdAt);
        });

      count.textContent = String(pending.length);
      count.hidden = pending.length === 0;
      list.innerHTML = '';

      if (!pending.length) {
        var empty = el('li', 'solve-empty');
        empty.appendChild(el('span', 'solve-empty-emoji', '🎉'));
        empty.appendChild(el('p', '', '暂无待认领工单，社区问题都有人接手啦'));
        list.appendChild(empty);
        return;
      }

      pending.forEach(function (item) {
        var li = el('li', 'solve-item' + (item.urgent ? ' is-urgent' : ''));

        var emoji = el('span', 'solve-item-emoji');
        emoji.setAttribute('aria-hidden', 'true');
        emoji.textContent = (item.beforePhoto && item.beforePhoto.emoji) || '📷';

        var main = el('div', 'solve-item-main');
        var title = el('strong', 'solve-item-title', item.title);
        var meta = el('span', 'solve-item-meta');
        meta.textContent = (item.category || '其它') + ' · ' + (item.location || '地点待补充');
        main.appendChild(title);
        main.appendChild(meta);

        var link = el('a', 'solve-item-link', '去认领');
        link.href = 'detail.html?id=' + encodeURIComponent(item.id);

        if (item.urgent) {
          var flag = el('span', 'tag tag--danger solve-item-flag', '督办·紧急');
          main.appendChild(flag);
        }

        li.appendChild(emoji);
        li.appendChild(main);
        li.appendChild(link);
        list.appendChild(li);
      });
    }

    function openPanel() {
      renderList();
      panel.hidden = false;
      fab.setAttribute('aria-expanded', 'true');
      fab.classList.add('is-open');
    }

    function closePanel() {
      panel.hidden = true;
      fab.setAttribute('aria-expanded', 'false');
      fab.classList.remove('is-open');
    }

    fab.addEventListener('click', function () {
      if (panel.hidden) openPanel();
      else closePanel();
    });

    closeBtn.addEventListener('click', closePanel);

    document.addEventListener('click', function (event) {
      if (panel.hidden) return;
      if (event.target.closest('#solvePanel') || event.target.closest('#solveFab')) return;
      closePanel();
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closePanel();
    });

    renderList();
    return renderList;
  }

  /* ---------- 2. 本地演示数据角标 ---------- */

  function buildDemoNote() {
    if (document.querySelector('.demo-note')) return;
    var note = el('div', 'demo-note', '⚠ 当前为本地模拟演示数据');
    note.setAttribute('role', 'note');
    document.body.appendChild(note);
  }

  /* ---------- 3. 热心市民榜 ---------- */

  function buildRanking() {
    var map = {};

    function touch(name) {
      if (!name) return null;
      if (!map[name]) {
        map[name] = { name: name, likes: 0, resolved: 0, reports: 0, claims: 0 };
      }
      return map[name];
    }

    Data.loadIssues().forEach(function (item) {
      var reporter = touch(item.reporter);
      if (reporter) {
        reporter.likes += Number(item.supporters) || 0;
        reporter.reports++;
      }
      if (item.claimer) {
        var claimer = touch(item.claimer);
        if (claimer !== reporter) claimer.likes += Number(item.supporters) || 0;
        claimer.claims++;
        if (item.status === Data.STATUS.RESOLVED) claimer.resolved++;
      }
    });

    return Object.keys(map)
      .map(function (name) {
        var row = map[name];
        row.score = row.likes + row.resolved * 10;
        return row;
      })
      .sort(function (a, b) {
        return b.score - a.score || b.likes - a.likes || a.name.localeCompare(b.name, 'zh');
      })
      .slice(0, 3);
  }

  function renderHonorBoards() {
    var boards = document.querySelectorAll('[data-honor-board]');
    if (!boards.length) return;

    var ranking = buildRanking();

    Array.prototype.forEach.call(boards, function (board) {
      board.innerHTML = '';

      if (!ranking.length) {
        var empty = el('li', 'honor-empty', '暂无上榜邻居，等你来上榜');
        board.appendChild(empty);
        return;
      }

      ranking.forEach(function (row, index) {
        var li = el('li', 'honor-item honor-item--' + (index + 1));

        var ribbon = el('span', 'honor-rank', String(index + 1));
        ribbon.setAttribute('aria-label', '第 ' + (index + 1) + ' 名');

        var avatar = el('span', 'honor-avatar', avatarOf(row.name));
        avatar.setAttribute('aria-hidden', 'true');

        var main = el('span', 'honor-main');
        main.appendChild(el('strong', 'honor-name', row.name));
        main.appendChild(
          el('small', 'honor-sub', '获赞 ' + row.likes + ' · 解决 ' + row.resolved + ' 件')
        );

        var score = el('span', 'honor-score');
        score.appendChild(el('strong', '', String(row.score)));
        score.appendChild(el('small', '', '贡献值'));

        li.appendChild(ribbon);
        li.appendChild(avatar);
        li.appendChild(main);
        li.appendChild(score);
        board.appendChild(li);
      });
    });
  }

  /* ---------- 启动 ---------- */

  function init() {
    buildDemoNote();
    var refresh = buildSolveWidget();
    renderHonorBoards();

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) return;
      if (refresh) refresh();
      renderHonorBoards();
    });

    global.addEventListener('pageshow', function () {
      if (refresh) refresh();
      renderHonorBoards();
    });

    global.addEventListener('storage', function (event) {
      if (event.key && event.key.indexOf('nuantong.issues') !== 0) return;
      if (refresh) refresh();
      renderHonorBoards();
    });

    document.addEventListener('nuantong:data-changed', function () {
      if (refresh) refresh();
      renderHonorBoards();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
