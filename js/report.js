/**
 * 暖邻通 · 我要上报页逻辑
 * 职责：表单校验、照片读取与预览、写入本地数据、提交后跳转问题广场
 */
(function () {
  'use strict';

  var Data = window.NuanTongData;
  if (!Data) {
    console.error('[暖邻通] 数据层未加载，请检查 js/data.js');
    return;
  }

  var STORAGE_KEY = 'nuantong.issues.v1'; // 与 data.js 中的键名保持一致，仅用于校验是否真正落盘
  var MAX_PHOTOS = 6;
  var MAX_SIZE = 5 * 1024 * 1024;

  var photos = []; // 已选照片的 base64 字符串
  var toastTimer = null;
  var submitting = false;

  var els = {
    form: document.getElementById('reportForm'),
    title: document.getElementById('issueTitle'),
    categoryGroup: document.getElementById('categoryGroup'),
    location: document.getElementById('issueLocation'),
    desc: document.getElementById('issueDesc'),
    reporter: document.getElementById('reporterName'),
    photoInput: document.getElementById('photoInput'),
    cameraInput: document.getElementById('cameraInput'),
    photoField: document.getElementById('photoField'),
    photoGrid: document.getElementById('photoGrid'),
    photoError: document.getElementById('photoError'),
    descCount: document.getElementById('descCount'),
    submitBtn: document.getElementById('submitBtn'),
    navToggle: document.getElementById('navToggle'),
    navMenu: document.getElementById('navMenu'),
    toast: document.getElementById('toast')
  };

  /* ---------- 通用提示 ---------- */

  function showToast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove('is-show');
    }, 2400);
  }

  function setFieldError(node, hasError) {
    var field = node && node.closest('.field');
    if (field) field.classList.toggle('has-error', hasError);
  }

  function clearAllErrors() {
    Array.prototype.forEach.call(els.form.querySelectorAll('.field'), function (field) {
      field.classList.remove('has-error');
    });
    els.photoError.textContent = '';
  }

  function setPhotoError(message) {
    els.photoError.textContent = message || '';
    els.photoField.classList.toggle('has-error', !!message);
  }

  /* ---------- 照片 ---------- */

  function readAsDataURL(file) {
    return new Promise(function (resolve) {
      var reader = new FileReader();
      reader.onload = function () {
        resolve(typeof reader.result === 'string' ? reader.result : null);
      };
      reader.onerror = function () {
        resolve(null);
      };
      reader.readAsDataURL(file);
    });
  }

  function renderPhotos() {
    els.photoGrid.innerHTML = '';
    els.photoGrid.hidden = photos.length === 0;

    photos.forEach(function (src, index) {
      var item = document.createElement('div');
      item.className = 'photo-item';

      var img = document.createElement('img');
      img.src = src;
      img.alt = '现场照片 ' + (index + 1);

      var removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'photo-remove';
      removeBtn.setAttribute('aria-label', '删除第 ' + (index + 1) + ' 张照片');
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', function () {
        photos.splice(index, 1);
        setPhotoError('');
        renderPhotos();
      });

      item.appendChild(img);
      item.appendChild(removeBtn);
      els.photoGrid.appendChild(item);
    });
  }

  function handleFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;

    var room = MAX_PHOTOS - photos.length;
    if (room <= 0) {
      setPhotoError('最多上传 ' + MAX_PHOTOS + ' 张照片，可先删除后再添加');
      return;
    }

    var accepted = [];
    var messages = [];

    files.forEach(function (file) {
      if (!/^image\//.test(file.type)) {
        messages.push('仅支持图片文件');
        return;
      }
      if (file.size > MAX_SIZE) {
        messages.push('「' + file.name + '」超过 5MB，请压缩后再上传');
        return;
      }
      if (accepted.length >= room) {
        messages.push('最多上传 ' + MAX_PHOTOS + ' 张照片，多余的已忽略');
        return;
      }
      accepted.push(file);
    });

    if (!accepted.length) {
      setPhotoError(messages[0] || '没有可用的照片');
      return;
    }

    Promise.all(accepted.map(readAsDataURL)).then(function (results) {
      var readFailed = false;
      results.forEach(function (result) {
        if (result) photos.push(result);
        else readFailed = true;
      });

      renderPhotos();

      if (readFailed) {
        setPhotoError('部分照片读取失败，请重新选择');
      } else if (messages.length) {
        setPhotoError(messages[0]);
      } else {
        setPhotoError('');
      }
    });
  }

  /* ---------- 校验与提交 ---------- */

  function validateForm() {
    var titleValue = els.title.value.trim();
    var locationValue = els.location.value.trim();
    var descValue = els.desc.value.trim();
    var categoryInput = document.querySelector('input[name="category"]:checked');

    var checks = [
      { node: els.title, ok: titleValue.length > 0 },
      { node: els.categoryGroup, ok: !!categoryInput },
      { node: els.location, ok: locationValue.length > 0 },
      { node: els.desc, ok: descValue.length > 0 }
    ];

    checks.forEach(function (item) {
      setFieldError(item.node, !item.ok);
    });

    var firstInvalid = checks.filter(function (item) {
      return !item.ok;
    })[0];

    if (firstInvalid) {
      if (firstInvalid.node === els.categoryGroup) {
        var firstRadio = els.categoryGroup.querySelector('input');
        if (firstRadio) firstRadio.focus();
      } else {
        firstInvalid.node.focus();
      }
      showToast('请先补全标红的必填项');
      return null;
    }

    return {
      title: titleValue,
      category: categoryInput.value,
      location: locationValue,
      description: descValue,
      reporter: els.reporter.value.trim() || '热心市民'
    };
  }

  /** 确认真实写入了 localStorage，避免内存兜底掩盖保存失败 */
  function isPersisted(id) {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      var list = JSON.parse(raw);
      return Array.isArray(list) && list.some(function (item) {
        return item.id === id;
      });
    } catch (err) {
      return false;
    }
  }

  function resetForm() {
    els.form.reset();
    photos = [];
    renderPhotos();
    els.descCount.textContent = '0 / 300';
    clearAllErrors();
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setPhotoError('');

    var values = validateForm();
    if (!values) return;

    // 沿用 data.js 中现有问题的字段结构，图片放在 beforePhoto.photos 中
    var payload = {
      title: values.title,
      category: values.category,
      location: values.location,
      description: values.description,
      reporter: values.reporter,
      beforePhoto: photos.length
        ? { emoji: '📷', tone: 'warn', label: '现场照片', photos: photos.slice() }
        : null
    };

    var issue = null;
    try {
      issue = Data.addIssue(payload);
    } catch (err) {
      console.error('[暖邻通] 上报保存异常', err);
      setPhotoError('保存失败：' + (err && err.message ? err.message : '未知错误'));
      showToast('保存失败，请稍后重试');
      return;
    }

    if (!issue || !isPersisted(issue.id)) {
      setPhotoError('保存失败：浏览器本地存储空间不足或被禁用，请清理空间后重试');
      showToast('保存失败，请稍后重试');
      return;
    }

    submitting = true;
    els.submitBtn.disabled = true;

    showToast('上报成功，感谢你让社区更美好！');
    resetForm();

    window.setTimeout(function () {
      window.location.href = 'page-square.html';
    }, 1100);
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

  /* ---------- 事件绑定 ---------- */

  function bindForm() {
    els.form.addEventListener('submit', handleSubmit);

    [els.title, els.location, els.desc].forEach(function (input) {
      input.addEventListener('input', function () {
        setFieldError(input, false);
      });
    });

    els.categoryGroup.addEventListener('change', function () {
      setFieldError(els.categoryGroup, false);
    });

    els.desc.addEventListener('input', function () {
      els.descCount.textContent = els.desc.value.length + ' / 300';
    });

    els.photoInput.addEventListener('change', function () {
      handleFiles(els.photoInput.files);
      els.photoInput.value = '';
    });

    els.cameraInput.addEventListener('change', function () {
      handleFiles(els.cameraInput.files);
      els.cameraInput.value = '';
    });
  }

  /* ---------- 启动 ---------- */

  function init() {
    Data.init();
    bindForm();
    bindNav();
    bindSoonLinks();
    renderPhotos();

    var yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    console.log('[暖邻通] 我要上报页已就绪');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
