/* =========================================================
   خزانة الماء في تاريخ المغرب — منطق المزولة
   ========================================================= */
(function () {
  'use strict';

  var D = window.FARDANA;
  if (!D) return;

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
    if (u.charAt(0) === '/') {
      try { return new URL(u, window.location.origin).href; } catch (e) { return u; }
    }
    return /^https?:\/\//i.test(u) ? u : '';
  }

  var SEC = {};
  D.sections.forEach(function (s) { SEC[s.id] = s; });
  var ORDER = D.sections.map(function (s) { return s.id; });
  var KIND_LABEL = { geo: 'جغرافيا ورحلات', history: 'تاريخ', fiqh: 'فقه ونوازل', admin: 'إنشاء وإدارة' };
  var TAX_TABS = { domains: 'المصطلحات', regions: 'المناطق', sources: 'المصادر' };
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'ماي', 'يونيو', 'يوليوز', 'غشت', 'شتنبر', 'أكتوبر', 'نونبر', 'دجنبر'];

  /* العناوين القديمة محفوظة: تُحوَّل إلى المحطة المناسبة داخل المزولة. */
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

  var UNITS = {
    'latest-news': 'مستجد',
    'water-memory': 'أحداث',
    'research-topics': 'محاور',
    'publications': 'منشورات',
    'water-library': 'مصادر',
    'water-taxonomy': 'مدخلاً'
  };

  var COUNTS = {
    'latest-news': D.news.length,
    'water-memory': D.events.length,
    'research-topics': D.axes.length,
    'publications': D.publications.length,
    'water-library': D.library.length,
    'water-taxonomy': D.domains.length + D.regions.length + D.sources.length
  };

  var state = {
    mode: 'clepsydra',
    sec: { clepsydra: 'water-memory', cabinet: null, observatory: 'home' },
    memory: D.events[0] ? D.events[0].id : null,
    pubFilter: 'all',
    libQuery: '',
    libKind: 'all',
    taxTab: 'domains',
    lastFocus: null
  };

  function today() {
    var d = new Date();
    return { day: d.getDate(), month: d.getMonth() + 1, year: d.getFullYear(), label: d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear() };
  }
  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function secHead(id, mode) {
    var s = SEC[id];
    return '<header class="sec-head">' +
      '<span class="sec-num" aria-hidden="true">' + s.num + '</span>' +
      '<div>' +
        '<p class="sec-kicker">' + esc(s.kicker) + '</p>' +
        '<h2 class="sec-title" id="' + id + '-' + mode + '-title">' + esc(s.title) + '</h2>' +
        '<p class="sec-lead">' + esc(s.lead) + '</p>' +
      '</div>' +
      '<div class="sec-count"><b>' + COUNTS[id] + '</b><span>' + UNITS[id] + '</span></div>' +
    '</header>';
  }

  /* ---------------- news ---------------- */
  function bodyNews() {
    var n = D.news[0];
    if (!n) return '<p class="pub-empty">لا مستجدات منشورة.</p>';
    return '<div class="section-body" data-section="latest-news">' +
      '<div class="news-lead">' +
        '<article class="news-main">' +
          '<div class="meta-line"><span class="badge">' + esc(n.type) + '</span><span class="mono">' + esc(n.date) + '</span></div>' +
          '<h3>' + esc(n.title) + '</h3>' +
          '<p>' + esc(n.summary) + '</p>' +
          '<div style="margin-top:1rem"><a class="btn btn-line" href="' + esc(safeUrl(n.url)) + '" target="_blank" rel="noopener">قراءة الإعلان' +
            '<svg width="14" height="14" aria-hidden="true"><use href="#i-arrow"></use></svg></a></div>' +
        '</article>' +
        '<aside class="news-aside">' +
          '<p class="eyebrow">وحدة العرض</p>' +
          '<p>هذا المستجد منشور في أرشيف الموقع. يُفتح على صفحته الكاملة ويحمل تاريخ نشره، دون أن يغادر الزائر سياق البوابة.</p>' +
          '<a href="#" data-go="water-memory">الانتقال إلى ذاكرة الماء <span aria-hidden="true">←</span></a>' +
        '</aside>' +
      '</div>' +
      '<div class="news-foot"><span>آخر تحديث للصفحة: ' + esc(D.meta.updated_ar) + '</span><span>' + D.news.length + ' مستجد في هذه العيّنة</span></div>' +
    '</div>';
  }

  /* ---------------- water memory ---------------- */
  function eventById(id) {
    for (var i = 0; i < D.events.length; i++) if (D.events[i].id === id) return D.events[i];
    return D.events[0];
  }
  function eventTitleShort(e) {
    var t = e.title.split(':')[0];
    return t.length > 34 ? t.slice(0, 32) + '…' : t;
  }
  function eventCard(e) {
    var precision = e.precision === 'exact_day' ? 'يوم محدّد' : 'سنة فقط';
    return '<article class="event-card" data-event-card="' + esc(e.id) + '">' +
      '<div class="event-stamp" aria-hidden="true"><span>وثيقة</span><b>' + esc(e.year) + '</b></div>' +
      '<div class="event-top"><span class="badge">' + precision + '</span><span class="mono">' + esc(e.gdisplay) +
        (e.gfr ? ' · ' + esc(e.gfr) : '') + '</span></div>' +
      '<h3>' + esc(e.title) + '</h3>' +
      '<p class="event-summary">' + esc(e.summary) + '</p>' +
      '<dl class="event-facts">' +
        '<div><dt>المكان</dt><dd>' + esc(e.place) + '</dd></div>' +
        '<div><dt>الضبط الزمني</dt><dd>' + precision + '</dd></div>' +
        '<div><dt>المصدر</dt><dd>' + esc(e.srcTitle) + '</dd></div>' +
      '</dl>' +
      '<div class="event-actions">' +
        '<button type="button" class="btn btn-solid" data-open-event="' + esc(e.id) + '">ملف الحدث</button>' +
        (e.srcUrl ? '<a class="event-src" href="' + esc(safeUrl(e.srcUrl)) + '" target="_blank" rel="noopener">النص المصدر <svg width="13" height="13" aria-hidden="true"><use href="#i-external"></use></svg></a>' : '') +
      '</div>' +
    '</article>';
  }
  function bodyMemory() {
    var e = eventById(state.memory);
    var exact = D.events.filter(function (x) { return x.precision === 'exact_day'; }).length;
    var yonly = D.events.length - exact;
    var t = today();
    var hasToday = D.events.some(function (x) { return x.m === t.month && x.d === t.day; });
    var nodes = D.events.map(function (x, i) {
      var p = 7 + i * (86 / (D.events.length - 1));
      return '<button type="button" class="tl-node' + (x.id === e.id ? ' is-on' : '') + '" style="--p:' + p.toFixed(2) + '%" data-select-event="' + esc(x.id) + '" aria-label="' + esc(x.gdisplay + ' — ' + x.title) + '">' +
        '<span class="yr">' + esc(x.year) + '</span>' +
        '<span class="dot" aria-hidden="true"></span>' +
        '<span class="nm">' + esc(eventTitleShort(x)) + '</span>' +
      '</button>';
    }).join('');

    var rows = D.events.slice().sort(function (a, b) { return a.y - b.y; }).map(function (x) {
      return '<button type="button" class="archive-row" data-select-event="' + esc(x.id) + '">' +
        '<span class="d">' + esc(x.gdisplay) + '</span>' +
        '<span class="t">' + esc(x.title) + '</span>' +
        '<span class="p">' + esc(x.place) + '</span>' +
      '</button>';
    }).join('');

    return '<div class="section-body" data-section="water-memory">' +
      '<div class="mem-status">' +
        '<span><b>' + D.events.length + '</b> أحداث موثّقة</span>' +
        '<span><b>' + exact + '</b> بتاريخ يومي دقيق</span>' +
        '<span><b>' + yonly + '</b> بسنة فقط</span>' +
        '<span class="today">' + (hasToday ? 'في مثل هذا اليوم: حدث موثّق' : 'اليوم ' + t.label + ' — لا حدث منشور في هذا اليوم') + '</span>' +
      '</div>' +
      '<div class="timeline" aria-label="شريط زمن الأحداث">' +
        '<div class="tl-track"><span class="tl-line"></span>' + nodes + '</div>' +
      '</div>' +
      '<div data-event-slot>' + eventCard(e) + '</div>' +
      '<details class="archive-list">' +
        '<summary><span>أرشيف الأحداث الستة</span><span class="mono">' + D.events.length + ' مدخلاً</span></summary>' +
        rows +
      '</details>' +
    '</div>';
  }

  /* ---------------- research axes ---------------- */
  function bodyAxes() {
    var axes = D.axes.map(function (a, i) {
      return '<li class="axis" data-axis="' + i + '">' +
        '<span class="axis-num" aria-hidden="true">' + pad(i + 1) + '</span>' +
        '<div><h3>' + esc(a.title) + '</h3><p>' + esc(a.desc) + '</p>' +
          '<div class="term-row">' + a.terms.map(function (t) { return '<span class="term">' + esc(t) + '</span>'; }).join('') + '</div>' +
        '</div>' +
      '</li>';
    }).join('');

    var m = D.methodology;
    return '<div class="section-body" data-section="research-topics">' +
      '<ol class="axis-list">' + axes + '</ol>' +
      '<details class="method">' +
        '<summary><span>المنهجية بالتفصيل — المصادر والمناهج</span><span class="plus" aria-hidden="true">+</span></summary>' +
        '<div class="method-grid">' +
          '<section><h4>المصادر والمراجع</h4><ul>' + m.sources.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>' +
          '<section><h4>المناهج المعتمدة</h4><ul>' + m.methods.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>' +
          '<section><h4>التوثيق الأكاديمي</h4><p>إعداد عزيز فردان، باحث مستقل في تاريخ النظم المائية والعمران. السجل الأكاديمي:</p>' +
            '<div class="method-links">' + m.links.map(function (l) { return '<a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + ' ↗</a>'; }).join('') + '</div>' +
          '</section>' +
        '</div>' +
      '</details>' +
      '<blockquote class="pullquote">«الماء لا ينسى: لكل نهر وكل سد وكل قانون تاريخٌ يُروى»</blockquote>' +
    '</div>';
  }

  /* ---------------- publications ---------------- */
  function pubGroup(p) {
    if (p.type_ar && p.type_ar.indexOf('أطروحة') === 0) return 'thesis';
    return p.type;
  }
  var PUB_GROUPS = [
    { id: 'all', label: 'الكل' },
    { id: 'article', label: 'مقال' },
    { id: 'thesis', label: 'أطروحة' },
    { id: 'conference', label: 'مؤتمر' }
  ];
  function pubYear(p) {
    var m = String(p.meta || '').match(/\d{4}/);
    return m ? m[0] : '—';
  }
  function pubCard(p) {
    var group = pubGroup(p);
    var links = '';
    if (p.url) links += '<a href="' + esc(safeUrl(p.url)) + '" target="_blank" rel="noopener">النص الكامل</a>';
    if (p.doi) links += '<a href="' + esc(safeUrl(p.doi)) + '" target="_blank" rel="noopener">DOI</a>';
    return '<article class="pub" data-type="' + group + '">' +
      '<div class="pub-top"><span class="tag">' + esc(p.type_ar) + '</span><span class="pub-year">' + esc(pubYear(p)) + '</span></div>' +
      '<h3><button type="button" data-open-pub="' + esc(p.id) + '" style="text-align:start">' + esc(p.title) + '</button></h3>' +
      '<p class="pub-authors">' + esc(p.authors) + '</p>' +
      '<p class="pub-summary">' + esc(p.summary) + '</p>' +
      '<div class="pub-foot"><span>' + esc(p.meta2) + '</span>' +
        '<span class="pub-links">' + (links || '<span class="pub-soon">غير منشورة</span>') + '</span>' +
      '</div>' +
    '</article>';
  }
  function bodyPubs() {
    var counts = { all: D.publications.length };
    PUB_GROUPS.forEach(function (g) { if (g.id !== 'all') counts[g.id] = D.publications.filter(function (p) { return pubGroup(p) === g.id; }).length; });
    var chips = PUB_GROUPS.map(function (g) {
      return '<button type="button" class="chip' + (g.id === state.pubFilter ? ' is-on' : '') + '" data-filter="' + g.id + '" aria-pressed="' + (g.id === state.pubFilter) + '">' +
        g.label + ' <b>' + counts[g.id] + '</b></button>';
    }).join('');
    return '<div class="section-body" data-section="publications">' +
      '<div class="filters" role="group" aria-label="تصفية المنشورات">' + chips + '</div>' +
      '<div class="pub-grid" data-pub-grid>' + D.publications.map(pubCard).join('') + '</div>' +
      '<p class="pub-empty" data-pub-empty hidden>لا منشور يطابق هذا التصنيف.</p>' +
    '</div>';
  }

  /* ---------------- library ---------------- */
  function libRows() {
    return D.library.map(function (b) {
      var text = norm([b.title, b.meta, b.tag, b.desc, b.titleEn, b.authorEn, b.descEn, b.year].join(' '));
      return '<details class="lib-row" data-kind="' + esc(b.kind) + '" data-num="' + esc(b.num) + '" data-text="' + esc(text) + '">' +
        '<summary>' +
          '<span class="lib-num">' + esc(b.num) + '</span>' +
          '<span class="lib-main"><span class="lib-title">' + esc(b.title) + '</span><span class="lib-meta">' + esc(b.meta) + '</span></span>' +
          '<span class="lib-tag">' + esc(b.tag) + '</span>' +
          '<span class="lib-chev" aria-hidden="true">+</span>' +
        '</summary>' +
        '<div class="lib-body">' +
          '<p class="ar">' + esc(b.desc) + '</p>' +
          '<p class="en" lang="en" dir="ltr">' + esc(b.descEn) + '</p>' +
          '<dl>' +
            '<div><dt>العنوان باللاتينية</dt><dd lang="en">' + esc(b.titleEn) + '</dd></div>' +
            '<div><dt>المؤلّف</dt><dd lang="en">' + esc(b.authorEn) + '</dd></div>' +
            '<div><dt>الزمن</dt><dd>' + esc(b.year) + '</dd></div>' +
          '</dl>' +
        '</div>' +
      '</details>';
    }).join('');
  }
  function bodyLibrary() {
    var kinds = {};
    D.library.forEach(function (b) { kinds[b.kind] = (kinds[b.kind] || 0) + 1; });
    var chips = '<button type="button" class="chip' + (state.libKind === 'all' ? ' is-on' : '') + '" data-kind="all" aria-pressed="' + (state.libKind === 'all') + '">الكل <b>' + D.library.length + '</b></button>';
    Object.keys(kinds).forEach(function (k) {
      chips += '<button type="button" class="chip' + (state.libKind === k ? ' is-on' : '') + '" data-kind="' + esc(k) + '" aria-pressed="' + (state.libKind === k) + '">' + esc(KIND_LABEL[k] || k) + ' <b>' + kinds[k] + '</b></button>';
    });
    return '<div class="section-body" data-section="water-library">' +
      '<div class="lib-toolbar">' +
        '<label class="lib-search"><svg aria-hidden="true"><use href="#i-search"></use></svg>' +
          '<input type="search" data-lib-q placeholder="ابحث في ' + D.library.length + ' مصدراً: العنوان، المؤلف، المجال…" value="' + esc(state.libQuery) + '" aria-label="البحث في مكتبة الماء">' +
        '</label>' +
        '<div class="chips" role="group" aria-label="تصفية المكتبة">' + chips + '</div>' +
        '<p class="lib-count" data-lib-count>' + D.library.length + ' من ' + D.library.length + ' مصدراً</p>' +
      '</div>' +
      '<div class="lib-list" data-lib-list>' + libRows() + '</div>' +
      '<p class="lib-empty" data-lib-empty hidden>لا مصدر يطابق البحث. جرّب كلمة أعمّ أو أزل التصفية.</p>' +
    '</div>';
  }
  function applyLib(root) {
    var list = $('[data-lib-list]', root);
    if (!list) return;
    var q = norm(state.libQuery);
    var shown = 0;
    $$('.lib-row', list).forEach(function (row) {
      var okKind = state.libKind === 'all' || row.getAttribute('data-kind') === state.libKind;
      var okQ = !q || row.getAttribute('data-text').indexOf(q) !== -1;
      var ok = okKind && okQ;
      row.hidden = !ok;
      if (ok) shown++;
    });
    var c = $('[data-lib-count]', root);
    if (c) c.textContent = shown + ' من ' + D.library.length + ' مصدراً';
    var empty = $('[data-lib-empty]', root);
    if (empty) empty.hidden = shown > 0;
  }

  /* ---------------- taxonomy ---------------- */
  function bodyTax() {
    var dom = D.domains.map(function (d) {
      return '<details class="dom" data-dom="' + esc(d.id) + '">' +
        '<summary><span><span class="dom-ar">' + esc(d.label_ar) + '</span><span class="dom-en">' + esc(d.label_en) + '</span></span>' +
          '<span class="dom-count">' + d.count + ' مصطلحاً</span></summary>' +
        '<div class="dom-body">' + d.terms.map(function (t) { return '<span class="term">' + esc(t) + '</span>'; }).join('') + '</div>' +
      '</details>';
    }).join('');

    var reg = D.regions.map(function (r) {
      var links = (r.related || []).map(function (l) {
        return '<a href="' + esc(safeUrl(l.url)) + '">' + esc(l.title) + '</a>';
      }).join('');
      return '<article class="region" data-region="' + esc(r.id) + '">' +
        '<h3>' + esc(r.ar) + ' <span lang="en">' + esc(r.en) + '</span></h3>' +
        '<p>' + esc(r.summary) + '</p>' +
        '<div class="term-row">' + r.terms.map(function (t) { return '<span class="term">' + esc(t) + '</span>'; }).join('') + '</div>' +
        (links ? '<div class="region-links">' + links + '</div>' : '') +
      '</article>';
    }).join('');

    var src = D.sources.map(function (s) {
      var url = safeUrl(s.url);
      return '<article class="source-row" data-source="' + esc(s.id) + '">' +
        '<span class="tag tag-brass">' + esc(s.type) + '</span>' +
        '<div><h3>' + esc(s.title) + '</h3><p>' + esc(s.summary) + '</p></div>' +
        (url ? '<a class="go" href="' + esc(url) + '" target="_blank" rel="noopener">فتح ↗</a>' : '<span class="go">داخل الموقع</span>') +
      '</article>';
    }).join('');

    var domTotal = D.domains.reduce(function (a, d) { return a + d.count; }, 0);
    return '<div class="section-body" data-section="water-taxonomy">' +
      '<div class="tax-tabs" role="tablist" aria-label="أقسام جهاز المرجع">' +
        '<button type="button" role="tab" data-tax="domains" class="' + (state.taxTab === 'domains' ? 'is-on' : '') + '">المصطلحات <b>' + domTotal + '</b></button>' +
        '<button type="button" role="tab" data-tax="regions" class="' + (state.taxTab === 'regions' ? 'is-on' : '') + '">المناطق <b>' + D.regions.length + '</b></button>' +
        '<button type="button" role="tab" data-tax="sources" class="' + (state.taxTab === 'sources' ? 'is-on' : '') + '">المصادر <b>' + D.sources.length + '</b></button>' +
      '</div>' +
      '<div class="tax-pane" data-tax-pane="domains"' + (state.taxTab === 'domains' ? '' : ' hidden') + '>' + dom + '</div>' +
      '<div class="tax-pane" data-tax-pane="regions"' + (state.taxTab === 'regions' ? '' : ' hidden') + '>' +
        '<div class="region-grid">' + reg + '</div></div>' +
      '<div class="tax-pane" data-tax-pane="sources"' + (state.taxTab === 'sources' ? '' : ' hidden') + '>' + src + '</div>' +
    '</div>';
  }

  function bodyFor(id) {
    if (id === 'latest-news') return bodyNews();
    if (id === 'water-memory') return bodyMemory();
    if (id === 'research-topics') return bodyAxes();
    if (id === 'publications') return bodyPubs();
    if (id === 'water-library') return bodyLibrary();
    if (id === 'water-taxonomy') return bodyTax();
    return '';
  }

  function mount(container, id, mode) {
    container.innerHTML = secHead(id, mode) + bodyFor(id);
    if (id === 'water-library') {
      applyLib(container);
      var input = $('[data-lib-q]', container);
      if (input) {
        input.addEventListener('input', function () {
          state.libQuery = input.value;
          applyLib(container);
        });
      }
    }
    if (id === 'publications') applyPubs(container);
    if (id === 'water-taxonomy') applyTax(container);
  }

  function applyPubs(root) {
    var grid = $('[data-pub-grid]', root);
    if (!grid) return;
    var shown = 0;
    $$('.pub', grid).forEach(function (p) {
      var ok = state.pubFilter === 'all' || p.getAttribute('data-type') === state.pubFilter;
      p.hidden = !ok;
      if (ok) shown++;
    });
    $$('[data-filter]', root).forEach(function (b) {
      var on = b.getAttribute('data-filter') === state.pubFilter;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var empty = $('[data-pub-empty]', root);
    if (empty) empty.hidden = shown > 0;
  }

  function applyTax(root) {
    $$('[data-tax]', root).forEach(function (b) {
      var on = b.getAttribute('data-tax') === state.taxTab;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('[data-tax-pane]', root).forEach(function (p) {
      p.hidden = p.getAttribute('data-tax-pane') !== state.taxTab;
    });
  }

  /* ---------------- clepsydra ---------------- */
  var DIAL = { cx: 300, cy: 300, rOut: 276, rIn: 236, rText: 238, start: -60, step: 60 };

  function polar(r, deg) {
    var rad = deg * Math.PI / 180;
    return [DIAL.cx + r * Math.cos(rad), DIAL.cy + r * Math.sin(rad)];
  }
  function arc(a1, a2) {
    var po1 = polar(DIAL.rOut, a1), po2 = polar(DIAL.rOut, a2);
    var pi2 = polar(DIAL.rIn, a2), pi1 = polar(DIAL.rIn, a1);
    var large = (a2 - a1) > 180 ? 1 : 0;
    return 'M' + po1[0].toFixed(2) + ' ' + po1[1].toFixed(2) +
      ' A' + DIAL.rOut + ' ' + DIAL.rOut + ' 0 ' + large + ' 1 ' + po2[0].toFixed(2) + ' ' + po2[1].toFixed(2) +
      ' L' + pi2[0].toFixed(2) + ' ' + pi2[1].toFixed(2) +
      ' A' + DIAL.rIn + ' ' + DIAL.rIn + ' 0 ' + large + ' 0 ' + pi1[0].toFixed(2) + ' ' + pi1[1].toFixed(2) + ' Z';
  }

  function buildDial() {
    var host = $('#clepDial');
    if (!host) return;
    var ticks = '';
    for (var a = 0; a < 360; a += 5) {
      var major = a % 30 === 0;
      var p1 = polar(major ? 283 : 286, a), p2 = polar(293, a);
      ticks += '<line class="dial-tick' + (major ? ' major' : '') + '" x1="' + p1[0].toFixed(1) + '" y1="' + p1[1].toFixed(1) + '" x2="' + p2[0].toFixed(1) + '" y2="' + p2[1].toFixed(1) + '"/>';
    }
    var arcs = D.sections.map(function (s, i) {
      var c = DIAL.start + i * DIAL.step;
      return '<path class="dial-arc" data-arc="' + i + '" d="' + arc(c - 28, c + 28) + '"/>';
    }).join('');

    host.innerHTML =
      '<svg viewBox="0 0 600 600" aria-hidden="true">' +
        '<circle class="dial-ring" cx="300" cy="300" r="297"/>' +
        '<circle class="dial-ring inner" cx="300" cy="300" r="205"/>' +
        '<g class="dial-ticks">' + ticks + '</g>' +
        '<g class="dial-arcs">' + arcs + '</g>' +
        '<g class="dial-needle" data-needle style="transform:rotate(30deg)">' +
          '<line x1="300" y1="300" x2="300" y2="84"/>' +
          '<circle cx="300" cy="300" r="4"/>' +
          '<circle cx="300" cy="84" r="2.6"/>' +
        '</g>' +
      '</svg>' +
      '<div class="clep-hub" id="clepHub" style="--level:.33">' +
        '<div class="clep-water" aria-hidden="true"></div>' +
        '<div class="clep-hub-inner"><span class="clep-hub-num" data-hub-num>02</span>' +
          '<span class="clep-hub-label">محطة</span>' +
          '<span class="clep-hub-count" data-hub-count>6 أحداث</span>' +
        '</div>' +
      '</div>' +
      D.sections.map(function (s, i) {
        var a = DIAL.start + i * DIAL.step;
        var x = 50 + (DIAL.rText / 600) * 100 * Math.cos(a * Math.PI / 180);
        var y = 50 + (DIAL.rText / 600) * 100 * Math.sin(a * Math.PI / 180);
        return '<button type="button" class="station" data-go="' + s.id + '" style="--x:' + x.toFixed(2) + '%;--y:' + y.toFixed(2) + '%" aria-current="false">' +
          '<span class="s-top"><span class="s-dot" aria-hidden="true"></span><span class="s-num">' + s.num + '</span></span>' +
          '<span class="s-label">' + esc(s.title) + '</span>' +
          '<span class="s-en" lang="en">' + esc(s.title_en) + '</span>' +
        '</button>';
      }).join('');
  }

  function buildSeals() {
    var host = $('#clepSeals');
    if (!host) return;
    host.innerHTML = D.sections.map(function (s) {
      return '<button type="button" class="clep-seal" data-go="' + s.id + '">' +
        '<span class="n">' + s.num + '</span><span class="t">' + esc(s.title) + '</span></button>';
    }).join('');
  }

  function paintDialState() {
    var idx = ORDER.indexOf(state.sec.clepsydra);
    if (idx < 0) idx = 0;
    $$('#clepDial .station').forEach(function (b) {
      var on = b.getAttribute('data-go') === state.sec.clepsydra;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-current', on ? 'true' : 'false');
    });
    $$('#clepSeals .clep-seal').forEach(function (b) {
      b.classList.toggle('is-on', b.getAttribute('data-go') === state.sec.clepsydra);
    });
    $$('#clepDial .dial-arc').forEach(function (p, i) {
      p.classList.toggle('is-on', i === idx);
      p.classList.toggle('is-near', Math.abs(i - idx) === 1);
    });
    var needle = $('#clepDial [data-needle]');
    if (needle) needle.style.transform = 'rotate(' + (30 + idx * 60) + 'deg)';
    var hub = $('#clepHub');
    if (hub) hub.style.setProperty('--level', String((idx + 1) / 6));
    var s = SEC[ORDER[idx]];
    var num = $('#clepDial [data-hub-num]');
    if (num) num.textContent = s.num;
    var cnt = $('#clepDial [data-hub-count]');
    if (cnt) cnt.textContent = COUNTS[s.id] + ' ' + UNITS[s.id];
  }

  function paintClep() {
    var id = state.sec.clepsydra;
    var basin = $('#clepBasin');
    if (!basin) return;
    mount(basin, id, 'clep');
    paintDialState();
    var next = $('[data-act="next-section"]');
    if (next) {
      var i = ORDER.indexOf(id);
      var n = SEC[ORDER[(i + 1) % ORDER.length]];
      next.innerHTML = 'المحطة التالية: ' + n.title + ' <svg width="16" height="16" aria-hidden="true"><use href="#i-arrow"></use></svg>';
    }
  }

  /* ---------------- cabinet ---------------- */
  function buildCabinet() {
    var grid = $('#cabGrid');
    if (!grid) return;
    grid.innerHTML = D.sections.map(function (s) {
      return '<button type="button" class="drawer" data-open-drawer="' + s.id + '" data-section="' + s.id + '">' +
        '<span class="drawer-top"><span class="drawer-no">' + s.num + '</span><span class="drawer-en" lang="en">' + esc(s.title_en) + '</span></span>' +
        '<span class="drawer-plate"><span class="drawer-title">' + esc(s.title) + '</span><span class="drawer-meta">' + s.num + ' · خزانة الماء في تاريخ المغرب</span></span>' +
        '<svg class="drawer-motif" aria-hidden="true"><use href="#i-' + s.motif + '"></use></svg>' +
        '<span class="drawer-foot"><span class="cnt"><b>' + COUNTS[s.id] + '</b>' + UNITS[s.id] + '</span><span class="drawer-handle" aria-hidden="true"></span></span>' +
      '</button>';
    }).join('');
    var total = $('#cabTotal');
    if (total) total.textContent = '55';
  }

  var cabIndex = {};
  function buildCabIndex() {
    cabIndex = {
      'latest-news': D.news.map(function (n) { return norm(n.title + ' ' + n.summary + ' ' + n.type); }),
      'water-memory': D.events.map(function (e) { return norm(e.title + ' ' + e.summary + ' ' + e.place + ' ' + e.gdisplay); }),
      'research-topics': D.axes.map(function (a) { return norm(a.title + ' ' + a.desc + ' ' + a.terms.join(' ')); }),
      'publications': D.publications.map(function (p) { return norm(p.title + ' ' + p.summary + ' ' + p.authors + ' ' + p.meta); }),
      'water-library': D.library.map(function (b) { return norm(b.title + ' ' + b.meta + ' ' + b.desc + ' ' + b.tag); }),
      'water-taxonomy': D.domains.map(function (d) { return norm(d.label_ar + ' ' + d.label_en + ' ' + d.terms.join(' ')); })
        .concat(D.regions.map(function (r) { return norm(r.ar + ' ' + r.en + ' ' + r.summary + ' ' + r.terms.join(' ')); }))
        .concat(D.sources.map(function (s) { return norm(s.title + ' ' + s.summary + ' ' + s.type); }))
    };
  }

  function openDrawer(id) {
    var panel = $('#cabDrawer');
    if (!panel) return;
    var s = SEC[id];
    state.sec.cabinet = id;
    $('#cabCrumb').textContent = s.num + ' · ' + s.title;
    $('#cabSheetBody').innerHTML = '<div data-cab-slot></div>';
    mount($('[data-cab-slot]', $('#cabSheetBody')), id, 'cab');
    $$('#cabGrid .drawer').forEach(function (d) { d.classList.toggle('is-open', d.getAttribute('data-open-drawer') === id); });
    panel.hidden = false;
    document.body.classList.add('is-locked');
    requestAnimationFrame(function () { panel.classList.add('is-shown'); });
    var close = $('[data-act="close-drawer"]', panel);
    if (close) close.focus();
    updateHash();
  }

  function closeDrawer(silent) {
    var panel = $('#cabDrawer');
    if (!panel || panel.hidden) return;
    panel.classList.remove('is-shown');
    document.body.classList.remove('is-locked');
    state.sec.cabinet = null;
    $$('#cabGrid .drawer').forEach(function (d) { d.classList.remove('is-open'); });
    window.setTimeout(function () { panel.hidden = true; }, silent ? 0 : 320);
    if (!silent) updateHash();
  }

  function filterCabinet(q) {
    var query = norm(q);
    var total = 0;
    $$('#cabGrid .drawer').forEach(function (d) {
      var id = d.getAttribute('data-section');
      var n = 0;
      if (query) {
        (cabIndex[id] || []).forEach(function (t) { if (t.indexOf(query) !== -1) n++; });
      } else {
        n = COUNTS[id];
      }
      d.hidden = !!query && n === 0;
      d.classList.toggle('is-hit', !!query && n > 0);
      var cnt = $('.cnt', d);
      if (cnt) cnt.innerHTML = '<b>' + n + '</b>' + (query ? ' نتيجة' : UNITS[id]);
      total += n;
    });
    var t = $('#cabTotal');
    if (t) t.textContent = String(total);
  }

  /* ---------------- observatory ---------------- */
  function buildObsNav() {
    var nav = $('#obsNav');
    if (!nav) return;
    nav.innerHTML = '<p class="obs-nav-label">الأقسام</p>' +
      '<button type="button" data-go="home"><span class="n">⌂</span><span class="t">نظرة عامة</span><span class="c">—</span></button>' +
      D.sections.map(function (s) {
        return '<button type="button" data-go="' + s.id + '"><span class="n">' + s.num + '</span><span class="t">' + esc(s.title) + '</span><span class="c">' + COUNTS[s.id] + '</span></button>';
      }).join('');
  }

  function nextEvent() {
    var t = today();
    var todayKey = t.month * 100 + t.day;
    var exact = D.events.filter(function (e) { return e.m && e.d; }).sort(function (a, b) { return (a.m * 100 + a.d) - (b.m * 100 + b.d); });
    for (var i = 0; i < exact.length; i++) if (exact[i].m * 100 + exact[i].d > todayKey) return exact[i];
    return exact[0];
  }

  function obsHome() {
    var t = today();
    var e = eventById(state.memory);
    var n = D.news[0];
    var nx = nextEvent();
    var topDomain = D.domains.slice().sort(function (a, b) { return b.count - a.count; })[0];
    var book = D.library[0];
    return '<div class="obs-home">' +
      '<section class="obs-hero">' +
        '<p class="eyebrow">بوابة معرفية · المغرب الوسيط</p>' +
        '<h2>الماءُ لا ينسى،<br><em>ونحن نُوثّق أثره.</em></h2>' +
        '<p>مستجدات البحث، وأرشيفٌ يومي موثّق، وخمسة محاور، ومنشورات محكّمة، ومكتبة، ومعجم. مدخل واحد يربط الخبر بالوثيقة، ويحفظ لكل معلومة موضعها ومصدرها.</p>' +
        '<div class="obs-hero-actions"><button type="button" class="btn btn-solid" data-go="water-memory">ادخل ذاكرة الماء</button>' +
          '<button type="button" class="btn btn-line" data-go="water-library">ابحث في المكتبة</button></div>' +
        '<div class="obs-stats"><span><b>6</b> أحداث موثّقة</span><span><b>16</b> مصدراً</span><span><b>4</b> منشورات</span><span><b>23</b> مدخلاً مرجعياً</span></div>' +
      '</section>' +
      '<div class="obs-feature">' +
        '<article class="obs-feature-card"><p class="eyebrow">من ذاكرة الماء</p>' +
          '<h3>' + esc(e.title) + '</h3><p>' + esc(e.summary) + '</p>' +
          '<p class="meta">' + esc(e.gdisplay) + ' · ' + esc(e.place) + ' · ' + (e.precision === 'exact_day' ? 'تاريخ يومي دقيق' : 'سنة فقط') + '</p>' +
          '<div class="obs-hero-actions"><button type="button" class="btn btn-line" data-open-event="' + esc(e.id) + '">ملف الحدث</button></div>' +
        '</article>' +
        '<div class="obs-quick">' +
          '<button type="button" data-go="latest-news">المستجدات <span>01</span></button>' +
          '<button type="button" data-go="research-topics">محاور البحث والمنهج <span>03</span></button>' +
          '<button type="button" data-go="publications">المنشورات <span>04</span></button>' +
          '<button type="button" data-go="water-taxonomy">المعجم والمناطق والمصادر <span>06</span></button>' +
        '</div>' +
      '</div>' +
      '<div class="obs-feature">' +
        '<article class="obs-feature-card"><p class="eyebrow">آخر مستجد</p>' +
          (n ? '<h3>' + esc(n.title) + '</h3><p>' + esc(n.summary) + '</p><p class="meta">' + esc(n.type) + ' · ' + esc(n.date) + '</p>' : '<p>لا مستجدات منشورة.</p>') +
        '</article>' +
        '<article class="obs-feature-card"><p class="eyebrow">من جهاز المرجع</p>' +
          '<h3>' + esc(topDomain.label_ar) + '</h3>' +
          '<p>' + topDomain.count + ' مصطلحاً في هذا المجال، من بينها: ' + esc(topDomain.terms.join(' · ')) + '.</p>' +
          '<p class="meta">مجموع المصطلحات في المعجم: ' + D.domains.reduce(function (a, d) { return a + d.count; }, 0) + '</p>' +
          '<div class="obs-hero-actions"><button type="button" class="btn btn-line" data-tax-jump="domains">تصفّح المعجم</button></div>' +
        '</article>' +
      '</div>' +
      '<div class="obs-feature">' +
        '<article class="obs-feature-card"><p class="eyebrow">من المكتبة</p><h3>' + esc(book.title) + '</h3>' +
          '<p>' + esc(book.desc) + '</p><p class="meta">' + esc(book.meta) + '</p>' +
          '<div class="obs-hero-actions"><button type="button" class="btn btn-line" data-open-lib="' + esc(book.num) + '">افتح البطاقة</button></div>' +
        '</article>' +
        '<article class="obs-feature-card"><p class="eyebrow">المحطة القادمة في التقويم</p>' +
          '<h3>' + esc(nx.title) + '</h3><p>' + esc(nx.gdisplay) + ' · ' + esc(nx.place) + '</p>' +
          '<p class="meta">' + esc(nx.summary) + '</p>' +
        '</article>' +
      '</div>' +
    '</div>';
  }

  function obsRail() {
    var rail = $('#obsRail');
    if (!rail) return;
    var t = today();
    var nx = nextEvent();
    var e = eventById(state.memory);
    var latest = D.events.slice().sort(function (a, b) { return b.y - a.y; })[0];
    rail.innerHTML =
      '<article class="rail-card">' +
        '<p class="eyebrow">اليوم في الأرشيف</p>' +
        '<div class="rail-today"><b>' + t.day + ' ' + MONTHS[t.month - 1] + '</b><span>' + t.year + '</span></div>' +
        '<p class="rail-empty"><b>لا حدث منشور</b> في هذا اليوم. القاعدة: لا نملأ الفراغ بواقعة غير مثبتة.</p>' +
        '<button type="button" class="rail-next" data-go="water-memory"><span>المحطة القادمة</span>' + esc(nx.gdisplay) + ' — ' + esc(eventTitleShort(nx)) + '</button>' +
      '</article>' +
      '<article class="rail-card">' +
        '<p class="eyebrow">أحدث حدث</p>' +
        '<p class="rail-book">' + esc(eventTitleShort(latest)) + '</p>' +
        '<p>' + esc(latest.place) + ' · ' + esc(latest.gdisplay) + '</p>' +
        '<button type="button" class="rail-next" data-open-event="' + esc(latest.id) + '"><span>افتح الملف</span>المصدر: ' + esc(latest.srcTitle) + '</button>' +
      '</article>' +
      '<article class="rail-card">' +
        '<p class="eyebrow">بطاقة المكتبة</p>' +
        '<p class="rail-book">' + esc(D.library[5].title) + '</p>' +
        '<p>' + esc(D.library[5].meta) + '</p>' +
        '<button type="button" class="rail-next" data-open-lib="' + esc(D.library[5].num) + '"><span>فتح البطاقة</span>' + esc(D.library[5].tag) + '</button>' +
      '</article>' +
      '<article class="rail-card">' +
        '<p class="eyebrow">قاعدة التحرير</p>' +
        '<p class="rail-rule">كل حدث يحمل <b>status: published</b> و<b>review: approved</b>، ولا يُدرج حدث بيوم غير مثبت. الفراغ في الأرشيف معلومة، لا خطأ يُملأ.</p>' +
      '</article>';
  }

  function paintObs() {
    var id = state.sec.observatory;
    var canvas = $('#obsCanvas');
    if (!canvas) return;
    if (id === 'home') {
      canvas.innerHTML = obsHome();
      var crumb = $('#obsCrumb');
      if (crumb) crumb.textContent = 'نظرة عامة';
    } else {
      canvas.innerHTML = '<div data-obs-slot></div>';
      mount($('[data-obs-slot]', canvas), id, 'obs');
      var c = $('#obsCrumb');
      if (c) c.textContent = SEC[id].num + ' · ' + SEC[id].title;
    }
    $$('#obsNav [data-go]').forEach(function (b) {
      b.setAttribute('aria-current', b.getAttribute('data-go') === id ? 'true' : 'false');
    });
    obsRail();
  }

  /* ---------------- search index + palette ---------------- */
  function buildIndex() {
    var items = [];
    D.news.forEach(function (n) { items.push({ kind: 'مستجد', title: n.title, sub: n.type + ' · ' + n.date, go: 'latest-news', focus: '.news-main' }); });
    D.events.forEach(function (e) { items.push({ kind: 'حدث', title: e.title, sub: e.gdisplay + ' · ' + e.place, open: 'event', id: e.id }); });
    D.axes.forEach(function (a, i) { items.push({ kind: 'محور', title: a.title, sub: a.short, go: 'research-topics', focus: '[data-axis="' + i + '"]' }); });
    D.publications.forEach(function (p) { items.push({ kind: 'منشور', title: p.title, sub: p.type_ar + ' · ' + p.meta, open: 'pub', id: p.id }); });
    D.library.forEach(function (b) { items.push({ kind: 'مصدر', title: b.title, sub: b.meta, open: 'lib', id: b.num }); });
    D.domains.forEach(function (d) { items.push({ kind: 'مجال', title: d.label_ar, sub: d.count + ' مصطلحاً', tax: 'domains', focus: '[data-dom="' + d.id + '"]' }); });
    D.regions.forEach(function (r) { items.push({ kind: 'منطقة', title: r.ar, sub: r.en, tax: 'regions', focus: '[data-region="' + r.id + '"]' }); });
    D.sources.forEach(function (s) { items.push({ kind: 'وثيقة', title: s.title, sub: s.type, tax: 'sources', focus: '[data-source="' + s.id + '"]' }); });
    items.forEach(function (it) { it.search = norm(it.title + ' ' + it.sub + ' ' + it.kind); });
    return items;
  }
  var INDEX = buildIndex();

  var paletteState = { filtered: [], active: 0 };

  function renderPalette() {
    var list = $('#paletteList');
    var v = norm($('#paletteInput').value);
    paletteState.filtered = INDEX.filter(function (it) { return !v || it.search.indexOf(v) !== -1; }).slice(0, 14);
    if (paletteState.active >= paletteState.filtered.length) paletteState.active = 0;
    if (!paletteState.filtered.length) {
      list.innerHTML = '<p class="palette-empty">لا نتيجة مطابقة. جرّب «خطارة»، «سد»، «الاستقصا»، «نوبة».</p>';
      return;
    }
    list.innerHTML = paletteState.filtered.map(function (it, i) {
      return '<button type="button" class="palette-item" role="option" aria-selected="' + (i === paletteState.active) + '" data-palette="' + i + '">' +
        '<span class="palette-kind">' + esc(it.kind) + '</span>' +
        '<span><span class="palette-title">' + esc(it.title) + '</span><span class="palette-sub" style="display:block">' + esc(it.sub) + '</span></span>' +
        '<span class="mono" style="color:var(--muted)">↗</span>' +
      '</button>';
    }).join('');
  }

  function openPalette() {
    var p = $('#palette');
    if (!p) return;
    state.lastFocus = document.activeElement;
    p.hidden = false;
    document.body.classList.add('is-locked');
    var input = $('#paletteInput');
    input.value = '';
    paletteState.active = 0;
    renderPalette();
    input.focus();
  }
  function closePalette() {
    var p = $('#palette');
    if (!p || p.hidden) return;
    p.hidden = true;
    document.body.classList.remove('is-locked');
    if (state.lastFocus && state.lastFocus.focus) state.lastFocus.focus();
  }

  function runIndexItem(it) {
    closePalette();
    if (it.open === 'event') { openEvent(it.id); return; }
    if (it.open === 'pub') { openPub(it.id); return; }
    if (it.open === 'lib') { openLib(it.id); return; }
    if (it.tax) { openTax(it.tax, it.focus); return; }
    go(it.go, it.focus);
  }

  /* ---------------- sheets ---------------- */
  function openSheet(html) {
    var s = $('#sheet');
    var body = $('#sheetBody');
    if (!s || !body) return;
    state.lastFocus = document.activeElement;
    body.innerHTML = html;
    s.hidden = false;
    document.body.classList.add('is-locked');
    var close = $('[data-act="close-sheet"]', s);
    if (close) close.focus();
  }
  function closeSheet() {
    var s = $('#sheet');
    if (!s || s.hidden) return;
    s.hidden = true;
    var drawer = $('#cabDrawer');
    if (!drawer || drawer.hidden) document.body.classList.remove('is-locked');
    if (state.lastFocus && state.lastFocus.focus) state.lastFocus.focus();
  }

  function openEvent(id) {
    var e = eventById(id);
    if (!e) return;
    var precision = e.precision === 'exact_day' ? 'يوم محدّد' : 'سنة فقط';
    openSheet(
      '<p class="sheet-kicker">ذاكرة الماء · ملف حدث</p>' +
      '<h2 class="sheet-title" id="sheetTitle">' + esc(e.title) + '</h2>' +
      '<div class="sheet-meta"><span class="tag">' + precision + '</span><span>' + esc(e.gdisplay) + '</span>' +
        (e.gfr ? '<span class="mono" dir="ltr">' + esc(e.gfr) + '</span>' : '') + '<span>' + esc(e.place) + '</span></div>' +
      '<p class="sheet-text">' + esc(e.summary) + '</p>' +
      '<dl class="sheet-facts">' +
        '<div><dt>المكان</dt><dd>' + esc(e.place) + '</dd></div>' +
        '<div><dt>الضبط الزمني</dt><dd>' + precision + '</dd></div>' +
        '<div><dt>السنة</dt><dd>' + esc(e.year) + '</dd></div>' +
      '</dl>' +
      '<p class="sheet-text" style="font-size:.82rem;color:var(--muted)">المصدر: ' + esc(e.srcTitle) + '</p>' +
      '<div class="sheet-actions">' +
        (e.srcUrl ? '<a class="btn btn-solid" href="' + esc(safeUrl(e.srcUrl)) + '" target="_blank" rel="noopener">فتح النص المصدر ↗</a>' : '') +
        '<button type="button" class="btn btn-line" data-act="close-sheet">إغلاق</button>' +
      '</div>'
    );
  }

  function openPub(id) {
    var p = D.publications.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    openSheet(
      '<p class="sheet-kicker">المنشورات · ' + esc(p.type_ar) + '</p>' +
      '<h2 class="sheet-title" id="sheetTitle">' + esc(p.title) + '</h2>' +
      '<div class="sheet-meta"><span class="tag">' + esc(pubYear(p)) + '</span><span>' + esc(p.authors) + '</span></div>' +
      '<p class="sheet-text">' + esc(p.summary) + '</p>' +
      '<dl class="sheet-facts">' +
        '<div><dt>الوعاء</dt><dd>' + esc(p.meta) + '</dd></div>' +
        '<div><dt>التفاصيل</dt><dd>' + esc(p.meta2) + '</dd></div>' +
      '</dl>' +
      '<div class="sheet-actions">' +
        (p.url ? '<a class="btn btn-solid" href="' + esc(safeUrl(p.url)) + '" target="_blank" rel="noopener">النص الكامل ↗</a>' : '') +
        (p.doi ? '<a class="btn btn-line" href="' + esc(safeUrl(p.doi)) + '" target="_blank" rel="noopener">DOI ↗</a>' : '') +
        (!p.url && !p.doi ? '<span class="pub-soon">نسخة غير منشورة — تُطلب من الباحث</span>' : '') +
        '<button type="button" class="btn btn-ghost" data-act="close-sheet">إغلاق</button>' +
      '</div>'
    );
  }

  function openAbout() {
    openSheet(
      '<p class="sheet-kicker">عن خزانة الماء في تاريخ المغرب</p>' +
      '<h2 class="sheet-title" id="sheetTitle">خزانة الماء في تاريخ المغرب</h2>' +
      '<p class="sheet-text">بوابة معرفية واحدة تجمع المستجدات وذاكرة الماء ومحاور البحث والمنشورات ومكتبة الماء والمعجم والمناطق والمصادر. المحتوى مستخرج من ملفات الموقع الفعلية، وكل بطاقة تحمل مصدرها أو رابطها الأصلي.</p>' +
      '<dl class="sheet-facts">' +
        '<div><dt>ذاكرة الماء</dt><dd>لا يُنشر فيها إلا حدث بـ status: published و review.status: approved، وبتاريخ ميلادي صحيح. لا نملأ يوماً فارغاً بواقعة غير مثبتة.</dd></div>' +
        '<div><dt>جهاز المرجع</dt><dd>اثنان وخمسون مصطلحاً في ستة مجالات، وتسع مناطق، وثماني بطاقات لمصادر ووثائق.</dd></div>' +
        '<div><dt>المنشورات</dt><dd>مقالات وأطروحات ومساهمات في مؤتمرات، مع روابط النصوص الكاملة وDOI حيث تتوفر.</dd></div>' +
      '</dl>' +
      '<p class="sheet-text" style="font-size:.82rem;color:var(--muted)">للتنقل استخدم المزولة أو شريط الأقسام، وللبحث الشامل اضغط Ctrl/⌘ + K.</p>' +
      '<div class="sheet-actions"><button type="button" class="btn btn-solid" data-act="close-sheet">فهمت</button></div>'
    );
  }

  /* ---------------- navigation ---------------- */
  function updateHash() {
    var id = state.sec[state.mode];
    var h = '#/' + state.mode + (id ? '/' + id : '');
    if (location.hash !== h) {
      try { history.replaceState(null, '', h); } catch (err) { location.hash = h; }
    }
  }

  function scrollToCanvas() {
    if (state.mode === 'observatory') window.scrollTo({ top: 0, behavior: 'smooth' });
    else if (state.mode === 'clepsydra' && window.innerWidth <= 900) {
      var b = $('#clepBasin');
      if (b) window.scrollTo({ top: b.getBoundingClientRect().top + window.pageYOffset - 70, behavior: 'smooth' });
    }
  }

  function go(id, focusSel) {
    if (!SEC[id]) return;
    state.sec[state.mode] = id;
    if (state.mode === 'clepsydra') paintClep();
    if (state.mode === 'observatory') paintObs();
    if (state.mode === 'cabinet') openDrawer(id);
    updateHash();
    scrollToCanvas();
    if (focusSel) window.setTimeout(function () { focusItem(focusSel); }, 80);
  }

  function paintMode() {
    paintClep();
  }

  function setMode(mode) {
    if (['clepsydra', 'cabinet', 'observatory'].indexOf(mode) === -1) mode = 'clepsydra';
    state.mode = mode;
    document.body.setAttribute('data-mode', mode);
    $$('[data-mode-panel]').forEach(function (p) {
      var on = p.getAttribute('data-mode-panel') === mode;
      p.hidden = !on;
      p.classList.toggle('is-on', on);
    });
    $$('[data-mode-btn]').forEach(function (b) {
      b.setAttribute('aria-selected', b.getAttribute('data-mode-btn') === mode ? 'true' : 'false');
    });
    paintMode();
    updateHash();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function parseHash() {
    var raw = (location.hash || '').replace(/^#\/?/, '');
    var parts = raw.split('/').filter(Boolean);
    var first = parts[0] || '';
    var id = null, tab = null, focus = null, top = false;

    if (first === 'clepsydra' || first === 'cabinet' || first === 'observatory') {
      if (parts[1] && SEC[parts[1]]) id = parts[1];
    } else if (first) {
      var mapped = LEGACY[first];
      if (first === 'top') {
        top = true;
      } else if (mapped) {
        id = mapped;
        if (first === 'water-terms') tab = 'domains';
        if (first === 'water-regions') tab = 'regions';
        if (first === 'water-sources') tab = 'sources';
        if (first === 'methodology') focus = '.method';
        if (first === 'axis-khattara') focus = '[data-axis="0"]';
      }
    }

    if (id) state.sec.clepsydra = id;
    if (tab) state.taxTab = tab;
    state.mode = 'clepsydra';
    state.parsedFocus = focus;
    state.parsedTop = top;
    return parts;
  }

  function applyParsedAnchors() {
    if (state.parsedTop) {
      state.parsedTop = false;
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    var sel = state.parsedFocus;
    if (sel) {
      state.parsedFocus = null;
      window.setTimeout(function () { focusItem(sel); }, 80);
    }
  }

  function focusItem(sel) {
    var root = $('.mode.is-on');
    if (!root) return;
    var el = $(sel, root);
    if (!el) return;
    if (el.tagName === 'DETAILS') el.open = true;
    el.classList.add('is-flash');
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(function () { el.classList.remove('is-flash'); }, 1300);
  }

  function openLib(num) {
    go('water-library', '.lib-row[data-num="' + num + '"]');
  }
  function openTax(tab, focusSel) {
    state.taxTab = tab;
    go('water-taxonomy');
    window.setTimeout(function () { focusItem(focusSel); }, 120);
  }

  /* ---------------- events ---------------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-go],[data-act],[data-open-event],[data-open-pub],[data-open-lib],[data-tax-jump],[data-filter],[data-kind],[data-tax],[data-open-drawer],[data-select-event],[data-mode-btn],[data-palette]');
    if (!el) return;

    if (el.hasAttribute('data-mode-btn')) {
      setMode(el.getAttribute('data-mode-btn'));
      return;
    }
    if (el.hasAttribute('data-palette')) {
      closePalette();
      runIndexItem(paletteState.filtered[parseInt(el.getAttribute('data-palette'), 10)]);
      return;
    }
    if (el.hasAttribute('data-go')) {
      e.preventDefault();
      go(el.getAttribute('data-go'));
      return;
    }
    if (el.hasAttribute('data-open-drawer')) { openDrawer(el.getAttribute('data-open-drawer')); return; }
    if (el.hasAttribute('data-open-event')) { openEvent(el.getAttribute('data-open-event')); return; }
    if (el.hasAttribute('data-open-pub')) { openPub(el.getAttribute('data-open-pub')); return; }
    if (el.hasAttribute('data-open-lib')) { openLib(el.getAttribute('data-open-lib')); return; }
    if (el.hasAttribute('data-tax-jump')) { openTax(el.getAttribute('data-tax-jump')); return; }
    if (el.hasAttribute('data-select-event')) {
      var id = el.getAttribute('data-select-event');
      state.memory = id;
      var root = $('.mode.is-on');
      if (root) {
        $$('.tl-node', root).forEach(function (n) { n.classList.toggle('is-on', n.getAttribute('data-select-event') === id); });
        var slot = $('[data-event-slot]', root);
        if (slot) slot.innerHTML = eventCard(eventById(id));
        var rowRoot = $('[data-section="water-memory"]', root);
        if (rowRoot) {
          var list = $('.archive-list', rowRoot);
          if (list) list.open = true;
        }
      }
      return;
    }
    if (el.hasAttribute('data-filter')) {
      state.pubFilter = el.getAttribute('data-filter');
      var r = $('.mode.is-on');
      if (r) applyPubs(r);
      return;
    }
    if (el.hasAttribute('data-kind')) {
      state.libKind = el.getAttribute('data-kind');
      var rr = $('.mode.is-on');
      if (rr) {
        $$('[data-kind]', rr).forEach(function (b) {
          if (b.classList.contains('chip')) {
            var on = b.getAttribute('data-kind') === state.libKind;
            b.classList.toggle('is-on', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
          }
        });
        applyLib(rr);
      }
      return;
    }
    if (el.hasAttribute('data-tax')) {
      state.taxTab = el.getAttribute('data-tax');
      var rt = $('.mode.is-on');
      if (rt) applyTax(rt);
      return;
    }
    if (el.hasAttribute('data-act')) {
      var act = el.getAttribute('data-act');
      if (act === 'palette') openPalette();
      else if (act === 'close-sheet') closeSheet();
      else if (act === 'close-drawer') closeDrawer();
      else if (act === 'about') openAbout();
      else if (act === 'next-section') {
        var i = ORDER.indexOf(state.sec.clepsydra);
        go(ORDER[(i + 1) % ORDER.length]);
      }
      return;
    }
  });

  document.addEventListener('input', function (e) {
    if (e.target.id === 'cabQuery') filterCabinet(e.target.value);
    if (e.target.id === 'paletteInput') { paletteState.active = 0; renderPalette(); }
  });

  document.addEventListener('keydown', function (e) {
    var paletteOpen = !$('#palette').hidden;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (paletteOpen) closePalette(); else openPalette();
      return;
    }
    if (e.key === 'Escape') {
      if (paletteOpen) closePalette();
      else if (!$('#sheet').hidden) closeSheet();
      else {
        var cab = $('#cabDrawer');
        if (cab && !cab.hidden) closeDrawer();
      }
      return;
    }
    if (!paletteOpen) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      var n = paletteState.filtered.length;
      if (!n) return;
      paletteState.active = (paletteState.active + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
      renderPalette();
      var cur = $('#paletteList [aria-selected="true"]');
      if (cur) cur.scrollIntoView({ block: 'nearest' });
    }
    if (e.key === 'Enter') {
      var item = paletteState.filtered[paletteState.active];
      if (item) runIndexItem(item);
    }
  });

  $$('#sheet').forEach(function (s) {
    s.addEventListener('click', function (e) { if (e.target === s) closeSheet(); });
  });
  var paletteEl = $('#palette');
  if (paletteEl) paletteEl.addEventListener('click', function (e) { if (e.target === paletteEl) closePalette(); });

  var visitor = document.getElementById('visitorToggle');
  var fab = document.getElementById('studioFab');
  if (visitor) visitor.addEventListener('click', function () {
    $('#studio').hidden = true;
    if (fab) fab.hidden = false;
    document.body.classList.add('is-visitor');
  });
  if (fab) fab.addEventListener('click', function () {
    $('#studio').hidden = false;
    fab.hidden = true;
    document.body.classList.remove('is-visitor');
  });

  window.addEventListener('hashchange', function () {
    var parts = parseHash();
    document.body.setAttribute('data-mode', state.mode);
    $$('[data-mode-panel]').forEach(function (p) {
      var on = p.getAttribute('data-mode-panel') === state.mode;
      p.hidden = !on;
      p.classList.toggle('is-on', on);
    });
    $$('[data-mode-btn]').forEach(function (b) {
      b.setAttribute('aria-selected', b.getAttribute('data-mode-btn') === state.mode ? 'true' : 'false');
    });
    paintMode();
    applyParsedAnchors();
    if (parts[2]) {
      var ev = D.events.filter(function (x) { return x.id === parts[2]; })[0];
      if (ev) openEvent(ev.id);
    }
  });

  /* ---------------- boot ---------------- */
  var dateEl = $('#obsDate');
  if (dateEl) dateEl.textContent = today().label;
  buildDial();
  buildSeals();
  buildCabinet();
  buildCabIndex();
  buildObsNav();

  var parts = parseHash();
  document.body.setAttribute('data-mode', state.mode);
  $$('[data-mode-panel]').forEach(function (p) {
    var on = p.getAttribute('data-mode-panel') === state.mode;
    p.hidden = !on;
    p.classList.toggle('is-on', on);
  });
  $$('[data-mode-btn]').forEach(function (b) {
    b.setAttribute('aria-selected', b.getAttribute('data-mode-btn') === state.mode ? 'true' : 'false');
  });
  paintMode();
  updateHash();
  applyParsedAnchors();
  if (parts[2]) {
    var deep = D.events.filter(function (x) { return x.id === parts[2]; })[0];
    if (deep) window.setTimeout(function () { openEvent(deep.id); }, 120);
  }
})();
