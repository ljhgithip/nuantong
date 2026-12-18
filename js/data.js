/**
 * 暖邻通 · 数据层
 * 职责：预置示例问题数据、本地存储读写、状态统计
 * 说明：纯前端实现，数据保存在浏览器 localStorage，无后端依赖
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'nuantong.issues.v2';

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

  var CATEGORIES = ['道路通行', '设施损坏', '环境卫生', '照明', '其它'];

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
        urgent: true,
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
      },
      {
        id: 'NT-20251217-0007',
        title: '新民路与育才路交叉口井盖破损下陷，露出半米深坑',
        category: '道路通行',
        location: '新民路与育才路交叉口 · 西北角非机动车道',
        description: '井盖边缘碎裂，整块往下陷了十几厘米，坑里有积水，晚上骑车的人根本看不清。今早已经有一位外卖小哥在这儿摔了一跤，膝盖擦破一大片。',
        status: STATUS.PENDING,
        urgent: true,
        reporter: '阿俊',
        claimer: null,
        createdAt: daysAgo(1, 6, 50),
        resolvedAt: null,
        beforePhoto: { emoji: '⚠️', tone: 'warn', label: '井盖破损下陷' },
        afterPhoto: null,
        supporters: 26,
        comments: [
          {
            id: 'c-0007-1',
            author: '外卖小哥',
            role: '居民',
            content: '就是我摔的……车筐都变形了，希望尽快围起来修一下。',
            createdAt: daysAgo(1, 8, 5)
          },
          {
            id: 'c-0007-2',
            author: '阿俊',
            role: '居民',
            content: '先用共享单车围了个圈提醒，但晚上还是太危险。',
            createdAt: daysAgo(1, 9, 30)
          },
          {
            id: 'c-0007-3',
            author: '社区网格员',
            role: '热心人',
            content: '已上报市政，今天下午会来先做临时围挡。',
            createdAt: daysAgo(0, 10, 15)
          }
        ]
      },
      {
        id: 'NT-20251216-0008',
        title: '朝阳小区 5 号楼单元门口电动车飞线充电，电线横穿楼道',
        category: '其它',
        location: '朝阳小区 5 号楼 2 单元 · 一楼楼道口',
        description: '三楼住户从窗户垂下一根插线板给电动车充电，电线就挂在单元门把手上，雨天还接着充。楼道里堆着纸箱，一旦短路整栋楼都危险。',
        status: STATUS.CLAIMED,
        urgent: true,
        reporter: '吴大姐',
        claimer: '物业电工 · 老潘',
        createdAt: daysAgo(2, 20, 30),
        resolvedAt: null,
        beforePhoto: { emoji: '🔌', tone: 'warn', label: '飞线横穿楼道' },
        afterPhoto: null,
        supporters: 21,
        comments: [
          {
            id: 'c-0008-1',
            author: '老潘',
            role: '工人',
            content: '已在楼下装了集中充电桩，正在逐户劝撤飞线。',
            createdAt: daysAgo(1, 11, 20)
          },
          {
            id: 'c-0008-2',
            author: '三楼住户',
            role: '居民',
            content: '充电桩能用就撤了，之前确实图方便，抱歉。',
            createdAt: daysAgo(1, 19, 40)
          }
        ]
      },
      {
        id: 'NT-20251215-0009',
        title: '光明路夜市东段地面油污，雨天连滑倒两人',
        category: '环境卫生',
        location: '光明路夜市东段 · 烧烤摊集中区',
        description: '几家烧烤摊把洗锅水直接泼在路面上，油污积了厚厚一层，下雨后像涂了油，昨晚有两位老人先后滑倒。',
        status: STATUS.CLAIMED,
        reporter: '郑师傅',
        claimer: '市场监管 · 小唐',
        createdAt: daysAgo(3, 22, 10),
        resolvedAt: null,
        beforePhoto: { emoji: '🛢️', tone: 'warn', label: '路面油污打滑' },
        afterPhoto: null,
        supporters: 8,
        comments: [
          {
            id: 'c-0009-1',
            author: '小唐',
            role: '热心人',
            content: '已约谈三家摊主，要求自备污水桶，明早安排冲洗。',
            createdAt: daysAgo(2, 9, 5)
          }
        ]
      },
      {
        id: 'NT-20251211-0010',
        title: '实验小学后门路灯灯罩脱落，电线裸露悬在半空',
        category: '照明',
        location: '实验小学后门 · 学生接送通道',
        description: '一盏路灯的灯罩被风刮掉，接线盒敞开，电线垂到离地一米多的地方。放学时孩子多，家长都绕着走，真怕有人碰到。',
        status: STATUS.RESOLVED,
        urgent: true,
        reporter: '孙老师',
        claimer: '路灯所 · 陈工',
        createdAt: daysAgo(5, 16, 40),
        resolvedAt: daysAgo(4, 10, 25),
        beforePhoto: { emoji: '⚡', tone: 'warn', label: '灯罩脱落电线裸露' },
        afterPhoto: { emoji: '💡', tone: 'good', label: '更换灯罩并固定线路' },
        supporters: 37,
        comments: [
          {
            id: 'c-0010-1',
            author: '陈工',
            role: '工人',
            content: '已断电更换灯罩，裸露线头做了绝缘处理，晚上已恢复照明。',
            createdAt: daysAgo(4, 11, 0)
          },
          {
            id: 'c-0010-2',
            author: '家长群代表',
            role: '居民',
            content: '今天接孩子特意看了一眼，处理得很干净，谢谢！',
            createdAt: daysAgo(4, 17, 35)
          }
        ]
      },
      {
        id: 'NT-20251210-0011',
        title: '人民公园东门长椅木板断裂，钉子翘起划伤人',
        category: '设施损坏',
        location: '人民公园东门 · 沿湖步道第三张长椅',
        description: '长椅中间两块木板断了，露出三四颗翘起的钉子，昨天有位大爷坐下时被划破了裤子，腿上也有道红印。',
        status: STATUS.RESOLVED,
        reporter: '冯大爷',
        claimer: '园林养护 · 老马',
        createdAt: daysAgo(6, 9, 20),
        resolvedAt: daysAgo(3, 14, 10),
        beforePhoto: { emoji: '🪑', tone: 'warn', label: '木板断裂钉子外露' },
        afterPhoto: { emoji: '🌳', tone: 'good', label: '更换新木板并打磨' },
        supporters: 15,
        comments: [
          {
            id: 'c-0011-1',
            author: '老马',
            role: '工人',
            content: '整条长椅换了新木条，钉子全部沉头处理，顺手把旁边两张也检查了。',
            createdAt: daysAgo(3, 15, 0)
          }
        ]
      },
      {
        id: 'NT-20251217-0012',
        title: '老槐树巷 7 号院墙外建筑垃圾堆了两周，占了半条巷子',
        category: '环境卫生',
        location: '老槐树巷 7 号院 · 西侧围墙外',
        description: '装修队把碎砖、水泥块和旧木板堆在墙外，起初说三天就清，现在两周了越堆越多。巷子本来就窄，推车和轮椅都过不去。',
        status: STATUS.PENDING,
        reporter: '许同学',
        claimer: null,
        createdAt: daysAgo(2, 8, 15),
        resolvedAt: null,
        beforePhoto: { emoji: '🧱', tone: 'warn', label: '建筑垃圾占道' },
        afterPhoto: null,
        supporters: 6,
        comments: []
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
