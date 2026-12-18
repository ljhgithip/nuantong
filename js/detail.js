/**
 * 暖邻通 · 问题详情页逻辑
 * 职责：按 URL id 读取问题、渲染照片/信息/时间线、认领与完成、点赞支持、评论
 */
(function () {
  'use strict';

  var Data = window.NuanTongData;
  if (!Data) {
    console.error('[暖邻通] 数据层未加载，请检查 js/data.js');
    return;
  }

  var MAX_SIZE = 5 * 1024 * 1024;

  var GROUP_LABEL = {
    road: '道路通行',
    facility: '设施损坏',
    clean: '环境卫生',
    light: '照明',
    other: '其它'
  };

  var STATUS_META = {
    pending: { text: '待认领', cls: 'tag--pending' },
    claimed: { text: '处理中', cls: 'tag--claimed' },
    resolved: { text: '已解决', cls: 'tag--resolved' }
  };

  var issue = null;
  var toastTimer = null;

  var els = {
    layout: document.getElementById('detailLayout'),
    notFound: document.getElementById('notFound'),
    photoCompare: document.getElementById('photoCompare'),
    tags: document.getElementById('detailTags'),
    title: document.getElementById('detailTitle'),
    meta: document.getElementById('detailMeta'),
    desc: document.getElementById('detailDesc'),
    timeline: document.getElementById('timeline'),
    supportCount: document.getElementById('supportCount'),
    supportBtn: document.getElementById('supportBtn'),
    actionArea: document.getElementById('actionArea'),
    afterPhotoInput: document.getElementById('afterPhotoInput'),
    commentList: document.getElementById('commentList'),
    commentEmpty: document.getElementById('commentEmpty'),
    commentCount: document.getElementById('commentCount'),
    commentForm: document.getElementById('commentForm'),
    commentInput: document.getElementById('commentInput'),
    navToggle: document.getElementById('navToggle'),
    navMenu: document.getElementById('navMenu'),
    toast: document.getElementById('toast')
  };

  /* ---------- 通用 ---------- */

  function showToast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove('is-show');
    }, 2400);
  }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  /** 与问题广场一致的分组展示逻辑（不修改原始数据） */
  function groupOf(item) {
    var text = (item.category || '') + ' ' + (item.title || '');
    if (/照明|路灯|灯光|灯不亮/.test(text)) return 'light';
    if (/占道|外摆|通行|道路|路面|井盖|违停/.test(text)) return 'road';
    if (/环境|卫生|垃圾|脏乱|杂物|异味/.test(text)) return 'clean';
    if (/设施|损坏|破损|长椅|座椅|器材/.test(text)) return 'facility';
    return 'other';
  }

  /* ---------- 照片 ---------- */

  function photoTiles(photo, toneClass) {
    var wall = document.createElement('div');
    wall.className = 'photo-wall';

    var photos = photo && Array.isArray(photo.photos)
      ? photo.photos.filter(function (src) { return !!src; })
      : [];

    if (photos.length) {
      photos.forEach(function (src, index) {
        var tile = document.createElement('div');
        tile.className = 'photo-tile ' + toneClass;
        var img = document.createElement('img');
        img.src = src;
        img.alt = (photo.label || '问题照片') + ' ' + (index + 1);
        tile.appendChild(img);
        wall.appendChild(tile);
      });
    } else {
      var emojiTile = document.createElement('div');
      emojiTile.className = 'photo-tile photo-tile--emoji ' + toneClass;
      emojiTile.textContent = (photo && photo.emoji) || '📷';
      wall.appendChild(emojiTile);
    }

    return wall;
  }

  function photoPanel(photo, caption, isAfter) {
    var figure = document.createElement('figure');
    figure.className = 'compare-panel' + (isAfter ? ' is-after' : '');
    figure.appendChild(photoTiles(photo, isAfter ? 'tone-good' : 'tone-warn'));

    var figcaption = document.createElement('figcaption');
    figcaption.textContent = caption;
    figure.appendChild(figcaption);

    return figure;
  }

  function renderPhotos(item) {
    var before = item.beforePhoto || null;
    var after = item.afterPhoto || null;

    els.photoCompare.innerHTML = '';
    els.photoCompare.classList.toggle('has-after', !!after);

    if (before || !after) {
      els.photoCompare.appendChild(
        photoPanel(before, before ? '解决前 · 现场照片' : '暂无现场照片', false)
      );
    }
    if (after) {
      els.photoCompare.appendChild(photoPanel(after, '解决后照片', true));
    }
  }

  /* ---------- 基础信息 ---------- */

  function renderTags(item) {
    var statusMeta = STATUS_META[item.status] || STATUS_META.pending;

    els.tags.innerHTML = '';
    var catTag = document.createElement('span');
    catTag.className = 'tag tag--cat';
    catTag.textContent = GROUP_LABEL[groupOf(item)];

    var statusTag = document.createElement('span');
    statusTag.className = 'tag ' + statusMeta.cls;
    statusTag.textContent = statusMeta.text;

    els.tags.appendChild(catTag);
    els.tags.appendChild(statusTag);

    if (item.urgent) {
      var urgentTag = document.createElement('span');
      urgentTag.className = 'tag tag--urgent';
      urgentTag.textContent = '督办中';
      els.tags.appendChild(urgentTag);
    }
  }

  function renderMeta(item) {
    var commentCount = (item.comments || []).length;
    var rows = [
      ['📍', item.location || '地点未填写'],
      ['🕘', Data.formatTime(item.createdAt)],
      ['👤', item.reporter || '匿名街坊'],
      ['💬', commentCount + ' 条留言']
    ];

    els.meta.innerHTML = '';
    rows.forEach(function (row) {
      var li = document.createElement('li');
      li.className = 'detail-meta-item';
      var icon = document.createElement('span');
      icon.className = 'meta-icon';
      icon.textContent = row[0];
      var text = document.createElement('span');
      text.className = 'meta-text';
      text.textContent = row[1];
      li.appendChild(icon);
      li.appendChild(text);
      els.meta.appendChild(li);
    });
  }

  /* ---------- 时间线 ---------- */

  function renderTimeline(item) {
    var order = { pending: 0, claimed: 1, resolved: 2 };
    var currentIndex = order[item.status] != null ? order[item.status] : 0;
    var resolvedText = item.resolvedAt ? Data.formatTime(item.resolvedAt) : '';

    var steps = [
      {
        key: 'pending',
        title: '待认领',
        desc: '问题已发布，等待热心街坊或工人认领',
        time: Data.formatTime(item.createdAt)
      },
      {
        key: 'claimed',
        title: '处理中',
        desc: item.claimer ? item.claimer + ' 已认领，正在处理' : '已有人认领，正在现场处理',
        time: ''
      },
      {
        key: 'resolved',
        title: '已解决',
        desc: item.status === 'resolved' ? '问题已处理完成' : '处理完成后上传解决照片',
        time: resolvedText
      }
    ];

    els.timeline.innerHTML = '';

    steps.forEach(function (step, index) {
      var li = document.createElement('li');
      li.className = 'timeline-step step-' + step.key;
      if (index < currentIndex) li.classList.add('is-done');
      if (index === currentIndex) li.classList.add('is-current');

      var dot = document.createElement('span');
      dot.className = 'timeline-dot';

      var body = document.createElement('div');
      body.className = 'timeline-body';

      var title = document.createElement('strong');
      title.textContent = step.title;
      body.appendChild(title);

      var desc = document.createElement('small');
      desc.textContent = step.time ? step.desc + ' · ' + step.time : step.desc;
      body.appendChild(desc);

      li.appendChild(dot);
      li.appendChild(body);
      els.timeline.appendChild(li);
    });
  }

  /* ---------- 操作区 ---------- */

  function renderActions(item) {
    if (item.status === Data.STATUS.RESOLVED) {
      els.actionArea.innerHTML =
        '<div class="resolved-badge">✅ 已解决</div>' +
        (item.resolvedAt
          ? '<p class="action-note">解决于 ' + escapeHtml(Data.formatTime(item.resolvedAt)) + '</p>'
          : '<p class="action-note">感谢每一位参与者</p>');
      return;
    }

    if (item.status === Data.STATUS.CLAIMED) {
      els.actionArea.innerHTML =
        '<p class="action-note">' +
          (item.claimer ? escapeHtml(item.claimer) + ' 正在处理' : '问题正在处理中') +
        '</p>' +
        '<button class="btn btn-primary btn-block" id="resolvePhotoBtn" type="button">上传解决照片并完成</button>' +
        '<button class="btn-link" id="resolveDirectBtn" type="button">无需照片，直接标记完成</button>';
      return;
    }

    els.actionArea.innerHTML =
      '<p class="action-note">认领后请尽快到现场处理，完成后上传解决照片。</p>' +
      '<button class="btn btn-primary btn-block" id="claimBtn" type="button">我来认领</button>';
  }

  function claimIssue() {
    var updated = Data.updateIssue(issue.id, {
      status: Data.STATUS.CLAIMED,
      claimer: '热心街坊'
    });

    if (!updated) {
      showToast('认领失败，请稍后重试');
      return;
    }

    issue = updated;
    renderAll();
    showToast('认领成功，感谢你搭把手！');
  }

  function completeIssue(dataUrl) {
    var patch = {
      status: Data.STATUS.RESOLVED,
      resolvedAt: new Date().toISOString()
    };

    if (dataUrl) {
      patch.afterPhoto = {
        emoji: '📷',
        tone: 'good',
        label: '解决后',
        photos: [dataUrl]
      };
    }

    var updated = Data.updateIssue(issue.id, patch);
    if (!updated) {
      showToast('操作失败，请稍后重试');
      return;
    }

    issue = updated;
    renderAll();
    showToast('问题已标记为已解决，感谢你的付出！');

    if (els.photoCompare && els.photoCompare.scrollIntoView) {
      els.photoCompare.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function supportIssue() {
    var current = Data.getIssueById(issue.id);
    if (!current) {
      showToast('支持失败，问题不存在');
      return;
    }

    var next = (Number(current.supporters) || 0) + 1;
    var updated = Data.updateIssue(issue.id, { supporters: next });

    if (!updated) {
      showToast('支持失败，请稍后重试');
      return;
    }

    issue = updated;
    els.supportCount.textContent = String(next);
    showToast('感谢你的支持！');
  }

  /* ---------- 评论 ---------- */

  function renderComments(item) {
    var list = item.comments || [];

    els.commentList.innerHTML = '';
    els.commentCount.textContent = String(list.length);
    els.commentEmpty.classList.toggle('is-show', list.length === 0);

    list.forEach(function (comment) {
      var li = document.createElement('li');
      li.className = 'comment-item';

      var avatar = document.createElement('span');
      avatar.className = 'comment-avatar';
      avatar.textContent = (comment.author || '邻').charAt(0);

      var main = document.createElement('div');
      main.className = 'comment-main';

      var top = document.createElement('div');
      top.className = 'comment-top';

      var author = document.createElement('span');
      author.className = 'comment-author';
      author.textContent = comment.author || '匿名街坊';

      var role = document.createElement('span');
      role.className = 'comment-role';
      role.textContent = comment.role || '居民';

      var time = document.createElement('span');
      time.className = 'comment-time';
      time.textContent = Data.formatTime(comment.createdAt);

      var text = document.createElement('p');
      text.className = 'comment-text';
      text.textContent = comment.content || '';

      top.appendChild(author);
      top.appendChild(role);
      top.appendChild(time);

      main.appendChild(top);
      main.appendChild(text);

      li.appendChild(avatar);
      li.appendChild(main);
      els.commentList.appendChild(li);
    });
  }

  function submitComment(event) {
    event.preventDefault();

    var content = els.commentInput.value.trim();
    if (!content) {
      showToast('先写点内容再发表吧');
      els.commentInput.focus();
      return;
    }

    var updated = Data.addComment(issue.id, {
      author: '热心街坊',
      role: '居民',
      content: content
    });

    if (!updated) {
      showToast('留言失败，请稍后重试');
      return;
    }

    issue = updated;
    els.commentInput.value = '';
    renderComments(issue);
    renderMeta(issue);
    showToast('留言已发布');
  }

  /* ---------- 渲染总入口 ---------- */

  function renderAll() {
    renderPhotos(issue);
    renderTags(issue);
    els.title.textContent = issue.title;
    renderMeta(issue);
    els.desc.textContent = issue.description || '暂无更多描述';
    renderTimeline(issue);
    els.supportCount.textContent = String(Number(issue.supporters) || 0);
    renderActions(issue);
    renderComments(issue);
    document.title = issue.title + ' · 暖邻通';
  }

  /* ---------- 事件 ---------- */

  function bindActions() {
    els.actionArea.addEventListener('click', function (event) {
      if (event.target.closest('#claimBtn')) {
        claimIssue();
        return;
      }
      if (event.target.closest('#resolvePhotoBtn')) {
        els.afterPhotoInput.click();
        return;
      }
      if (event.target.closest('#resolveDirectBtn')) {
        completeIssue(null);
      }
    });

    els.afterPhotoInput.addEventListener('change', function () {
      var file = els.afterPhotoInput.files && els.afterPhotoInput.files[0];
      els.afterPhotoInput.value = '';
      if (!file) return;

      if (!/^image\//.test(file.type)) {
        showToast('请选择图片文件');
        return;
      }
      if (file.size > MAX_SIZE) {
        showToast('照片超过 5MB，请压缩后再上传');
        return;
      }

      var reader = new FileReader();
      reader.onload = function () {
        if (typeof reader.result === 'string') {
          completeIssue(reader.result);
        } else {
          showToast('照片读取失败，请重新选择');
        }
      };
      reader.onerror = function () {
        showToast('照片读取失败，请重新选择');
      };
      reader.readAsDataURL(file);
    });

    els.supportBtn.addEventListener('click', supportIssue);
    els.commentForm.addEventListener('submit', submitComment);
  }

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
    Data.init();

    var id = new URLSearchParams(window.location.search).get('id');
    issue = id ? Data.getIssueById(id) : null;

    bindNav();
    bindSoonLinks();
    bindActions();

    var yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    if (!issue) {
      els.layout.hidden = true;
      els.notFound.hidden = false;
      document.title = '问题不存在 · 暖邻通';
      console.warn('[暖邻通] 未找到问题：', id);
      return;
    }

    els.layout.hidden = false;
    renderAll();
    console.log('[暖邻通] 问题详情已就绪：', issue.id, issue.status);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
