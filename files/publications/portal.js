/* =========================================================
   خزانة الماء — منطق المجرى
   تحميل كسول: لا تُجلب بيانات أي محطة إلا عند فتحها،
   ولا يُجلب فهرس البحث إلا عند فتح نافذة البحث.
   ========================================================= */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function safeUrl(u) {
    if (!u) return '';
    if (u.charAt(0) === '/') return u;
    return /^https?:\/\//i.test(u) ? u : '';
  }

  function motionOK() {
    return !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  var script = document.currentScript;
  var BASE = script && script.src ? script.src.replace(/[^\/]*$/, '') : '/files/publications/';
  var DATA_BASE = BASE + 'data/';

  var ORDER = ['latest-news', 'water-memory', 'research-topics', 'publications', 'water-library', 'water-taxonomy'];

  var SECTIONS = [
    {
      id: 'latest-news', num: '01', title: 'المستجدات', unit: 'مستجد', file: 'latest-news.json',
      kicker: 'الواجهة الحيّة · ما يتجدّد',
      lead: 'إعلانات وتحديثات ونشاطات علمية حديثة. كل بطاقة تُفتح على التفاصيل الكاملة دون مغادرة الصفحة.'
    },
    {
      id: 'water-memory', num: '02', title: 'ذاكرة الماء', unit: 'أحداث', file: 'water-memory.json',
      kicker: 'الواجهة الحيّة · ركن توثيقي',
      lead: 'نافذة يومية تستحضر التشريع والسدود والنزاعات وحقوق الماء وذاكرة الأسماء، وتُعرض بتاريخ وقوعها. لا نملأ الصفحة بواقعة غير مثبتة: كل بطاقة تحمل مصدرها.'
    },
    {
      id: 'research-topics', num: '03', title: 'محاور البحث والمنهج', unit: 'محاور', file: 'research-topics.json',
      kicker: 'العمل البحثي · الإطار النظري',
      lead: 'خمسة محاور تُنظّم دراسة الماء في المغرب الوسيط، يقوم عليها منهج متعدد التخصصات يجمع النص التاريخي والوثيقة الفقهية والمعطى الأنثروبولوجي.'
    },
    {
      id: 'publications', num: '04', title: 'المنشورات والأبحاث', unit: 'منشورات', file: 'publications.json',
      kicker: 'العمل البحثي · ما يُنتَج',
      lead: 'مقالات محكّمة وكتب وأطروحات ومساهمات في مؤتمرات. استخدم المرشّحات للوصول السريع إلى نوع المنشور.'
    },
    {
      id: 'water-library', num: '05', title: 'مكتبة الماء', unit: 'مصادر', file: 'water-library.json',
      kicker: 'جهاز المرجع · الببليوغرافيا',
      lead: 'ستة عشر مصدراً من الجغرافيا والرحلات والتاريخ والفقه والإدارة، بالعربية والإنجليزية. ابحث في البطاقات أو صفِّها حسب المجال، ثم افتح البطاقة لقراءة التعريف الكامل.'
    },
    {
      id: 'water-taxonomy', num: '06', title: 'المعجم والمناطق والمصادر', unit: 'مدخلاً', file: 'water-taxonomy.json',
      kicker: 'جهاز المرجع · المعجم والوثائق',
      lead: 'مدخل معرفي واحد يجمع المصطلحات العربية ومقابلاتها الفرنسية والإنجليزية، والمناطق التي ارتبطت بها، وبطاقات المصادر والوثائق. يُستمد هذا القسم من ملفات البيانات نفسها التي يستخدمها البحث الداخلي، فتبقى التسمية موحّدة في كل مكان.'
    }
  ];

  var SEC = {};
  SECTIONS.forEach(function (s) { SEC[s.id] = s; });

  var LEGACY = {
    'latest-news': 'latest-news',
    'water-memory': 'water-memory',
    'research-topics': 'research-topics',
    'publications': 'publications',
    'water-library': 'water-library',
    'water-taxonomy': 'water-taxonomy',
    'water-terms': 'water-taxonomy',
    'water-regions': 'water-taxonomy',
    'water-sources': 'water-taxonomy',
    'methodology': 'research-topics',
    'axis-khattara': 'research-topics'
  };

  var KIND_LABEL = { geo: 'جغرافيا ورحلات', history: 'تاريخ', fiqh: 'فقه ونوازل', admin: 'إنشاء وإدارة' };
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'ماي', 'يونيو', 'يوليوز', 'غشت', 'شتنبر', 'أكتوبر', 'نونبر', 'دجنبر'];

  var state = {
    station: null,
    cache: {},
    pending: {},
    loadToken: 0,
    scrollOnRender: false,
    didFocus: false,
    pendingFocus: null,
    pendingEvent: null,
    pendingTax: null,
    pendingRegion: null,
    taxTab: 'regions',
    region: null,
    pubFilter: 'all',
    libKind: 'all',
    libQuery: '',
    newsData: null,
    newsType: 'all',
    newsShown: 0,
    searchIndex: null,
    searchLoading: false,
    searchError: false,
    searchActive: 0,
    searchResults: []
  };

  var panel = $('#stationPanel');
  if (!panel) return;

  var searchDialog = $('#searchDialog');
  var searchInput = $('#searchInput');
  var searchResults = $('#searchResults');
  var searchCount = $('[data-search-count]');
  var aboutDialog = $('#aboutDialog');

  /* ---------------- أدوات ---------------- */
  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function countOf(id, d) {
    if (id === 'latest-news') return (d.news || []).length;
    if (id === 'water-memory') return (d.events || []).length;
    if (id === 'research-topics') return (d.axes || []).length;
    if (id === 'publications') return (d.publications || []).length;
    if (id === 'water-library') return (d.library || []).length;
    if (id === 'water-taxonomy') return (d.domains || []).length + (d.regions || []).length + (d.sources || []).length;
    return 0;
  }

  function pubYear(p) {
    var m = String(p.meta || '').match(/\d{4}/);
    return m ? m[0] : '—';
  }

  function pubGroup(p) {
    if (p.type_ar && p.type_ar.indexOf('أطروحة') === 0) return 'thesis';
    return p.type;
  }

  function today() {
    var d = new Date();
    return { day: d.getDate(), month: d.getMonth() + 1, year: d.getFullYear(), label: d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear() };
  }

  /* ---------------- التحميل الكسول ---------------- */
  function loadStation(id) {
    if (state.cache[id]) return Promise.resolve(state.cache[id]);
    if (state.pending[id]) return state.pending[id];
    state.pending[id] = fetch(DATA_BASE + SEC[id].file, { credentials: 'same-origin' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (d) {
        state.cache[id] = d;
        delete state.pending[id];
        return d;
      })
      .catch(function (err) {
        delete state.pending[id];
        throw err;
      });
    return state.pending[id];
  }

  /* ---------------- التوجيه ---------------- */
  function updateCurrent() {
    $$('[data-station]').forEach(function (a) {
      var on = a.getAttribute('data-station') === state.station;
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  function parseHash() {
    var raw = (location.hash || '').replace(/^#\/?/, '');
    var parts = raw.split('/').filter(Boolean);
    var first = parts[0] || '';
    var out = { station: null, event: null, taxTab: null, focus: null, top: false };

    if (first === 'top') { out.top = true; return out; }

    if (first === 'clepsydra' || first === 'cabinet' || first === 'observatory') {
      if (parts[1] && SEC[parts[1]]) out.station = parts[1];
      if (out.station === 'water-memory' && parts[2]) out.event = parts[2];
      if (out.station === 'water-taxonomy' && parts[2] && ['regions', 'domains', 'sources'].indexOf(parts[2]) !== -1) out.taxTab = parts[2];
      return out;
    }

    if (LEGACY[first]) {
      out.station = LEGACY[first];
      if (first === 'water-terms') out.taxTab = 'domains';
      if (first === 'water-regions') out.taxTab = 'regions';
      if (first === 'water-sources') out.taxTab = 'sources';
      if (first === 'methodology') out.focus = '.method';
      if (first === 'axis-khattara') out.focus = '[data-axis="0"]';
    }
    return out;
  }

  function route() {
    var r = parseHash();
    if (r.top) window.scrollTo(0, 0);
    if (r.taxTab) state.taxTab = r.taxTab;
    if (r.focus) state.pendingFocus = r.focus;
    if (r.event) state.pendingEvent = r.event;
    setStation(r.station);
  }

  function go(id) {
    if (!SEC[id]) return;
    state.scrollOnRender = true;
    var h = '#/clepsydra/' + id;
    if (location.hash === h) route();
    else location.hash = h;
  }

  function nextStation() {
    var i = state.station ? ORDER.indexOf(state.station) : -1;
    go(ORDER[(i + 1) % ORDER.length]);
  }

  /* ---------------- اللوحة ---------------- */
  function panelHead(st) {
    return '<header class="sec-head">' +
      '<span class="sec-num" aria-hidden="true">' + esc(st.num) + '</span>' +
      '<div>' +
        '<p class="sec-kicker">' + esc(st.kicker) + '</p>' +
        '<h2 class="sec-title" id="panelTitle">' + esc(st.title) + '</h2>' +
        '<p class="sec-lead">' + esc(st.lead) + '</p>' +
      '</div>' +
      '<div class="sec-count"><b data-sec-count>—</b><span>' + esc(st.unit) + '</span></div>' +
    '</header>';
  }

  function renderOverview() {
    state.loadToken++;
    panel.setAttribute('aria-busy', 'false');
    panel.innerHTML = '<div class="panel-overview">' +
      '<p class="panel-kicker">مجرى واحد · ست محطات</p>' +
      '<h2 id="panelTitle">اختر محطة من المجرى</h2>' +
      '<p>من المنبع إلى المصب: المستجدات، فذاكرة الماء، فمحاور البحث، فالمنشورات، فمكتبة الماء، ثم المعجم والمناطق والمصادر. تُحمَّل بيانات كل محطة عند فتحها وحدها.</p>' +
      '<p class="panel-hint">اختر عقدة من مخطط النهر أعلاه، أو استخدم البحث الشامل (Ctrl/⌘ + K)، أو ابدأ من المحطة التالية.</p>' +
    '</div>';
  }

  function renderStation(id, d) {
    var st = SEC[id];
    panel.innerHTML = panelHead(st) + renderBody(id, d);
    var count = panel.querySelector('[data-sec-count]');
    if (count) count.textContent = String(countOf(id, d));
    panel.setAttribute('aria-busy', 'false');

    if (id === 'latest-news') setupNews();
    if (id === 'publications') applyPubFilter();
    if (id === 'water-library') applyLib();
    if (id === 'water-taxonomy') {
      setTaxTab(state.taxTab);
      if (state.region) selectRegion(state.region);
    }

    state.didFocus = false;
    applyPending();
    if (state.scrollOnRender && !state.didFocus) scrollPanel();
    state.scrollOnRender = false;
  }

  function setStation(id) {
    if (!SEC[id]) {
      state.station = null;
      updateCurrent();
      renderOverview();
      return;
    }

    state.station = id;
    updateCurrent();

    if (state.cache[id]) {
      renderStation(id, state.cache[id]);
      return;
    }

    var token = ++state.loadToken;
    panel.setAttribute('aria-busy', 'true');
    panel.innerHTML = panelHead(SEC[id]) + '<p class="loading" role="status">جارٍ تحميل هذه المحطة…</p>';

    loadStation(id).then(function (d) {
      if (token !== state.loadToken || state.station !== id) return;
      renderStation(id, d);
    }).catch(function () {
      if (token !== state.loadToken || state.station !== id) return;
      panel.setAttribute('aria-busy', 'false');
      panel.innerHTML = panelHead(SEC[id]) +
        '<p class="load-error">تعذّر تحميل بيانات هذه المحطة. ' +
        '<button type="button" class="btn btn-line" data-retry="' + esc(id) + '">إعادة المحاولة</button></p>';
    });
  }

  function scrollPanel() {
    var top = panel.getBoundingClientRect().top + window.scrollY - 12;
    window.scrollTo({ top: Math.max(0, top), behavior: motionOK() ? 'smooth' : 'auto' });
  }

  function applyPending() {
    if (!state.station) return;

    if (state.pendingTax) {
      state.taxTab = state.pendingTax;
      state.pendingTax = null;
      setTaxTab(state.taxTab);
    }

    if (state.pendingRegion) {
      var rid = state.pendingRegion;
      state.pendingRegion = null;
      if (state.taxTab !== 'regions') setTaxTab('regions');
      selectRegion(rid);
      focusTarget('[data-region="' + rid + '"]');
    }

    if (state.pendingEvent) {
      var eid = state.pendingEvent;
      state.pendingEvent = null;
      openEventRow(eid);
    }

    if (state.pendingFocus) {
      var sel = state.pendingFocus;
      state.pendingFocus = null;
      focusTarget(sel);
    }
  }

  function focusTarget(sel) {
    var el = panel.querySelector(sel);
    if (!el) return;
    var det = el.closest ? el.closest('details') : null;
    if (det) det.open = true;
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.classList.add('is-flash');
    state.didFocus = true;
    try { el.focus({ preventScroll: true }); } catch (err) { el.focus(); }
    el.scrollIntoView({ behavior: motionOK() ? 'smooth' : 'auto', block: 'center' });
    window.setTimeout(function () { el.classList.remove('is-flash'); }, 1600);
  }

  function openEventRow(id) {
    focusTarget('[data-event="' + id + '"]');
  }

  /* ---------------- جسم كل محطة ---------------- */
  function renderBody(id, d) {
    if (id === 'latest-news') return bodyNews(d);
    if (id === 'water-memory') return bodyMemory(d);
    if (id === 'research-topics') return bodyAxes(d);
    if (id === 'publications') return bodyPubs(d);
    if (id === 'water-library') return bodyLibrary(d);
    if (id === 'water-taxonomy') return bodyTax(d);
    return '';
  }

  /* ---------------- المستجدات ---------------- */
  function newsRow(n) {
    return '<li class="news-row" data-news-type="' + esc(n.type) + '">' +
      '<div class="news-row-meta"><time>' + esc(n.date) + '</time><span class="news-tag">' + esc(n.type) + '</span></div>' +
      '<h3>' + esc(n.title) + '</h3>' +
      '<p>' + esc(n.summary) + '</p>' +
      (n.url ? '<a class="news-link" href="' + esc(safeUrl(n.url)) + '">قراءة الخبر كاملاً ←</a>' : '') +
    '</li>';
  }

  function bodyNews(d) {
    var news = d.news || [];
    if (!news.length) return '<p class="lib-empty">لا مستجدات منشورة.</p>';

    state.newsData = news;
    state.newsType = 'all';
    state.newsShown = 0;

    var types = [];
    news.forEach(function (n) {
      if (n.type && types.indexOf(n.type) === -1) types.push(n.type);
    });

    var filters = '';
    if (types.length > 1) {
      filters = '<div class="chips news-filters" data-news-filters role="group" aria-label="تصفية المستجدات حسب النوع">' +
        '<button type="button" class="chip is-on" data-news-type="all" aria-pressed="true">الكل <b>' + news.length + '</b></button>' +
        types.map(function (type) {
          var count = news.filter(function (n) { return n.type === type; }).length;
          return '<button type="button" class="chip" data-news-type="' + esc(type) + '" aria-pressed="false">' + esc(type) + ' <b>' + count + '</b></button>';
        }).join('') +
      '</div>';
    }

    return filters +
      '<ol class="news-timeline" data-news-timeline aria-label="خط زمني للمستجدات" aria-live="polite"></ol>' +
      '<div class="more-row"><button type="button" class="btn btn-line" data-news-more hidden>عرض المزيد</button></div>' +
      '<div class="news-foot"><span>آخر تحديث للبيانات: 5 دجنبر 2026</span><span><b data-news-shown>0</b> من <b data-news-total>' + news.length + '</b> مستجداً</span></div>';
  }

  function setupNews() {
    var timeline = $('[data-news-timeline]', panel);
    var more = $('[data-news-more]', panel);
    var filters = $('[data-news-filters]', panel);
    if (!timeline || !more || !state.newsData) return;

    var BATCH = 5;

    function filtered() {
      return (state.newsData || []).filter(function (n) {
        return state.newsType === 'all' || n.type === state.newsType;
      });
    }

    function draw(reset) {
      if (reset) {
        timeline.innerHTML = '';
        state.newsShown = 0;
      }
      var list = filtered();
      var next = list.slice(state.newsShown, state.newsShown + BATCH);
      next.forEach(function (n) { timeline.insertAdjacentHTML('beforeend', newsRow(n)); });
      state.newsShown += next.length;
      more.hidden = state.newsShown >= list.length;
      var shownEl = $('[data-news-shown]', panel);
      var totalEl = $('[data-news-total]', panel);
      if (shownEl) shownEl.textContent = String(state.newsShown);
      if (totalEl) totalEl.textContent = String(list.length);
    }

    if (filters) {
      filters.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-news-type]');
        if (!btn) return;
        state.newsType = btn.getAttribute('data-news-type') || 'all';
        $$('[data-news-type]', filters).forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        draw(true);
      });
    }

    more.addEventListener('click', function () { draw(false); });
    draw(true);
  }

  /* ---------------- ذاكرة الماء ---------------- */
  function bodyMemory(d) {
    var events = (d.events || []).slice().sort(function (a, b) {
      return (a.y - b.y) || ((a.m || 0) - (b.m || 0)) || ((a.d || 0) - (b.d || 0));
    });
    if (!events.length) return '<p class="lib-empty">لا أحداث موثّقة.</p>';

    var exact = events.filter(function (x) { return x.precision === 'exact_day'; }).length;
    var yonly = events.length - exact;
    var t = today();
    var hasToday = events.some(function (x) { return x.m === t.month && x.d === t.day; });

    var rows = events.map(function (e) {
      var precision = e.precision === 'exact_day' ? 'يوم محدّد' : 'سنة فقط';
      return '<details class="ev" data-event="' + esc(e.id) + '">' +
        '<summary>' +
          '<span class="ev-year">' + esc(e.year) + '</span>' +
          '<span class="ev-title">' + esc(e.title) + '</span>' +
          '<span class="ev-meta">' + esc(e.gdisplay) + ' · ' + esc(e.place) + '</span>' +
          '<span class="ev-chev" aria-hidden="true">+</span>' +
        '</summary>' +
        '<div class="ev-body">' +
          '<p>' + esc(e.summary) + '</p>' +
          '<p class="ev-src">الضبط الزمني: ' + precision + ' · المصدر: ' +
            (e.srcUrl ? '<a href="' + esc(safeUrl(e.srcUrl)) + '" target="_blank" rel="noopener noreferrer">' + esc(e.srcTitle) + ' ↗</a>' : esc(e.srcTitle)) +
          '</p>' +
        '</div>' +
      '</details>';
    }).join('');

    return '<div class="mem-status">' +
        '<span><b>' + events.length + '</b> أحداث موثّقة</span>' +
        '<span><b>' + exact + '</b> بتاريخ يومي دقيق</span>' +
        '<span><b>' + yonly + '</b> بسنة فقط</span>' +
        '<span class="today">' + (hasToday ? 'في مثل هذا اليوم: حدث موثّق' : 'اليوم ' + t.label + ' — لا حدث منشور في هذا اليوم') + '</span>' +
      '</div>' +
      '<div class="timeline" aria-label="شريط زمن الأحداث">' + rows + '</div>' +
      '<p class="panel-hint">افتح أي حدث لقراءة خلاصته ومصدره. الأحداث مرتّبة من الأقدم إلى الأحدث.</p>';
  }

  /* ---------------- محاور البحث ---------------- */
  function bodyAxes(d) {
    var axes = (d.axes || []).map(function (a, i) {
      return '<li class="axis" data-axis="' + i + '">' +
        '<span class="axis-num" aria-hidden="true">' + pad(i + 1) + '</span>' +
        '<div><h3>' + esc(a.title) + '</h3><p>' + esc(a.desc) + '</p>' +
          '<div class="chips">' + (a.terms || []).map(function (t) { return '<span class="term">' + esc(t) + '</span>'; }).join('') + '</div>' +
        '</div>' +
      '</li>';
    }).join('');

    var m = d.methodology || { sources: [], methods: [], links: [] };
    return '<ol class="axes">' + axes + '</ol>' +
      '<details class="method">' +
        '<summary><span>المنهجية بالتفصيل — المصادر والمناهج</span><span aria-hidden="true">+</span></summary>' +
        '<div class="method-grid">' +
          '<section><h4>المصادر والمراجع</h4><ul>' + (m.sources || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>' +
          '<section><h4>المناهج المعتمدة</h4><ul>' + (m.methods || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>' +
          '<section><h4>التوثيق الأكاديمي</h4><p>إعداد عزيز فردان، باحث مستقل في تاريخ النظم المائية والعمران. السجل الأكاديمي:</p>' +
            '<div class="method-links">' + (m.links || []).map(function (l) { return '<a href="' + esc(safeUrl(l.url)) + '" target="_blank" rel="noopener noreferrer">' + esc(l.label) + ' ↗</a>'; }).join('') + '</div>' +
          '</section>' +
        '</div>' +
      '</details>' +
      '<blockquote class="pullquote">«الماء لا ينسى: لكل نهر وكل سد وكل قانون تاريخٌ يُروى»</blockquote>';
  }

  /* ---------------- المنشورات ---------------- */
  function bodyPubs(d) {
    var pubs = d.publications || [];
    var groups = [
      { id: 'all', label: 'الكل' },
      { id: 'article', label: 'مقال' },
      { id: 'thesis', label: 'أطروحة' },
      { id: 'conference', label: 'مؤتمر' }
    ];
    var counts = { all: pubs.length };
    groups.forEach(function (g) {
      if (g.id !== 'all') counts[g.id] = pubs.filter(function (p) { return pubGroup(p) === g.id; }).length;
    });

    var chips = groups.map(function (g) {
      var on = g.id === state.pubFilter;
      return '<button type="button" class="chip' + (on ? ' is-on' : '') + '" data-filter="' + g.id + '" aria-pressed="' + on + '">' +
        esc(g.label) + ' <b>' + counts[g.id] + '</b></button>';
    }).join('');

    var cards = pubs.map(function (p) {
      var group = pubGroup(p);
      var links = '';
      if (p.url) links += '<a href="' + esc(safeUrl(p.url)) + '" target="_blank" rel="noopener noreferrer">النص الكامل</a>';
      if (p.doi) links += '<a href="' + esc(safeUrl(p.doi)) + '" target="_blank" rel="noopener noreferrer">DOI</a>';
      return '<article class="pub" data-type="' + esc(group) + '" data-pub="' + esc(p.id) + '">' +
        '<div class="pub-top"><span class="tag">' + esc(p.type_ar) + '</span><span class="pub-year">' + esc(pubYear(p)) + '</span></div>' +
        '<h3>' + esc(p.title) + '</h3>' +
        '<p class="pub-authors">' + esc(p.authors) + '</p>' +
        '<p class="pub-summary">' + esc(p.summary) + '</p>' +
        '<p class="pub-meta">' + esc(p.meta) + ' · ' + esc(p.meta2) + '</p>' +
        '<div class="pub-links">' + (links || '<span class="pub-soon">غير منشورة</span>') + '</div>' +
      '</article>';
    }).join('');

    return '<div class="filters" role="group" aria-label="تصفية المنشورات">' + chips + '</div>' +
      '<div class="pubs">' + cards + '</div>' +
      '<p class="lib-empty" data-pub-empty hidden>لا منشور يطابق هذا التصنيف.</p>';
  }

  function applyPubFilter() {
    var shown = 0;
    $$('.pub', panel).forEach(function (p) {
      var ok = state.pubFilter === 'all' || p.getAttribute('data-type') === state.pubFilter;
      p.hidden = !ok;
      if (ok) shown++;
    });
    $$('[data-filter]', panel).forEach(function (b) {
      var on = b.getAttribute('data-filter') === state.pubFilter;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var empty = $('[data-pub-empty]', panel);
    if (empty) empty.hidden = shown > 0;
  }

  /* ---------------- المكتبة ---------------- */
  function bodyLibrary(d) {
    var lib = d.library || [];
    var kinds = {};
    lib.forEach(function (b) { kinds[b.kind] = (kinds[b.kind] || 0) + 1; });

    var chips = '<button type="button" class="chip' + (state.libKind === 'all' ? ' is-on' : '') + '" data-kind="all" aria-pressed="' + (state.libKind === 'all') + '">الكل <b>' + lib.length + '</b></button>';
    Object.keys(kinds).forEach(function (k) {
      var on = state.libKind === k;
      chips += '<button type="button" class="chip' + (on ? ' is-on' : '') + '" data-kind="' + esc(k) + '" aria-pressed="' + on + '">' + esc(KIND_LABEL[k] || k) + ' <b>' + kinds[k] + '</b></button>';
    });

    var rows = lib.map(function (b) {
      var text = norm([b.title, b.meta, b.tag, b.desc, b.titleEn, b.authorEn, b.descEn, b.year].join(' '));
      return '<details class="lib" data-kind="' + esc(b.kind) + '" data-num="' + esc(b.num) + '" data-text="' + esc(text) + '">' +
        '<summary>' +
          '<span class="lib-num">' + esc(b.num) + '</span>' +
          '<span><span class="lib-title">' + esc(b.title) + '</span><span class="lib-meta">' + esc(b.meta) + '</span></span>' +
          '<span class="lib-tag">' + esc(b.tag) + '</span>' +
          '<span class="lib-chev" aria-hidden="true">+</span>' +
        '</summary>' +
        '<div class="lib-body">' +
          '<p>' + esc(b.desc) + '</p>' +
          '<p class="en" lang="en" dir="ltr">' + esc(b.descEn) + '</p>' +
          '<dl>' +
            '<div><dt>العنوان باللاتينية</dt><dd lang="en" dir="ltr">' + esc(b.titleEn) + '</dd></div>' +
            '<div><dt>المؤلّف</dt><dd lang="en" dir="ltr">' + esc(b.authorEn) + '</dd></div>' +
            '<div><dt>الزمن</dt><dd>' + esc(b.year) + '</dd></div>' +
          '</dl>' +
        '</div>' +
      '</details>';
    }).join('');

    return '<div class="lib-tools">' +
        '<label class="lib-search">' +
          '<svg aria-hidden="true"><use href="#i-search"></use></svg>' +
          '<input id="libQuery" type="search" data-lib-q placeholder="ابحث في ' + lib.length + ' مصدراً: العنوان، المؤلف، المجال…" value="' + esc(state.libQuery) + '" aria-label="البحث في مكتبة الماء">' +
        '</label>' +
        '<div class="chips" role="group" aria-label="تصفية المكتبة">' + chips + '</div>' +
        '<p class="lib-count" data-lib-count>' + lib.length + ' من ' + lib.length + ' مصدراً</p>' +
      '</div>' +
      '<div class="lib-list">' + rows + '</div>' +
      '<p class="lib-empty" data-lib-empty hidden>لا مصدر يطابق البحث. جرّب كلمة أعمّ أو أزل التصفية.</p>';
  }

  function applyLib() {
    var rows = $$('.lib', panel);
    var q = norm(state.libQuery);
    var shown = 0;
    rows.forEach(function (row) {
      var okKind = state.libKind === 'all' || row.getAttribute('data-kind') === state.libKind;
      var okQ = !q || (row.getAttribute('data-text') || '').indexOf(q) !== -1;
      var ok = okKind && okQ;
      row.hidden = !ok;
      if (ok) shown++;
    });
    var c = $('[data-lib-count]', panel);
    if (c) c.textContent = shown + ' من ' + rows.length + ' مصدراً';
    var empty = $('[data-lib-empty]', panel);
    if (empty) empty.hidden = shown > 0;
  }

  /* ---------------- المعجم والمناطق والمصادر ---------------- */
  var MAP_POINTS = [
    { id: 'fez', x: 430, y: 85 },
    { id: 'middle-atlas', x: 505, y: 175 },
    { id: 'tadla', x: 385, y: 215 },
    { id: 'sijilmassa-tafilalt', x: 620, y: 285 },
    { id: 'marrakech', x: 315, y: 300 },
    { id: 'high-atlas', x: 425, y: 300 },
    { id: 'draa', x: 505, y: 360 },
    { id: 'sus', x: 235, y: 365 },
    { id: 'oases', x: 665, y: 385 }
  ];

  var MAP_LINES = [
    'M430 85 C360 65 280 75 200 105',
    'M430 85 C470 120 490 150 505 175',
    'M505 175 C470 195 420 205 385 215',
    'M385 215 C350 245 330 275 315 300',
    'M385 215 C400 250 415 275 425 300',
    'M315 300 C280 330 255 350 235 365',
    'M425 300 C460 330 490 345 505 360',
    'M505 175 C550 210 590 250 620 285',
    'M505 360 C570 370 620 378 665 385',
    'M620 285 C640 320 655 355 665 385'
  ];

  function pct(n, total) { return ((n / total) * 100).toFixed(3) + '%'; }

  function mapMarkup(regions) {
    var lines = MAP_LINES.map(function (d) { return '<path class="map-river" d="' + d + '"/>'; }).join('');
    var pts = {};
    MAP_POINTS.forEach(function (p) { pts[p.id] = p; });

    var buttons = regions.map(function (r) {
      var p = pts[r.id];
      if (!p) return '';
      var on = state.region === r.id;
      return '<button type="button" class="rgn" data-region="' + esc(r.id) + '" aria-pressed="' + on + '" style="--x:' + pct(p.x, 800) + ';--y:' + pct(p.y, 460) + '">' +
        '<span class="rgn-dot" aria-hidden="true"></span>' +
        '<span>' + esc(r.ar) + '</span>' +
      '</button>';
    }).join('');

    return '<div class="map-scroll">' +
      '<div class="map-inner">' +
        '<svg viewBox="0 0 800 460" aria-hidden="true" focusable="false">' +
          '<rect class="map-sea" x="0" y="0" width="180" height="460" rx="8"/>' +
          '<path class="map-coast" d="M180 20 C168 95 192 155 176 225 C160 295 188 365 172 440"/>' +
          '<text class="map-lbl" x="86" y="238" transform="rotate(-90 86 238)">المحيط الأطلسي</text>' +
          '<path class="map-atlas" d="M240 330 C320 285 380 250 470 235 C540 225 600 245 660 270"/>' +
          lines +
        '</svg>' +
        buttons +
      '</div>' +
    '</div>';
  }

  function regionNote(r) {
    if (!r) return '<p class="region-empty">اختر منطقة من الخريطة أو من قائمة الأسماء لعرض وصفها ومصطلحاتها وروابطها.</p>';
    return '<h3>' + esc(r.ar) + ' <span lang="en" dir="ltr">' + esc(r.en) + '</span></h3>' +
      '<p>' + esc(r.summary) + '</p>' +
      '<div class="chips">' + (r.terms || []).map(function (t) { return '<span class="term">' + esc(t) + '</span>'; }).join('') + '</div>' +
      ((r.related && r.related.length) ? '<div class="region-links">' + r.related.map(function (l) {
        return '<a href="' + esc(safeUrl(l.url)) + '">' + esc(l.title) + '</a>';
      }).join('') + '</div>' : '');
  }

  function bodyTax(d) {
    var domains = d.domains || [];
    var regions = d.regions || [];
    var sources = d.sources || [];
    var termsTotal = domains.reduce(function (a, x) { return a + (x.count || 0); }, 0);

    var regionChips = regions.map(function (r) {
      var on = state.region === r.id;
      return '<button type="button" class="chip' + (on ? ' is-on' : '') + '" data-region="' + esc(r.id) + '" aria-pressed="' + on + '">' + esc(r.ar) + '</button>';
    }).join('');

    var doms = domains.map(function (x) {
      return '<details class="dom" data-dom="' + esc(x.id) + '">' +
        '<summary>' +
          '<span><span class="dom-ar">' + esc(x.label_ar) + '</span><span class="dom-en" lang="en" dir="ltr">' + esc(x.label_en) + '</span></span>' +
          '<span class="dom-count">' + x.count + ' مصطلحاً</span>' +
        '</summary>' +
        '<div class="dom-body">' + (x.terms || []).map(function (t) { return '<span class="term">' + esc(t) + '</span>'; }).join('') + '</div>' +
      '</details>';
    }).join('');

    var srcs = sources.map(function (s) {
      var url = safeUrl(s.url);
      return '<details class="src" data-source="' + esc(s.id) + '">' +
        '<summary>' +
          '<span class="src-type">' + esc(s.type) + '</span>' +
          '<span class="src-title">' + esc(s.title) + '</span>' +
          '<span class="src-chev" aria-hidden="true">+</span>' +
        '</summary>' +
        '<div class="src-body">' +
          '<p>' + esc(s.summary) + '</p>' +
          (url ? '<a href="' + esc(url) + '">فتح الوجهة ←</a>' : '') +
        '</div>' +
      '</details>';
    }).join('');

    var tabs = [
      { id: 'regions', label: 'المناطق', count: regions.length },
      { id: 'domains', label: 'المصطلحات', count: termsTotal },
      { id: 'sources', label: 'المصادر', count: sources.length }
    ].map(function (t) {
      var on = t.id === state.taxTab;
      return '<button type="button" class="tab" role="tab" id="tab-' + t.id + '" data-tax="' + t.id + '" aria-selected="' + on + '" aria-controls="pane-' + t.id + '" tabindex="' + (on ? '0' : '-1') + '">' +
        esc(t.label) + ' <b>' + t.count + '</b></button>';
    }).join('');

    return '<div class="tabs" role="tablist" aria-label="أقسام جهاز المرجع">' + tabs + '</div>' +
      '<div class="tax-pane" id="pane-regions" data-tax-pane="regions" role="tabpanel" aria-labelledby="tab-regions"' + (state.taxTab === 'regions' ? '' : ' hidden') + '>' +
        mapMarkup(regions) +
        '<div class="region-chips" role="group" aria-label="اختيار منطقة">' + regionChips + '</div>' +
        '<div class="region-note" id="regionNote" aria-live="polite">' + regionNote(null) + '</div>' +
      '</div>' +
      '<div class="tax-pane" id="pane-domains" data-tax-pane="domains" role="tabpanel" aria-labelledby="tab-domains"' + (state.taxTab === 'domains' ? '' : ' hidden') + '>' +
        '<div class="doms">' + doms + '</div>' +
      '</div>' +
      '<div class="tax-pane" id="pane-sources" data-tax-pane="sources" role="tabpanel" aria-labelledby="tab-sources"' + (state.taxTab === 'sources' ? '' : ' hidden') + '>' +
        '<div class="srcs">' + srcs + '</div>' +
      '</div>';
  }

  function setTaxTab(tab) {
    if (['regions', 'domains', 'sources'].indexOf(tab) === -1) tab = 'regions';
    state.taxTab = tab;
    $$('[data-tax]', panel).forEach(function (b) {
      var on = b.getAttribute('data-tax') === tab;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
    $$('[data-tax-pane]', panel).forEach(function (p) {
      p.hidden = p.getAttribute('data-tax-pane') !== tab;
    });
  }

  function selectRegion(id) {
    var d = state.cache['water-taxonomy'];
    if (!d) return;
    var r = (d.regions || []).filter(function (x) { return x.id === id; })[0];
    if (!r) return;

    state.region = id;
    $$('[data-region]', panel).forEach(function (b) {
      var on = b.getAttribute('data-region') === id;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.classList.toggle('is-on', on);
    });
    var note = $('#regionNote', panel);
    if (note) note.innerHTML = regionNote(r);
  }

  /* ---------------- البحث الشامل ---------------- */
  function loadSearchIndex(force) {
    if (state.searchLoading) return;
    if (state.searchIndex && !force) { renderSearch(); return; }
    state.searchLoading = true;
    state.searchError = false;
    renderSearch();

    fetch(DATA_BASE + 'search-index.json', { credentials: 'same-origin' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (d) {
        state.searchIndex = d.items || [];
        state.searchLoading = false;
        if (searchCount) searchCount.textContent = state.searchIndex.length + ' مدخلاً في الفهرس';
        renderSearch();
      })
      .catch(function () {
        state.searchLoading = false;
        state.searchError = true;
        renderSearch();
      });
  }

  function renderSearch() {
    if (!searchResults) return;

    if (state.searchLoading) {
      searchResults.innerHTML = '<p class="search-status" role="status">جارٍ تحميل الفهرس…</p>';
      return;
    }
    if (state.searchError) {
      searchResults.innerHTML = '<p class="search-status">تعذّر تحميل الفهرس. ' +
        '<button type="button" class="btn btn-line" data-retry-index>إعادة المحاولة</button></p>';
      return;
    }
    if (!state.searchIndex) return;

    var q = norm(searchInput ? searchInput.value : '');
    var items = state.searchIndex.filter(function (it) {
      if (!q) return true;
      var hay = it.search || norm(it.title + ' ' + it.sub + ' ' + it.kind);
      return hay.indexOf(q) !== -1;
    }).slice(0, 12);

    state.searchResults = items;
    if (state.searchActive >= items.length) state.searchActive = 0;

    if (!items.length) {
      searchResults.innerHTML = '<p class="search-status">لا نتيجة مطابقة. جرّب «خطارة»، «سد»، «الاستقصا»، «نوبة».</p>';
      return;
    }

    searchResults.innerHTML = items.map(function (it, i) {
      return '<button type="button" class="result" role="option" aria-selected="' + (i === state.searchActive) + '" data-result="' + i + '">' +
        '<span class="result-kind">' + esc(it.kind) + '</span>' +
        '<span class="result-title">' + esc(it.title) + '</span>' +
        '<span class="result-sub">' + esc(it.sub) + '</span>' +
      '</button>';
    }).join('');
  }

  function openSearch() {
    if (!searchDialog) return;
    if (searchDialog.open) {
      searchDialog.close();
      return;
    }
    document.body.classList.add('is-locked');
    searchDialog.showModal();
    if (searchInput) searchInput.value = '';
    state.searchActive = 0;
    loadSearchIndex(false);
    renderSearch();
    if (searchInput) searchInput.focus();
  }

  function runItem(it) {
    if (!it) return;
    if (searchDialog && searchDialog.open) searchDialog.close();

    if (it.open === 'event') {
      state.pendingEvent = it.id;
      go('water-memory');
      return;
    }
    if (it.open === 'pub') {
      state.pendingFocus = '[data-pub="' + it.id + '"]';
      go('publications');
      return;
    }
    if (it.open === 'lib') {
      state.pendingFocus = '[data-num="' + it.id + '"]';
      go('water-library');
      return;
    }
    if (it.tax) {
      state.pendingTax = it.tax;
      if (it.tax === 'regions') {
        var rm = String(it.focus || '').match(/data-region="([^"]+)"/);
        var rid = it.id || (rm && rm[1]) || null;
        if (rid) state.pendingRegion = rid;
        else state.pendingFocus = it.focus || null;
      } else {
        state.pendingFocus = it.focus || null;
      }
      go('water-taxonomy');
      return;
    }
    state.pendingFocus = it.focus || null;
    go(it.go);
  }

  /* ---------------- النوافذ ---------------- */
  function openAbout() {
    if (!aboutDialog) return;
    document.body.classList.add('is-locked');
    aboutDialog.showModal();
  }

  function wireDialogs() {
    [searchDialog, aboutDialog].forEach(function (dlg) {
      if (!dlg) return;
      dlg.addEventListener('click', function (e) {
        if (e.target === dlg) dlg.close();
      });
      dlg.addEventListener('close', function () {
        document.body.classList.remove('is-locked');
      });
    });
  }

  /* ---------------- الأحداث ---------------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest(
      '[data-station],[data-next],[data-open-search],[data-open-about],[data-close-dialog],[data-retry],' +
      '[data-tax],[data-region],[data-news-more],[data-filter],[data-kind],[data-result],[data-retry-index]'
    ) : null;
    if (!el) return;

    if (el.hasAttribute('data-station')) {
      state.scrollOnRender = true;
      if (el.tagName === 'BUTTON') {
        var h = '#/clepsydra/' + el.getAttribute('data-station');
        if (location.hash === h) route();
        else location.hash = h;
      }
      return;
    }
    if (el.hasAttribute('data-close-dialog')) {
      var dlg = el.closest ? el.closest('dialog') : null;
      if (dlg) dlg.close();
      return;
    }
    if (el.hasAttribute('data-next')) { e.preventDefault(); nextStation(); return; }
    if (el.hasAttribute('data-open-search')) { e.preventDefault(); openSearch(); return; }
    if (el.hasAttribute('data-open-about')) { e.preventDefault(); openAbout(); return; }
    if (el.hasAttribute('data-retry')) { setStation(el.getAttribute('data-retry')); return; }
    if (el.hasAttribute('data-retry-index')) { loadSearchIndex(true); return; }
    if (el.hasAttribute('data-result')) {
      runItem(state.searchResults[parseInt(el.getAttribute('data-result'), 10)]);
      return;
    }
    if (el.hasAttribute('data-tax')) {
      setTaxTab(el.getAttribute('data-tax'));
      return;
    }
    if (el.hasAttribute('data-region')) {
      selectRegion(el.getAttribute('data-region'));
      return;
    }
    if (el.hasAttribute('data-filter')) {
      state.pubFilter = el.getAttribute('data-filter');
      applyPubFilter();
      return;
    }
    if (el.hasAttribute('data-kind') && el.tagName === 'BUTTON') {
      state.libKind = el.getAttribute('data-kind');
      $$('.chip[data-kind]', panel).forEach(function (b) {
        var on = b.getAttribute('data-kind') === state.libKind;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      applyLib();
      return;
    }
  });

  document.addEventListener('input', function (e) {
    if (e.target.id === 'libQuery') {
      state.libQuery = e.target.value;
      applyLib();
    }
    if (e.target.id === 'searchInput') {
      state.searchActive = 0;
      renderSearch();
    }
  });

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      openSearch();
      return;
    }

    if (e.key === 'Escape') {
      if (searchDialog && searchDialog.open) { searchDialog.close(); return; }
      if (aboutDialog && aboutDialog.open) { aboutDialog.close(); return; }
    }

    var tab = e.target.closest ? e.target.closest('[data-tax]') : null;
    if (tab && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      var tabs = $$('[data-tax]', panel);
      var i = tabs.indexOf(tab);
      var dir = e.key === 'ArrowRight' ? 1 : -1;
      var next = tabs[(i + dir + tabs.length) % tabs.length];
      if (next) { next.focus(); next.click(); }
      return;
    }

    if (!searchDialog || !searchDialog.open) return;

    if (e.target === searchInput && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      var n = state.searchResults.length;
      if (!n) return;
      state.searchActive = (state.searchActive + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
      renderSearch();
      var cur = searchResults.querySelector('[aria-selected="true"]');
      if (cur) cur.scrollIntoView({ block: 'nearest' });
      return;
    }

    if (e.target === searchInput && e.key === 'Enter') {
      e.preventDefault();
      runItem(state.searchResults[state.searchActive]);
    }
  });

  window.addEventListener('hashchange', route);

  /* ---------------- الإقلاع ---------------- */
  wireDialogs();
  route();
})();
