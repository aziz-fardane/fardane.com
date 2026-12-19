/* ==========================================================================
   WATER ATLAS — interactive logic for #water-atlas
   No dependencies. The GeoJSON layer is fetched only when the map is opened.
   ========================================================================== */
(function () {
    'use strict';

    var root = document.getElementById('water-atlas');
    if (!root) return;
    var dataEl = document.getElementById('watlas-data');
    if (!dataEl) return;

    var DATA;
    try {
        DATA = JSON.parse(dataEl.textContent);
    } catch (err) {
        return;
    }
    if (!DATA || !DATA.scientists || !DATA.cities) return;

    var NS = 'http://www.w3.org/2000/svg';
    var LON0 = -12, LON1 = 76, LAT0 = 8, LAT1 = 55, W = 1000;

    function merc(lat) {
        return Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
    }
    var MY0 = merc(LAT1);
    var MY1 = merc(LAT0);
    var H = Math.round((W * (MY0 - MY1)) / (((LON1 - LON0) * Math.PI) / 180));

    function X(lon) { return ((lon - LON0) / (LON1 - LON0)) * W; }
    function Y(lat) { return ((MY0 - merc(lat)) / (MY0 - MY1)) * H; }

    var regionLabel = {};
    (DATA.regions || []).forEach(function (r) { regionLabel[r.key] = r.label; });

    var cityByName = {};
    DATA.cities.forEach(function (c) { cityByName[c.name] = c; });

    var scientists = DATA.scientists.filter(function (s) {
        return s && typeof s.year === 'number' && s.year > 0 &&
            Array.isArray(s.cities) && s.cities.length > 0;
    }).sort(function (a, b) {
        return a.year - b.year || String(a.name).localeCompare(String(b.name), 'ar');
    });
    if (!scientists.length) return;

    var state = {
        century: 13,
        field: 'all',
        region: 'all',
        selected: null,
        geo: null,
        loading: false,
        built: false
    };

    var range = document.getElementById('watlas-century');
    var centuryNum = document.getElementById('watlas-century-num');
    var bowlCentury = document.getElementById('watlas-bowl-century');
    var countEl = document.getElementById('watlas-count');
    var listEl = document.getElementById('watlas-list');
    var inlineEl = document.getElementById('watlas-detail-inline');
    var mapEl = document.getElementById('watlas-map');
    var statusEl = document.getElementById('watlas-map-status');
    var dialogEl = document.getElementById('watlas-dialog');
    var detailEl = document.getElementById('watlas-detail');
    var openBtn = document.getElementById('watlas-open');
    var closeBtn = document.getElementById('watlas-close');
    var waterRect = document.getElementById('watlas-bowl-water');
    var waterLine = document.getElementById('watlas-bowl-surface');

    var cityEls = {};
    var routeEl = null;

    function pad(n) { return n < 10 ? '0' + n : String(n); }

    function visible() {
        var maxY = state.century * 100;
        return scientists.filter(function (s) {
            return s.year <= maxY &&
                (state.field === 'all' || s.field === state.field) &&
                (state.region === 'all' || s.region === state.region);
        });
    }

    function lightCounts(list) {
        var counts = {};
        list.forEach(function (s) {
            s.cities.forEach(function (name) {
                if (cityByName[name]) counts[name] = (counts[name] || 0) + 1;
            });
        });
        return counts;
    }

    /* ---------------- bowl + ruler ---------------- */

    function setBowl(century) {
        var frac = Math.max(0, Math.min(1, (century - 3) / 10));
        var maxH = 98;
        var h = maxH * frac;
        var y = 156 - h;
        if (waterRect) {
            waterRect.setAttribute('y', y.toFixed(2));
            waterRect.setAttribute('height', h.toFixed(2));
        }
        if (waterLine) {
            waterLine.setAttribute('y1', y.toFixed(2));
            waterLine.setAttribute('y2', y.toFixed(2));
        }
    }

    function setCentury(value) {
        state.century = value;
        if (centuryNum) centuryNum.textContent = String(value);
        if (bowlCentury) bowlCentury.textContent = String(value);
        setBowl(value);
        renderAll();
    }

    /* ---------------- list ---------------- */

    function renderList() {
        var list = visible();
        if (state.selected && list.indexOf(state.selected) === -1) {
            state.selected = null;
        }
        listEl.innerHTML = '';

        if (!list.length) {
            var empty = document.createElement('li');
            empty.className = 'watlas-empty';
            empty.textContent = 'لا يوجد عالم يطابق هذا الاختيار.';
            listEl.appendChild(empty);
        } else {
            list.forEach(function (s, index) {
                var li = document.createElement('li');
                li.className = 'watlas-row';

                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'watlas-item';
                btn.setAttribute('data-key', s.url || s.name);
                btn.setAttribute('aria-pressed', state.selected === s ? 'true' : 'false');

                var no = document.createElement('span');
                no.className = 'watlas-item-no';
                no.textContent = pad(index + 1);

                var main = document.createElement('span');
                main.className = 'watlas-item-main';
                var nm = document.createElement('b');
                nm.textContent = s.name;
                var sub = document.createElement('span');
                sub.className = 'watlas-item-sub';
                sub.textContent = s.cities.join(' · ');
                main.appendChild(nm);
                main.appendChild(sub);

                var meta = document.createElement('span');
                meta.className = 'watlas-item-meta';
                var fld = document.createElement('span');
                fld.className = 'watlas-item-field';
                fld.textContent = s.field || '';
                var yr = document.createElement('span');
                yr.textContent = s.year + 'هـ';
                meta.appendChild(fld);
                meta.appendChild(yr);

                btn.appendChild(no);
                btn.appendChild(main);
                btn.appendChild(meta);
                btn.addEventListener('click', function () { select(s); });

                var file = document.createElement('a');
                file.className = 'watlas-file';
                file.href = s.url;
                file.textContent = 'الملف';
                file.setAttribute('aria-label', 'الملف: ' + s.name);

                li.appendChild(btn);
                li.appendChild(file);
                listEl.appendChild(li);
            });
        }

        if (countEl) {
            countEl.textContent = 'يظهر ' + list.length + ' من ' + scientists.length + ' عالمًا';
        }
    }

    function select(s) {
        state.selected = (state.selected === s) ? null : s;
        Array.prototype.forEach.call(listEl.querySelectorAll('.watlas-item'), function (btn) {
            var on = state.selected && btn.getAttribute('data-key') === (state.selected.url || state.selected.name);
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        renderInlineDetail();
        renderDialogDetail();
        updateMap();
    }

    function renderInlineDetail() {
        if (!inlineEl) return;
        if (!state.selected) {
            inlineEl.hidden = true;
            inlineEl.innerHTML = '';
            return;
        }
        var s = state.selected;
        inlineEl.hidden = false;
        inlineEl.innerHTML = '';

        var head = document.createElement('div');
        head.className = 'watlas-di-head';
        var nm = document.createElement('b');
        nm.textContent = s.name;
        var meta = document.createElement('span');
        meta.textContent = s.year + 'هـ · ' + (s.field || '') + ' · ' + (regionLabel[s.region] || '');
        head.appendChild(nm);
        head.appendChild(meta);

        var line = document.createElement('p');
        line.className = 'watlas-di-line';
        var cities = document.createElement('span');
        cities.textContent = s.cities.join(' · ');
        line.appendChild(document.createTextNode('المدن: '));
        line.appendChild(cities);

        var actions = document.createElement('div');
        actions.className = 'watlas-di-actions';

        var show = document.createElement('button');
        show.type = 'button';
        show.textContent = 'اعرض المسار على الخريطة';
        show.addEventListener('click', openDialog);

        var file = document.createElement('a');
        file.href = s.url;
        file.textContent = 'افتح ملف العالم ↗';

        actions.appendChild(show);
        actions.appendChild(file);

        inlineEl.appendChild(head);
        inlineEl.appendChild(line);
        inlineEl.appendChild(actions);
    }

    /* ---------------- map ---------------- */

    function svgEl(name, attrs) {
        var el = document.createElementNS(NS, name);
        if (attrs) {
            Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
        }
        return el;
    }

    function ringPath(ring) {
        if (!ring || ring.length < 3) return '';
        var d = 'M' + X(ring[0][0]).toFixed(1) + ' ' + Y(ring[0][1]).toFixed(1);
        for (var i = 1; i < ring.length; i++) {
            d += 'L' + X(ring[i][0]).toFixed(1) + ' ' + Y(ring[i][1]).toFixed(1);
        }
        return d + 'Z';
    }

    function linePath(line) {
        if (!line || line.length < 2) return '';
        var d = 'M' + X(line[0][0]).toFixed(1) + ' ' + Y(line[0][1]).toFixed(1);
        for (var i = 1; i < line.length; i++) {
            d += 'L' + X(line[i][0]).toFixed(1) + ' ' + Y(line[i][1]).toFixed(1);
        }
        return d;
    }

    function buildMap(geo) {
        mapEl.innerHTML = '';
        mapEl.setAttribute('role', 'img');

        var svg = svgEl('svg', {
            viewBox: '0 0 ' + W + ' ' + H,
            preserveAspectRatio: 'xMidYMid meet',
            'class': 'watlas-svg',
            'aria-hidden': 'true',
            focusable: 'false'
        });

        var defs = svgEl('defs');
        var grad = svgEl('radialGradient', { id: 'watlas-city-grad' });
        var s1 = svgEl('stop', { offset: '0%', 'stop-color': '#c9a35f', 'stop-opacity': '.85' });
        var s2 = svgEl('stop', { offset: '45%', 'stop-color': '#c9a35f', 'stop-opacity': '.30' });
        var s3 = svgEl('stop', { offset: '100%', 'stop-color': '#c9a35f', 'stop-opacity': '0' });
        grad.appendChild(s1);
        grad.appendChild(s2);
        grad.appendChild(s3);
        defs.appendChild(grad);
        svg.appendChild(defs);

        var grid = svgEl('g', { 'class': 'watlas-grid' });
        for (var lon = -10; lon <= 70; lon += 10) {
            grid.appendChild(svgEl('line', {
                x1: X(lon).toFixed(1), y1: 0, x2: X(lon).toFixed(1), y2: H
            }));
        }
        for (var lat = 10; lat <= 55; lat += 5) {
            grid.appendChild(svgEl('line', {
                x1: 0, y1: Y(lat).toFixed(1), x2: W, y2: Y(lat).toFixed(1)
            }));
        }
        svg.appendChild(grid);

        var landD = '';
        var riverD = '';
        (geo.features || []).forEach(function (f) {
            var kind = f.properties && f.properties.kind;
            var g = f.geometry;
            if (!g) return;
            if (kind === 'land' && g.type === 'Polygon') {
                landD += ringPath(g.coordinates[0]);
            } else if (kind === 'river' && g.type === 'LineString') {
                riverD += linePath(g.coordinates);
            }
        });

        if (landD) {
            svg.appendChild(svgEl('path', { d: landD, 'class': 'watlas-land' }));
        }
        if (riverD) {
            svg.appendChild(svgEl('path', { d: riverD, 'class': 'watlas-river' }));
        }

        var routes = svgEl('g', { 'class': 'watlas-routes' });
        routeEl = svgEl('path', { d: '', 'class': 'watlas-route' });
        routeEl.style.display = 'none';
        routes.appendChild(routeEl);
        svg.appendChild(routes);

        var citiesG = svgEl('g', { 'class': 'watlas-cities' });
        DATA.cities.forEach(function (c) {
            var cx = X(c.lon);
            var cy = Y(c.lat);
            var g = svgEl('g', {
                'class': 'watlas-city',
                transform: 'translate(' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ')'
            });
            var glow = svgEl('circle', {
                'class': 'watlas-glow', r: '14', fill: 'url(#watlas-city-grad)'
            });
            var core = svgEl('circle', { 'class': 'watlas-core', r: '3' });
            var label = svgEl('text', { 'class': 'watlas-label', y: '-11' });
            label.style.display = 'none';
            label.textContent = c.name;
            g.appendChild(glow);
            g.appendChild(core);
            g.appendChild(label);
            citiesG.appendChild(g);
            cityEls[c.name] = { g: g, glow: glow, core: core, label: label, x: cx, y: cy };
        });
        svg.appendChild(citiesG);

        mapEl.appendChild(svg);
        state.built = true;
    }

    function placeLabels(counts) {
        var keys = Object.keys(cityEls);
        keys.forEach(function (name) { cityEls[name].label.style.display = 'none'; });

        var items = keys.filter(function (name) { return counts[name] > 0; })
            .map(function (name) {
                return { name: name, count: counts[name], x: cityEls[name].x, y: cityEls[name].y };
            })
            .sort(function (a, b) { return b.count - a.count; });

        var offsets = [[0, -11], [0, 19], [0, -23], [0, 29]];
        var placed = [];

        items.forEach(function (item) {
            for (var i = 0; i < offsets.length; i++) {
                var px = item.x + offsets[i][0];
                var py = item.y + offsets[i][1];
                var free = true;
                for (var j = 0; j < placed.length; j++) {
                    if (Math.abs(px - placed[j].x) < 36 && Math.abs(py - placed[j].y) < 15) {
                        free = false;
                        break;
                    }
                }
                if (!free) continue;
                var label = cityEls[item.name].label;
                label.setAttribute('x', offsets[i][0]);
                label.setAttribute('y', offsets[i][1]);
                label.style.display = '';
                placed.push({ x: px, y: py });
                break;
            }
        });

        if (state.selected) {
            state.selected.cities.forEach(function (name) {
                if (cityEls[name]) cityEls[name].label.style.display = '';
            });
        }
    }

    function updateMap() {
        if (!state.built || !routeEl) return;

        var list = visible();
        var counts = lightCounts(list);
        var lit = 0;

        Object.keys(cityEls).forEach(function (name) {
            var el = cityEls[name];
            var n = counts[name] || 0;
            if (n > 0) lit++;
            var glowR = n > 0 ? 10 + Math.min(n, 5) * 7 : 11;
            el.glow.setAttribute('r', String(glowR));
            el.glow.style.opacity = n > 0 ? String(0.12 + Math.min(n, 5) * 0.08) : '0';
            el.core.setAttribute('r', n > 0 ? String(2.6 + Math.min(n, 4) * 0.7) : '2.4');
            el.g.classList.toggle('is-lit', n > 0);
            el.g.classList.toggle('is-off', n === 0);
            el.g.classList.remove('is-active');
        });

        placeLabels(counts);

        if (state.selected) {
            var pts = state.selected.cities.map(function (name) { return cityByName[name]; })
                .filter(function (c) { return !!c; });
            if (pts.length > 1) {
                var d = 'M' + X(pts[0].lon).toFixed(1) + ' ' + Y(pts[0].lat).toFixed(1);
                for (var i = 1; i < pts.length; i++) {
                    d += 'L' + X(pts[i].lon).toFixed(1) + ' ' + Y(pts[i].lat).toFixed(1);
                }
                routeEl.setAttribute('d', d);
                routeEl.style.display = '';
            } else {
                routeEl.style.display = 'none';
            }
            state.selected.cities.forEach(function (name) {
                if (cityEls[name]) cityEls[name].g.classList.add('is-active');
            });
        } else {
            routeEl.style.display = 'none';
        }

        mapEl.setAttribute('aria-label',
            'خريطة تقريبية: ' + list.length + ' عالمًا حتى نهاية القرن ' +
            state.century + 'هـ، و' + lit + ' مدينة مضاءة.');
    }

    function loadGeo() {
        if (state.geo || state.loading) return;
        var url = root.getAttribute('data-geo');
        if (!url) return;
        state.loading = true;
        if (statusEl) {
            statusEl.hidden = false;
            statusEl.textContent = 'تُحمَّل طبقة الخريطة…';
        }
        fetch(url, { credentials: 'same-origin' })
            .then(function (res) {
                if (!res.ok) throw new Error('HTTP ' + res.status);
                return res.json();
            })
            .then(function (geo) {
                state.geo = geo;
                buildMap(geo);
                if (statusEl) statusEl.hidden = true;
                updateMap();
            })
            .catch(function () {
                if (statusEl) {
                    statusEl.hidden = false;
                    statusEl.textContent = 'تعذّر تحميل طبقة الخريطة الآن. القائمة والتفاصيل تعملان دونها.';
                }
            })
            .then(function () { state.loading = false; });
    }

    /* ---------------- dialog ---------------- */

    function renderDialogDetail() {
        if (!detailEl) return;
        detailEl.innerHTML = '';
        if (!state.selected) {
            detailEl.hidden = true;
            return;
        }
        var s = state.selected;
        detailEl.hidden = false;
        var h = document.createElement('h4');
        h.textContent = s.name;
        var p = document.createElement('p');
        p.textContent = s.year + 'هـ · ' + (s.field || '') + ' · ' +
            (regionLabel[s.region] || '') + ' · ' + s.cities.join(' · ');
        var a = document.createElement('a');
        a.href = s.url;
        a.textContent = 'افتح ملف العالم ↗';
        detailEl.appendChild(h);
        detailEl.appendChild(p);
        detailEl.appendChild(a);
    }

    function openDialog() {
        if (!dialogEl) return;
        if (typeof dialogEl.showModal === 'function') {
            if (!dialogEl.open) dialogEl.showModal();
        } else {
            dialogEl.setAttribute('open', '');
        }
        document.body.classList.add('watlas-modal-open');
        renderDialogDetail();
        if (state.built) updateMap();
        else loadGeo();
    }

    function closeDialog() {
        if (!dialogEl) return;
        if (typeof dialogEl.close === 'function' && dialogEl.open) dialogEl.close();
        else {
            dialogEl.removeAttribute('open');
            document.body.classList.remove('watlas-modal-open');
        }
    }

    /* ---------------- events ---------------- */

    Array.prototype.forEach.call(root.querySelectorAll('.watlas-chip'), function (chip) {
        chip.addEventListener('click', function () {
            var field = chip.getAttribute('data-field');
            var region = chip.getAttribute('data-region');
            if (field) {
                state.field = field;
                Array.prototype.forEach.call(root.querySelectorAll('.watlas-chip[data-field]'), function (c) {
                    c.setAttribute('aria-pressed', c === chip ? 'true' : 'false');
                });
            }
            if (region) {
                state.region = region;
                Array.prototype.forEach.call(root.querySelectorAll('.watlas-chip[data-region]'), function (c) {
                    c.setAttribute('aria-pressed', c === chip ? 'true' : 'false');
                });
            }
            renderAll();
        });
    });

    if (range) {
        range.addEventListener('input', function () {
            var v = parseInt(range.value, 10);
            if (!isNaN(v)) setCentury(v);
        });
        range.value = String(state.century);
    }

    if (openBtn) openBtn.addEventListener('click', openDialog);
    if (closeBtn) closeBtn.addEventListener('click', closeDialog);

    if (dialogEl) {
        dialogEl.addEventListener('close', function () {
            document.body.classList.remove('watlas-modal-open');
            if (openBtn) openBtn.focus();
        });
        dialogEl.addEventListener('click', function (event) {
            if (event.target !== dialogEl) return;
            var r = dialogEl.getBoundingClientRect();
            if (event.clientX < r.left || event.clientX > r.right ||
                event.clientY < r.top || event.clientY > r.bottom) {
                closeDialog();
            }
        });
    }

    /* ---------------- init ---------------- */

    function renderAll() {
        renderList();
        renderInlineDetail();
        renderDialogDetail();
        updateMap();
    }

    setBowl(state.century);
    renderAll();
})();
