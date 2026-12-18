/**
 * 暖邻通 · 数据层
 * 职责：预置示例问题数据、本地存储读写、状态统计
 * 说明：纯前端实现，数据保存在浏览器 localStorage，无后端依赖
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'nuantong.issues.v1';

  var STATUS = {
    PENDING: 'pending',
    CLAIMED: 'claimed',
    RESOLVED: 'resolved'
  };

  var STATUS_TEXT = {
    pending: '待认领',
    claimed: '处理中',
    resolved: '已解决'
  };

  var CATEGORIES = ['占道经营', '设施损坏', '环境卫生', '安全隐患', '其他'];

  /* ---------- 工具 ---------- */

  function pad(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function daysAgo(days, hour, minute) {
    var d = new Date();
    d.setDate(d.getDate() - days);
    d.setHours(typeof hour === 'number' ? hour : 9, minute || 0, 0, 0);
    return d.toISOString();
  }

  /* ---------- 示例数据 ---------- */

  function buildSeedIssues() {
    return [
      {
        id: 'NT-20251212-0001',
        title: '建设路 12 号小区南门，共享单车压住整条盲道',
        category: '道路通行',
        location: '建设路 12 号小区南门 · 东侧人行道',
        description: '早高峰时二十多辆共享单车横着停满盲道，推婴儿车和坐轮椅的街坊只能下到机动车道绕行，路口车流急，看着很危险。',
        status: STATUS.RESOLVED,
        reporter: '陈阿姨',
        claimer: '单车运维 · 阿峰',
        createdAt: daysAgo(6, 8, 40),
        resolvedAt: daysAgo(5, 15, 20),
        beforePhoto: { emoji: '🛵', tone: 'warn', label: '单车挤占人行道' },
        afterPhoto: { emoji: '🌿', tone: 'good', label: '清空后恢复通行' },
        supporters: 32,
        comments: [
          {
            id: 'c-0001-1',
            author: '街坊老李',
            role: '居民',
            content: '这段路终于能推车过去了，谢谢上门的师傅！',
            createdAt: daysAgo(5, 16, 10)
          },
          {
            id: 'c-0001-2',
            author: '阿峰',
            role: '热心人',
            content: '已经和平台沟通，以后每天早上八点前来清一次。',
            createdAt: daysAgo(5, 17, 45)
          }
        ]
      },
      {
        id: 'NT-20251213-0002',
        title: '育才路 3 号院东侧路灯连续三晚不亮',
        category: '照明',
        location: '育才路 3 号院东侧 · 沿街步道',
        description: '从上周六起这一段四盏路灯全灭，晚上七点后整条路黑漆漆的，老人遛弯、孩子下晚自习都得摸黑走，已经有人在这儿崴了脚。',
        status: STATUS.CLAIMED,
        reporter: '王先生',
        claimer: '市政维修 · 刘师傅',
        createdAt: daysAgo(3, 19, 5),
        resolvedAt: null,
        beforePhoto: { emoji: '🌑', tone: 'warn', label: '夜间步道无照明' },
        afterPhoto: null,
        supporters: 18,
        comments: [
          {
            id: 'c-0002-1',
            author: '刘师傅',
            role: '工人',
            content: '已到现场排查，是线路接触不良，明天带配件来换。',
            createdAt: daysAgo(2, 10, 30)
          }
        ]
      },
      {
        id: 'NT-20251214-0003',
        title: '文化广场儿童游乐区旁垃圾桶满溢，厨余汤水流到地面',
        category: '环境卫生',
        location: '文化广场东侧 · 儿童游乐区入口',
        description: '垃圾桶两天没清运，垃圾堆到桶外，厨余汤水流到地砖上，太阳一晒味道很大，家长都不敢带孩子靠近玩。',
        status: STATUS.RESOLVED,
        reporter: '小林',
        claimer: '环卫班组 · 张姐',
        createdAt: daysAgo(4, 11, 15),
        resolvedAt: daysAgo(4, 16, 50),
        beforePhoto: { emoji: '🗑️', tone: 'warn', label: '垃圾外溢' },
        afterPhoto: { emoji: '✨', tone: 'good', label: '清运并冲洗地面' },
        supporters: 11,
        comments: [
          {
            id: 'c-0003-1',
            author: '张姐',
            role: '工人',
            content: '已清运两桶并冲洗地面，后面会增加到每天两次。',
            createdAt: daysAgo(4, 17, 5)
          }
        ]
      },
      {
        id: 'NT-20251216-0004',
        title: '滨河公园健身区太空漫步机扶手松动，底座少了一颗螺丝',
        category: '设施损坏',
        location: '滨河公园北门 · 健身器材区',
        description: '太空漫步机右侧扶手晃得厉害，底座螺丝已经掉了一颗，早上晨练的老人还在照常使用，担心哪天扶手整个脱开摔到人。',
        status: STATUS.PENDING,
        reporter: '赵师傅',
        claimer: null,
        createdAt: daysAgo(1, 7, 55),
        resolvedAt: null,
        beforePhoto: { emoji: '🛠️', tone: 'warn', label: '扶手松动、缺螺丝' },
        afterPhoto: null,
        supporters: 7,
        comments: []
      },
      {
        id: 'NT-20251216-0005',
        title: '沿河路 46 号水果店货架外摆，整段盲道被占',
        category: '道路通行',
        location: '沿河路 46 号 · 沿街商铺门前',
        description: '水果摊把三排货架摆上人行道，遮阳棚也支到盲道上方，视障街坊走到这里只能下台阶绕行，雨天更危险。',
        status: STATUS.CLAIMED,
        reporter: '周女士',
        claimer: '社区网格员 · 小何',
        createdAt: daysAgo(2, 14, 20),
        resolvedAt: null,
        beforePhoto: { emoji: '🍉', tone: 'warn', label: '货架压住盲道' },
        afterPhoto: null,
        supporters: 14,
        comments: [
          {
            id: 'c-0005-1',
            author: '小何',
            role: '热心人',
            content: '已和店主沟通，明天开始货架往里收，留出盲道。',
            createdAt: daysAgo(1, 9, 10)
          }
        ]
      },
      {
        id: 'NT-20251215-0006',
        title: '幸福里小区北门广场舞音响噪声，晚九点后仍不停',
        category: '其它',
        location: '幸福里小区北门 · 社区小广场',
        description: '每天晚上八点到十点，广场舞音响音量很大，靠北门的两栋楼关着窗也能听见。家里有备考的孩子和上夜班的邻居，希望能协调音量或结束时间。',
        status: STATUS.PENDING,
        reporter: '何先生',
        claimer: null,
        createdAt: daysAgo(2, 10, 5),
        resolvedAt: null,
        beforePhoto: { emoji: '🔊', tone: 'warn', label: '晚间音响噪声' },
        afterPhoto: null,
        supporters: 9,
        comments: [
          {
            id: 'c-0006-1',
            author: '楼下住户',
            role: '居民',
            content: '孩子下周模拟考，实在熬不住，希望舞队能早点收。',
            createdAt: daysAgo(1, 21, 10)
          }
        ]
      }
    ];
  }

  /* ---------- 本地存储读写 ---------- */

  var storageOK = (function () {
    try {
      var key = '__nuantong_test__';
      global.localStorage.setItem(key, '1');
      global.localStorage.removeItem(key);
      return true;
    } catch (e) {
      return false;
    }
  })();

  var memoryStore = null; // 存储不可用时的内存兜底

  function readRaw() {
    if (!storageOK) return memoryStore;
    try {
      return global.localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      return null;
    }
  }

  function writeRaw(text) {
    if (!storageOK) {
      memoryStore = text;
      return false;
    }
    try {
      global.localStorage.setItem(STORAGE_KEY, text);
      return true;
    } catch (e) {
      console.warn('[暖邻通] 本地存储写入失败，已切换为内存模式', e);
      storageOK = false;
      memoryStore = text;
      return false;
    }
  }

  function loadIssues() {
    var raw = readRaw();
    if (!raw) return [];
    try {
      var list = JSON.parse(raw);
      return Array.isArray(list) ? list : [];
    } catch (e) {
      console.warn('[暖邻通] 本地数据解析失败，已忽略', e);
      return [];
    }
  }

  function saveIssues(list) {
    writeRaw(JSON.stringify(list));
    return list;
  }

  function resetIssues() {
    return saveIssues(buildSeedIssues());
  }

  /** 首次打开时写入示例数据；清空后不会自动回填 */
  function init() {
    if (readRaw() === null) return resetIssues();
    return loadIssues();
  }

  /* ---------- 业务操作 ---------- */

  function createId() {
    var now = new Date();
    var stamp = '' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate());
    return 'NT-' + stamp + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  }

  function addIssue(input) {
    var list = loadIssues();
    var issue = {
      id: createId(),
      title: (input && input.title) || '未命名问题',
      category: (input && input.category) || '其他',
      location: (input && input.location) || '',
      description: (input && input.description) || '',
      status: STATUS.PENDING,
      reporter: (input && input.reporter) || '匿名街坊',
      claimer: null,
      createdAt: new Date().toISOString(),
      resolvedAt: null,
      beforePhoto: (input && input.beforePhoto) || null,
      afterPhoto: null,
      supporters: 0,
      comments: []
    };
    list.unshift(issue);
    saveIssues(list);
    return issue;
  }

  function updateIssue(id, patch) {
    var list = loadIssues();
    var target = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        target = list[i];
        break;
      }
    }
    if (!target) return null;
    Object.keys(patch || {}).forEach(function (key) {
      target[key] = patch[key];
    });
    saveIssues(list);
    return target;
  }

  function getIssueById(id) {
    var list = loadIssues();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function addComment(id, comment) {
    var issue = getIssueById(id);
    if (!issue) return null;
    if (!Array.isArray(issue.comments)) issue.comments = [];
    issue.comments.push({
      id: 'c-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
      author: (comment && comment.author) || '匿名街坊',
      role: (comment && comment.role) || '居民',
      content: (comment && comment.content) || '',
      createdAt: new Date().toISOString()
    });
    var list = loadIssues().map(function (it) {
      return it.id === id ? issue : it;
    });
    saveIssues(list);
    return issue;
  }

  /** 首页与后续页面共用的统计口径 */
  function getStats() {
    var list = loadIssues();
    var weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    var people = {};
    var total = list.length;
    var resolved = 0;
    var claimed = 0;
    var pending = 0;
    var weekNew = 0;
    var commentCount = 0;

    list.forEach(function (item) {
      if (item.status === STATUS.RESOLVED) resolved++;
      else if (item.status === STATUS.CLAIMED) claimed++;
      else pending++;

      if (new Date(item.createdAt).getTime() >= weekAgo) weekNew++;
      if (item.reporter) people[item.reporter] = true;
      if (item.claimer) people[item.claimer] = true;
      commentCount += (item.comments || []).length;
    });

    return {
      total: total,
      resolved: resolved,
      claimed: claimed,
      pending: pending,
      weekNew: weekNew,
      participants: Object.keys(people).length,
      comments: commentCount,
      resolveRate: total ? Math.round((resolved / total) * 100) : 0
    };
  }

  function formatTime(iso) {
    if (!iso) return '';
    var ts = new Date(iso).getTime();
    if (isNaN(ts)) return '';
    var diff = Date.now() - ts;
    if (diff < 60 * 1000) return '刚刚';
    if (diff < 60 * 60 * 1000) return Math.floor(diff / 60000) + ' 分钟前';
    if (diff < 24 * 60 * 60 * 1000) return Math.floor(diff / 3600000) + ' 小时前';
    if (diff < 7 * 24 * 60 * 60 * 1000) return Math.floor(diff / 86400000) + ' 天前';
    var d = new Date(ts);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  global.NuanTongData = {
    STATUS: STATUS,
    STATUS_TEXT: STATUS_TEXT,
    CATEGORIES: CATEGORIES,
    init: init,
    loadIssues: loadIssues,
    saveIssues: saveIssues,
    resetIssues: resetIssues,
    addIssue: addIssue,
    updateIssue: updateIssue,
    getIssueById: getIssueById,
    addComment: addComment,
    getStats: getStats,
    formatTime: formatTime
  };
})(window);
