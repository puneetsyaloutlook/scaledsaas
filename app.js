(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var ORIGINAL = JSON.parse(JSON.stringify(window.ROADMAP));
  var state = JSON.parse(JSON.stringify(ORIGINAL));

  // Layout constants (pixels)
  var MW = 34;          // width of one month
  var LEFT = 176;       // space for stream names and the effort axis
  var RIGHT = 28;
  var HEAD_H = 76;      // years, milestones and month ticks
  var LANE_H = 80;
  var CENTRE = 56;      // ribbon centre line, measured from the top of a lane
  var UNIT = 5.6;       // ribbon thickness per effort level (effort 5 = 28px)
  var COL_W = 24;       // width of one effort column
  var PLOT_TOP = 60;
  var PLOT_H = 150;

  function $(s) { return document.querySelector(s); }

  function el(name, attrs, parent, text) {
    var n = document.createElementNS(NS, name);
    if (attrs) { for (var k in attrs) { n.setAttribute(k, attrs[k]); } }
    if (text !== undefined) { n.textContent = text; }
    if (parent) { parent.appendChild(n); }
    return n;
  }
  function h(name, attrs, parent, text) {
    var n = document.createElement(name);
    if (attrs) { for (var k in attrs) { n.setAttribute(k, attrs[k]); } }
    if (text !== undefined) { n.textContent = text; }
    if (parent) { parent.appendChild(n); }
    return n;
  }

  function X(m) { return LEFT + m * MW; }
  function width() { return LEFT + state.months * MW + RIGHT; }
  function blockById(id) { return state.blocks.filter(function (b) { return b.id === id; })[0]; }
  function streamIndex(id) { for (var i = 0; i < state.streams.length; i++) { if (state.streams[i].id === id) { return i; } } return -1; }
  function streamName(id) { return state.streams[streamIndex(id)].name; }
  function names(ids) { return ids.map(function (i) { var b = blockById(i); return b ? b.name : i; }); }

  // ---------- Logic checks ----------
  function validate() {
    var problems = [];
    var count = 0;
    var i, b, j;
    for (i = 0; i < state.blocks.length; i++) {
      b = state.blocks[i];
      count++;
      if (!(b.start >= 0 && b.end <= state.months && b.start < b.end)) {
        problems.push({ ids: [b.id], text: b.name + ': start must be at least 0, end at most ' + state.months + ', and start before end.' });
      }
    }
    state.streams.forEach(function (s) {
      var list = state.blocks.filter(function (x) { return x.stream === s.id; })
        .sort(function (a, c) { return a.start - c.start; });
      for (var k = 1; k < list.length; k++) {
        count++;
        if (list[k].start < list[k - 1].end) {
          problems.push({ ids: [list[k].id, list[k - 1].id], text: s.name + ': "' + list[k - 1].name + '" and "' + list[k].name + '" overlap.' });
        }
      }
    });
    state.blocks.forEach(function (blk) {
      (blk.after || []).forEach(function (id) {
        var d = blockById(id);
        count++;
        if (d && blk.start < d.end) {
          problems.push({ ids: [blk.id, d.id], text: '"' + blk.name + '" starts in month ' + blk.start + ' but needs "' + d.name + '", which ends in month ' + d.end + '.' });
        }
      });
    });
    state.milestones.forEach(function (m, idx) {
      var label = 'Milestone ' + (idx + 1);
      m.needs.forEach(function (id) {
        var d = blockById(id);
        count++;
        if (d && d.end > m.month) {
          problems.push({ ids: [d.id], text: label + ' is in month ' + m.month + ' but "' + d.name + '" ends in month ' + d.end + '.' });
        }
      });
      m.releases.forEach(function (id) {
        var d = blockById(id);
        count++;
        if (d && d.start < m.month) {
          problems.push({ ids: [d.id], text: label + ' is in month ' + m.month + ' but "' + d.name + '" starts in month ' + d.start + '.' });
        }
      });
    });
    return { problems: problems, count: count };
  }

  // ---------- Text fitting ----------
  var measureCtx = document.createElement('canvas').getContext('2d');
  function wrap(text, maxW) {
    measureCtx.font = '11px ' + getComputedStyle(document.body).fontFamily;
    var words = text.split(' ');
    var lines = [];
    var cur = '';
    for (var i = 0; i < words.length; i++) {
      var t = cur ? cur + ' ' + words[i] : words[i];
      if (measureCtx.measureText(t).width <= maxW) { cur = t; }
      else {
        if (!cur) { return null; }
        lines.push(cur);
        cur = words[i];
        if (measureCtx.measureText(cur).width > maxW) { return null; }
      }
    }
    if (cur) { lines.push(cur); }
    return lines.length <= 2 ? lines : null;
  }

  // ---------- Tooltip ----------
  var tip = $('#tip');
  function placeTip(x, y) {
    tip.hidden = false;
    var r = tip.getBoundingClientRect();
    var nx = x + 16;
    var ny = y + 16;
    if (nx + r.width > window.innerWidth - 8) { nx = x - r.width - 16; }
    if (nx < 8) { nx = 8; }
    if (ny + r.height > window.innerHeight - 8) { ny = y - r.height - 16; }
    if (ny < 8) { ny = 8; }
    tip.style.left = nx + 'px';
    tip.style.top = ny + 'px';
  }
  function hideTip() { tip.hidden = true; }

  function fillBlockTip(b) {
    tip.replaceChildren();
    h('div', { 'class': 'tt' }, tip, b.name);
    var l = h('div', null, tip);
    h('span', { 'class': 'tv' }, l, 'Months ' + b.start + ' to ' + b.end);
    h('span', { 'class': 'muted' }, l, ' (' + (b.end - b.start) + ' months), effort ' + b.effort + ' of 5');
    h('div', { 'class': 'muted' }, tip, streamName(b.stream));
    h('p', null, tip, b.note);
    if (b.after && b.after.length) {
      h('p', { 'class': 'muted' }, tip, 'Needs first: ' + names(b.after).join('; '));
    }
    h('p', { 'class': 'muted' }, tip, 'Basis: ' + b.basis);
  }

  // ---------- Highlight ----------
  function related(id) {
    var set = {};
    set[id] = true;
    var b = blockById(id);
    (b.after || []).forEach(function (x) { set[x] = true; });
    state.blocks.forEach(function (o) { if ((o.after || []).indexOf(id) >= 0) { set[o.id] = true; } });
    return set;
  }
  function highlight(id) {
    var set = id ? related(id) : null;
    document.querySelectorAll('#ribbon .block').forEach(function (g) {
      g.classList.toggle('dim', !!set && !set[g.getAttribute('data-id')]);
    });
    document.querySelectorAll('#ribbon .dep').forEach(function (p) {
      var on = !!id && (p.getAttribute('data-from') === id || p.getAttribute('data-to') === id);
      p.classList.toggle('on', on);
    });
  }

  // ---------- Ribbon chart ----------
  function drawMilestoneLines(svg, bottom, withLabels) {
    state.milestones.forEach(function (m, i) {
      var x = X(m.month);
      el('line', { 'class': 'ms-line', x1: x, x2: x, y1: withLabels ? 30 : 34, y2: bottom }, svg);
      if (withLabels) {
        el('rect', { 'class': 'ms-diamond', x: x - 4, y: 30, width: 8, height: 8, transform: 'rotate(45 ' + x + ' 34)' }, svg);
        el('text', { 'class': 't-ms', x: x + 10, y: 38 }, svg, m.label);
      } else {
        el('text', { 'class': 't-ms', x: x + 6, y: 28 }, svg, 'Milestone ' + (i + 1));
      }
    });
  }

  function drawRibbon() {
    var svg = $('#ribbon');
    svg.replaceChildren();
    var W = width();
    var H = HEAD_H + state.streams.length * LANE_H + 8;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.classList.toggle('nodeps', !$('#show-deps').checked);

    var t = el('title', { id: 'ribbon-title' }, svg, 'Ribbon roadmap with ' + state.streams.length + ' streams over ' + state.months + ' months');

    var defs = el('defs', null, svg);
    var p1 = el('pattern', { id: 'hatch45', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    el('rect', { width: 6, height: 6, style: 'fill: var(--surface)' }, p1);
    el('line', { x1: 0, y1: 0, x2: 0, y2: 6, style: 'stroke: var(--ink)', 'stroke-width': 2 }, p1);
    var p2 = el('pattern', { id: 'hatch135', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(135)' }, defs);
    el('rect', { width: 6, height: 6, style: 'fill: var(--surface)' }, p2);
    el('line', { x1: 0, y1: 0, x2: 0, y2: 6, style: 'stroke: var(--ink)', 'stroke-width': 2 }, p2);
    var mk = el('marker', { id: 'arrow', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L8,4 L0,8 z', 'class': 'dep-arrow' }, mk);

    // Time axis
    var m, y;
    for (y = 0; y < state.months / 12; y++) {
      el('text', { 'class': 't2', x: X(12 * y + 6), y: 14, 'text-anchor': 'middle' }, svg, 'Year ' + (y + 1));
    }
    el('text', { 'class': 't2', x: 8, y: 64 }, svg, 'Months from decision');
    for (m = 0; m <= state.months; m += 3) {
      var yearEdge = m % 12 === 0;
      el('line', { 'class': yearEdge ? 'axis-line' : 'grid-line', x1: X(m), x2: X(m), y1: HEAD_H - 6, y2: H - 8 }, svg);
    }
    for (m = 0; m <= state.months; m += 3) {
      el('text', { 'class': 't2 knock', x: X(m), y: 64, 'text-anchor': 'middle' }, svg, String(m));
    }

    // Lane separators and stream names
    var pos = {};
    state.streams.forEach(function (s, i) {
      var y0 = HEAD_H + i * LANE_H;
      el('line', { 'class': 'grid-line', x1: 0, x2: W, y1: y0, y2: y0 }, svg);
      var cy = y0 + CENTRE;
      el('rect', { 'class': 'f' + (i + 1), x: 8, y: cy - 5, width: 10, height: 10, rx: 3 }, svg);
      var lines = wrapLane(s.name, LEFT - 36);
      var ty = lines.length === 1 ? cy + 4 : cy - 3;
      var tx = el('text', { 'class': 't-lane', x: 26, y: ty }, svg);
      lines.forEach(function (ln, k) {
        el('tspan', { x: 26, dy: k === 0 ? 0 : 14 }, tx, ln);
      });
    });
    el('line', { 'class': 'grid-line', x1: 0, x2: W, y1: HEAD_H + state.streams.length * LANE_H, y2: HEAD_H + state.streams.length * LANE_H }, svg);

    drawMilestoneLines(svg, H - 8, true);

    // Blocks
    var blocksLayer = el('g', null, svg);
    state.blocks.forEach(function (b) {
      var si = streamIndex(b.stream);
      var y0 = HEAD_H + si * LANE_H;
      var cy = y0 + CENTRE;
      var x = X(b.start) + 1;
      var w = (b.end - b.start) * MW - 2;
      var th = b.effort * UNIT;
      pos[b.id] = { x0: X(b.start), x1: X(b.end), cy: cy };

      var g = el('g', { 'class': 'block', 'data-id': b.id, tabindex: 0, role: 'img',
        'aria-label': b.name + '. ' + streamName(b.stream) + '. Months ' + b.start + ' to ' + b.end + '. Effort ' + b.effort + ' of 5. ' + b.note }, blocksLayer);
      el('rect', { 'class': 'vis f' + (si + 1), x: x, y: cy - th / 2, width: w, height: th, rx: Math.min(4, th / 2) }, g);
      el('rect', { 'class': 'hit', x: x, y: y0 + 4, width: w, height: CENTRE + 14 - 4 }, g);

      var lines = wrap(b.short, w - 4);
      if (lines) {
        var lbl = el('text', { 'class': 't lbl', x: x + 2, y: y0 + (lines.length === 1 ? 27 : 15) }, g);
        lines.forEach(function (ln, k) { el('tspan', { x: x + 2, dy: k === 0 ? 0 : 12 }, lbl, ln); });
      }

      g.addEventListener('pointerenter', function (e) { fillBlockTip(b); placeTip(e.clientX, e.clientY); highlight(b.id); });
      g.addEventListener('pointermove', function (e) { placeTip(e.clientX, e.clientY); });
      g.addEventListener('pointerleave', function () { hideTip(); highlight(null); });
      g.addEventListener('focus', function () {
        fillBlockTip(b);
        var r = g.getBoundingClientRect();
        placeTip(r.left + r.width / 2, r.bottom);
        highlight(b.id);
      });
      g.addEventListener('blur', function () { hideTip(); highlight(null); });
    });

    // Dependencies
    var depLayer = el('g', null, svg);
    state.blocks.forEach(function (b) {
      (b.after || []).forEach(function (id) {
        var a = pos[id];
        var c = pos[b.id];
        if (!a || !c) { return; }
        var x1 = a.x1 - 1;
        var x2 = c.x0 + 1;
        var d = 'M' + x1 + ',' + a.cy + ' C' + (x1 + 22) + ',' + a.cy + ' ' + (x2 - 22) + ',' + c.cy + ' ' + x2 + ',' + c.cy;
        el('path', { 'class': 'dep', d: d, 'data-from': id, 'data-to': b.id, 'marker-end': 'url(#arrow)' }, depLayer);
      });
    });
  }

  function wrapLane(text, maxW) {
    measureCtx.font = '600 12px ' + getComputedStyle(document.body).fontFamily;
    var words = text.split(' ');
    var lines = [];
    var cur = '';
    words.forEach(function (w) {
      var t = cur ? cur + ' ' + w : w;
      if (measureCtx.measureText(t).width <= maxW || !cur) { cur = t; }
      else { lines.push(cur); cur = w; }
    });
    if (cur) { lines.push(cur); }
    return lines;
  }

  // ---------- Effort columns ----------
  function effortByMonth() {
    var rows = [];
    for (var m = 0; m < state.months; m++) {
      var perStream = state.streams.map(function (s) {
        var sum = 0;
        state.blocks.forEach(function (b) { if (b.stream === s.id && b.start <= m && m < b.end) { sum += b.effort; } });
        return sum;
      });
      rows.push({ m: m, per: perStream, total: perStream.reduce(function (a, c) { return a + c; }, 0) });
    }
    return rows;
  }

  function drawColumns() {
    var svg = $('#columns');
    svg.replaceChildren();
    var W = width();
    var rows = effortByMonth();
    var maxTotal = Math.max.apply(null, rows.map(function (r) { return r.total; }).concat([5]));
    var yMax = Math.ceil(maxTotal / 5) * 5;
    var unit = PLOT_H / yMax;
    var bottom = PLOT_TOP + PLOT_H;
    var H = bottom + 40;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    el('title', { id: 'columns-title' }, svg, 'Stacked columns of total effort per month, by stream');

    var v, m;
    for (v = 0; v <= yMax; v += 5) {
      var gy = bottom - v * unit;
      el('line', { 'class': v === 0 ? 'axis-line' : 'grid-line', x1: LEFT, x2: W - RIGHT, y1: gy, y2: gy }, svg);
      el('text', { 'class': 't2', x: LEFT - 8, y: gy + 4, 'text-anchor': 'end' }, svg, String(v));
    }
    el('text', { 'class': 't2', x: 8, y: PLOT_TOP - 8 }, svg, 'Relative effort units');
    for (m = 0; m <= state.months; m += 3) {
      el('text', { 'class': 't2', x: X(m), y: bottom + 18, 'text-anchor': 'middle' }, svg, String(m));
    }
    el('text', { 'class': 't2', x: 8, y: bottom + 18 }, svg, 'Months from decision');

    drawMilestoneLines(svg, bottom, false);

    var peak = rows.reduce(function (a, r) { return r.total > a.total ? r : a; }, rows[0]);

    rows.forEach(function (r) {
      var g = el('g', { 'class': 'col', tabindex: 0, role: 'img',
        'aria-label': 'Months ' + r.m + ' to ' + (r.m + 1) + ': total effort ' + r.total }, svg);
      var cum = 0;
      var lastIdx = -1;
      r.per.forEach(function (e, i) { if (e > 0) { lastIdx = i; } });
      r.per.forEach(function (e, i) {
        if (e <= 0) { return; }
        var x = X(r.m) + (MW - COL_W) / 2;
        var yTop = bottom - (cum + e) * unit + 1;
        var hh = e * unit - 2;
        if (i === lastIdx) {
          var rad = Math.min(4, hh / 2);
          var d = 'M' + x + ',' + (yTop + hh) + ' V' + (yTop + rad) + ' Q' + x + ',' + yTop + ' ' + (x + rad) + ',' + yTop +
            ' H' + (x + COL_W - rad) + ' Q' + (x + COL_W) + ',' + yTop + ' ' + (x + COL_W) + ',' + (yTop + rad) + ' V' + (yTop + hh) + ' Z';
          el('path', { 'class': 'vis f' + (i + 1), d: d }, g);
        } else {
          el('rect', { 'class': 'vis f' + (i + 1), x: x, y: yTop, width: COL_W, height: hh }, g);
        }
        cum += e;
      });
      el('rect', { 'class': 'hit', x: X(r.m), y: PLOT_TOP - 20, width: MW, height: PLOT_H + 20 }, g);

      function fill() {
        tip.replaceChildren();
        h('div', { 'class': 'tt' }, tip, 'Months ' + r.m + ' to ' + (r.m + 1));
        state.streams.forEach(function (s, i) {
          if (r.per[i] > 0) {
            var row = h('div', { 'class': 'row' }, tip);
            var lhs = h('span', { 'class': 'lhs' }, row);
            h('span', { 'class': 'key k' + (i + 1) }, lhs);
            h('span', null, lhs, s.name);
            h('span', { 'class': 'tv' }, row, String(r.per[i]));
          }
        });
        var tot = h('div', { 'class': 'row total' }, tip);
        h('span', { 'class': 'muted' }, tot, 'All streams');
        h('span', { 'class': 'tv' }, tot, String(r.total));
      }
      g.addEventListener('pointerenter', function (e) { fill(); placeTip(e.clientX, e.clientY); });
      g.addEventListener('pointermove', function (e) { placeTip(e.clientX, e.clientY); });
      g.addEventListener('pointerleave', hideTip);
      g.addEventListener('focus', function () { fill(); var rc = g.getBoundingClientRect(); placeTip(rc.left + rc.width / 2, rc.top + 40); });
      g.addEventListener('blur', hideTip);
    });

    // Selective direct labels: one label for each run of months at the peak total
    var runStart = -1;
    for (m = 0; m <= rows.length; m++) {
      var atPeak = m < rows.length && rows[m].total === peak.total;
      if (atPeak && runStart < 0) { runStart = m; }
      if (!atPeak && runStart >= 0) {
        var cx = X(runStart) + ((m - runStart) * MW) / 2;
        el('text', { 'class': 't-ms knock', x: cx, y: bottom - peak.total * unit - 6, 'text-anchor': 'middle' }, svg, 'Peak ' + peak.total);
        runStart = -1;
      }
    }
  }

  // ---------- Legend ----------
  function drawLegend() {
    var ul = $('#legend');
    ul.replaceChildren();
    state.streams.forEach(function (s, i) {
      var li = h('li', null, ul);
      var sw = h('span', { 'class': 'sw' }, li);
      sw.style.background = 'var(--s' + (i + 1) + ')';
      h('span', null, li, s.name);
    });
  }

  // ---------- Tables ----------
  function numInput(value, min, max, onChange) {
    var inp = h('input', { type: 'number', min: min, max: max, step: 1, value: value });
    inp.addEventListener('input', function () {
      var v = parseInt(inp.value, 10);
      if (isNaN(v)) { return; }
      onChange(v);
    });
    return inp;
  }

  function buildTables() {
    var tb = $('#blocks-body');
    tb.replaceChildren();
    state.streams.forEach(function (s, i) {
      var hr = h('tr', { 'class': 'stream-row' }, tb);
      var th = h('th', { colspan: 7, scope: 'colgroup' }, hr);
      var sw = h('span', { 'class': 'sw' }, th);
      sw.style.background = 'var(--s' + (i + 1) + ')';
      sw.style.marginRight = '8px';
      th.appendChild(document.createTextNode(s.name));
      state.blocks.filter(function (b) { return b.stream === s.id; }).forEach(function (b) {
        var tr = h('tr', { 'data-id': b.id }, tb);
        h('th', { scope: 'row' }, tr, b.name);
        h('td', null, tr).appendChild(numInput(b.start, 0, state.months - 1, function (v) { b.start = v; refresh(); }));
        h('td', null, tr).appendChild(numInput(b.end, 1, state.months, function (v) { b.end = v; refresh(); }));
        h('td', null, tr).appendChild(numInput(b.effort, 1, 5, function (v) { b.effort = Math.max(1, Math.min(5, v)); refresh(); }));
        h('td', null, tr, (b.after && b.after.length) ? names(b.after).join('; ') : 'None');
        h('td', null, tr, b.basis);
        h('td', { 'class': 'note' }, tr, b.note);
      });
    });

    var mb = $('#milestones-body');
    mb.replaceChildren();
    state.milestones.forEach(function (m, i) {
      var tr = h('tr', null, mb);
      h('th', { scope: 'row' }, tr, 'Milestone ' + (i + 1) + ': ' + m.name);
      h('td', null, tr).appendChild(numInput(m.month, 0, state.months, function (v) { m.month = v; refresh(); }));
      h('td', null, tr, names(m.needs).join('; '));
      h('td', null, tr, names(m.releases).join('; '));
      h('td', { 'class': 'note' }, tr, m.note);
    });
  }

  // ---------- Checks and JSON ----------
  function renderChecks() {
    var res = validate();
    var box = $('#checks');
    box.replaceChildren();
    var bad = {};
    res.problems.forEach(function (p) { p.ids.forEach(function (id) { bad[id] = true; }); });
    document.querySelectorAll('#blocks-body tr[data-id]').forEach(function (tr) {
      tr.classList.toggle('bad', !!bad[tr.getAttribute('data-id')]);
    });
    if (!res.problems.length) {
      var s = h('div', { 'class': 'status' }, box);
      var icon = el('svg', { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': 'true' }, s);
      el('circle', { cx: 8, cy: 8, r: 8, fill: '#0aac23' }, icon);
      el('path', { d: 'M4.5 8.3 L7 10.8 L11.5 5.8', fill: 'none', stroke: '#0b0b0b', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, icon);
      h('span', null, s, 'All ' + res.count + ' checks pass');
      h('p', { 'class': 'card-sub' }, box, 'Blocks in a stream do not overlap, dependent blocks start after the blocks they need, and milestones come after the work they need and before the work they release.');
    } else {
      var st = h('div', { 'class': 'status' }, box);
      var ic = el('svg', { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': 'true' }, st);
      el('path', { d: 'M8 1 L15.5 14.5 H0.5 Z', fill: '#dc3c3d' }, ic);
      el('path', { d: 'M8 6 V10 M8 12 V12.2', stroke: '#ffffff', 'stroke-width': 1.8, 'stroke-linecap': 'round' }, ic);
      h('span', null, st, res.problems.length + (res.problems.length === 1 ? ' check fails' : ' checks fail') + ' out of ' + res.count);
      var ul = h('ul', null, box);
      res.problems.forEach(function (p) { h('li', null, ul, p.text); });
    }
    var out = {
      blocks: state.blocks.map(function (b) { return { id: b.id, start: b.start, end: b.end, effort: b.effort }; }),
      milestones: state.milestones.map(function (m) { return { id: m.id, month: m.month }; })
    };
    $('#json').value = JSON.stringify(out, null, 2);
  }

  function refresh() {
    drawRibbon();
    drawColumns();
    renderChecks();
  }

  // ---------- Controls ----------
  function setView(view) {
    var chart = view === 'chart';
    $('#chart-view').hidden = !chart;
    $('#table-view').hidden = chart;
    $('#view-chart').setAttribute('aria-pressed', String(chart));
    $('#view-table').setAttribute('aria-pressed', String(!chart));
    hideTip();
  }
  $('#view-chart').addEventListener('click', function () { setView('chart'); });
  $('#view-table').addEventListener('click', function () { setView('table'); });
  $('#show-deps').addEventListener('change', function () { $('#ribbon').classList.toggle('nodeps', !this.checked); });
  $('#reset').addEventListener('click', function () {
    state = JSON.parse(JSON.stringify(ORIGINAL));
    buildTables();
    refresh();
  });

  var themes = ['auto', 'light', 'dark'];
  var themeIdx = 0;
  $('#theme').addEventListener('click', function () {
    themeIdx = (themeIdx + 1) % themes.length;
    var t = themes[themeIdx];
    if (t === 'auto') { document.documentElement.removeAttribute('data-theme'); }
    else { document.documentElement.setAttribute('data-theme', t); }
    this.textContent = 'Theme: ' + t;
  });

  drawLegend();
  buildTables();
  refresh();
})();
