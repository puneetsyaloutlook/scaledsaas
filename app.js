(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var ORIGINAL = JSON.parse(JSON.stringify(window.ROADMAP));
  var state = JSON.parse(JSON.stringify(ORIGINAL));

  // Layout constants (pixels)
  var LEFT = 176;       // space for stream names and the effort axis
  var RIGHT = 28;
  var HEAD_H = 70;      // years, milestones and month ticks
  var LANE_H = 64;
  var CENTRE = 32;      // ribbon centre line, measured from the top of a lane
  var UNIT = 5.6;       // ribbon thickness per effort level (effort 5 = 28px)
  var PLOT_TOP = 16;
  var PLOT_H = 150;
  var MW = 34;          // width of one month, recalculated to fit the page
  var MW_MAX = 34;
  var MW_MIN = 20;

  var CAP = 120;        // longest timeline that can be entered, in months
  var MIN_AXIS = 12;
  var axis = state.months;   // months shown on the time axis, recalculated from the visible blocks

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

  function colW() { return Math.round(MW * 0.7); }
  function X(m) { return LEFT + m * MW; }
  function width() { return LEFT + axis * MW + RIGHT; }
  function blockById(id) { return state.blocks.filter(function (b) { return b.id === id; })[0]; }
  function streamIndex(id) { for (var i = 0; i < state.streams.length; i++) { if (state.streams[i].id === id) { return i; } } return -1; }
  function streamName(id) { return state.streams[streamIndex(id)].name; }
  function names(ids) { return ids.map(function (i) { var b = blockById(i); return b ? b.name : i; }); }
  function shown(b) { return !!b && !b.hidden; }
  function shownBlocks() { return state.blocks.filter(shown); }
  function shownIn(streamId) { return state.blocks.filter(function (b) { return b.stream === streamId && shown(b); }); }
  function shownList(ids) { return ids.map(blockById).filter(shown); }
  function milestoneShown(m) { return shownList(m.needs).length + shownList(m.releases).length > 0; }
  function onActivate(node, fn) {
    node.addEventListener('click', fn);
    node.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(e); }
    });
  }

  // ---------- Time axis and scale ----------
  function axisMonths() {
    var end = 0;
    shownBlocks().forEach(function (b) { if (b.end > end) { end = b.end; } });
    state.milestones.forEach(function (m) { if (milestoneShown(m) && m.month > end) { end = m.month; } });
    if (end === 0) { end = state.months; }
    return Math.max(MIN_AXIS, Math.ceil(end / 6) * 6);
  }
  function fitScale() {
    var box = $('#ribbon').parentNode;
    var avail = box.clientWidth;
    if (avail < 200) { return; }   // chart view is not on screen, keep the last scale
    var fit = Math.floor((avail - LEFT - RIGHT) / axis);
    MW = Math.max(MW_MIN, Math.min(MW_MAX, fit));
  }

  // ---------- Logic checks (only blocks that are shown) ----------
  function validate() {
    var problems = [];
    var count = 0;
    shownBlocks().forEach(function (b) {
      count++;
      if (!(b.start >= 0 && b.end <= CAP && b.start < b.end)) {
        problems.push({ ids: [b.id], text: b.name + ': start must be at least 0, end at most ' + CAP + ', and start before end.' });
      }
    });
    state.streams.forEach(function (s) {
      var list = shownIn(s.id).sort(function (a, c) { return a.start - c.start; });
      for (var k = 1; k < list.length; k++) {
        count++;
        if (list[k].start < list[k - 1].end) {
          problems.push({ ids: [list[k].id, list[k - 1].id], text: s.name + ': "' + list[k - 1].name + '" and "' + list[k].name + '" overlap.' });
        }
      }
    });
    shownBlocks().forEach(function (blk) {
      shownList(blk.after || []).forEach(function (d) {
        count++;
        if (blk.start < d.end) {
          problems.push({ ids: [blk.id, d.id], text: '"' + blk.name + '" starts in month ' + blk.start + ' but needs "' + d.name + '", which ends in month ' + d.end + '.' });
        }
      });
    });
    state.milestones.forEach(function (m, idx) {
      var label = 'Milestone ' + (idx + 1);
      shownList(m.needs).forEach(function (d) {
        count++;
        if (d.end > m.month) {
          problems.push({ ids: [d.id], text: label + ' is in month ' + m.month + ' but "' + d.name + '" ends in month ' + d.end + '.' });
        }
      });
      shownList(m.releases).forEach(function (d) {
        count++;
        if (d.start < m.month) {
          problems.push({ ids: [d.id], text: label + ' is in month ' + m.month + ' but "' + d.name + '" starts in month ' + d.start + '.' });
        }
      });
    });
    return { problems: problems, count: count };
  }
  var lastCheck = { problems: [], count: 0 };

  // ---------- Tooltip (short; details open in a modal) ----------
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
  function tipLines(title, line, hint) {
    tip.replaceChildren();
    h('div', { 'class': 'tt' }, tip, title);
    h('div', { 'class': 'tv' }, tip, line);
    h('div', { 'class': 'muted' }, tip, hint);
  }
  function wireTip(node, fill) {
    node.addEventListener('pointerenter', function (e) { fill(); placeTip(e.clientX, e.clientY); });
    node.addEventListener('pointermove', function (e) { placeTip(e.clientX, e.clientY); });
    node.addEventListener('pointerleave', hideTip);
    node.addEventListener('focus', function () {
      fill();
      var r = node.getBoundingClientRect();
      placeTip(r.left + r.width / 2, r.bottom);
    });
    node.addEventListener('blur', hideTip);
  }

  // ---------- Highlight ----------
  function related(id) {
    var set = {};
    set[id] = true;
    var b = blockById(id);
    shownList(b.after || []).forEach(function (x) { set[x.id] = true; });
    shownBlocks().forEach(function (o) { if ((o.after || []).indexOf(id) >= 0) { set[o.id] = true; } });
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
  var measureCtx = document.createElement('canvas').getContext('2d');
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

  function lanes() {
    var out = [];
    state.streams.forEach(function (s, i) { if (shownIn(s.id).length) { out.push({ s: s, i: i }); } });
    return out;
  }

  function drawRibbon() {
    var svg = $('#ribbon');
    svg.replaceChildren();
    var L = lanes();
    var laneOf = {};
    L.forEach(function (l, k) { laneOf[l.s.id] = k; });
    var W = width();
    var H = HEAD_H + L.length * LANE_H + 8;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.classList.toggle('nodeps', !$('#show-deps').checked);

    el('title', { id: 'ribbon-title' }, svg, 'Ribbon roadmap with ' + L.length + ' streams over ' + axis + ' months');

    var defs = el('defs', null, svg);
    var p1 = el('pattern', { id: 'hatch45', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    el('rect', { width: 6, height: 6, style: 'fill: var(--surface)' }, p1);
    el('line', { x1: 0, y1: 0, x2: 0, y2: 6, style: 'stroke: var(--ink)', 'stroke-width': 2 }, p1);
    var p2 = el('pattern', { id: 'hatch135', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(135)' }, defs);
    el('rect', { width: 6, height: 6, style: 'fill: var(--surface)' }, p2);
    el('line', { x1: 0, y1: 0, x2: 0, y2: 6, style: 'stroke: var(--ink)', 'stroke-width': 2 }, p2);
    var mk = el('marker', { id: 'arrow', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L8,4 L0,8 z', 'class': 'dep-arrow' }, mk);

    // Time axis: years, then ticks every 6 months (every 12 on a long timeline)
    var step = axis > 48 ? 12 : 6;
    var m, y;
    for (y = 0; y * 12 < axis; y++) {
      var span = Math.min(12, axis - y * 12);
      el('text', { 'class': 't2', x: X(12 * y + span / 2), y: 14, 'text-anchor': 'middle' }, svg, 'Year ' + (y + 1));
    }
    for (m = 0; m <= axis; m += step) {
      el('line', { 'class': m % 12 === 0 ? 'axis-line' : 'grid-line', x1: X(m), x2: X(m), y1: HEAD_H - 6, y2: H - 8 }, svg);
      el('text', { 'class': 't2 knock', x: X(m), y: 62, 'text-anchor': 'middle' }, svg, String(m));
    }
    el('text', { 'class': 't2', x: 8, y: 62 }, svg, 'Month');

    // Lanes: separator and a selectable stream name
    L.forEach(function (l, k) {
      var s = l.s;
      var y0 = HEAD_H + k * LANE_H;
      el('line', { 'class': 'grid-line', x1: 0, x2: width(), y1: y0, y2: y0 }, svg);
      var cy = y0 + CENTRE;
      var g = el('g', { 'class': 'lane', tabindex: 0, role: 'button', 'aria-label': s.name + ', open stream details' }, svg);
      el('rect', { 'class': 'hit', x: 0, y: y0 + 2, width: LEFT - 8, height: LANE_H - 4 }, g);
      el('rect', { 'class': 'f' + (l.i + 1), x: 8, y: cy - 5, width: 10, height: 10, rx: 3 }, g);
      var lines = wrapLane(s.name, LEFT - 36);
      var tx = el('text', { 'class': 't-lane', x: 26, y: lines.length === 1 ? cy + 4 : cy - 3 }, g);
      lines.forEach(function (ln, j) { el('tspan', { x: 26, dy: j === 0 ? 0 : 14 }, tx, ln); });
      onActivate(g, function () { openStream(s.id); });
    });
    var yEnd = HEAD_H + L.length * LANE_H;
    el('line', { 'class': 'grid-line', x1: 0, x2: width(), y1: yEnd, y2: yEnd }, svg);

    // Milestones: a line and a short selectable flag (a milestone with no visible blocks is left out)
    state.milestones.forEach(function (ms, i) {
      if (!milestoneShown(ms)) { return; }
      var x = X(ms.month);
      el('line', { 'class': 'ms-line', x1: x, x2: x, y1: 34, y2: H - 8 }, svg);
      var g = el('g', { 'class': 'ms', tabindex: 0, role: 'button', 'aria-label': 'Milestone ' + (i + 1) + ', month ' + ms.month + ', open details' }, svg);
      el('rect', { 'class': 'hit', x: x - 8, y: 24, width: 104, height: 22 }, g);
      el('rect', { 'class': 'ms-diamond', x: x - 4, y: 30, width: 8, height: 8, transform: 'rotate(45 ' + x + ' 34)' }, g);
      el('text', { 'class': 't-ms', x: x + 10, y: 38 }, g, 'Milestone ' + (i + 1));
      onActivate(g, function () { openMilestone(i); });
      wireTip(g, function () { tipLines('Milestone ' + (i + 1) + ': ' + ms.name, 'Month ' + ms.month, 'Select for details'); });
    });

    // Blocks (no text on the chart)
    var pos = {};
    var blocksLayer = el('g', null, svg);
    shownBlocks().forEach(function (b) {
      var si = streamIndex(b.stream);
      var y0 = HEAD_H + laneOf[b.stream] * LANE_H;
      var cy = y0 + CENTRE;
      var x = X(b.start) + 1;
      var w = Math.max(2, (b.end - b.start) * MW - 2);
      var th = b.effort * UNIT;
      pos[b.id] = { x0: X(b.start), x1: X(b.end), cy: cy };

      var g = el('g', { 'class': 'block', 'data-id': b.id, tabindex: 0, role: 'button',
        'aria-label': b.name + '. ' + streamName(b.stream) + '. Months ' + b.start + ' to ' + b.end + '. Effort ' + b.effort + ' of 5. Open details.' }, blocksLayer);
      el('rect', { 'class': 'vis f' + (si + 1), x: x, y: cy - th / 2, width: w, height: th, rx: Math.min(4, th / 2) }, g);
      el('rect', { 'class': 'hit', x: x, y: y0 + 4, width: w, height: LANE_H - 8 }, g);

      onActivate(g, function () { hideTip(); openBlock(b.id); });
      g.addEventListener('pointerenter', function () { highlight(b.id); });
      g.addEventListener('pointerleave', function () { highlight(null); });
      g.addEventListener('focus', function () { highlight(b.id); });
      g.addEventListener('blur', function () { highlight(null); });
      wireTip(g, function () { tipLines(b.name, 'Months ' + b.start + ' to ' + b.end + ', effort ' + b.effort + ' of 5', 'Select for details'); });
    });

    // Dependencies (hidden unless switched on or a block is highlighted)
    var depLayer = el('g', null, svg);
    shownBlocks().forEach(function (b) {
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

  // ---------- Effort columns ----------
  function effortByMonth() {
    var rows = [];
    for (var m = 0; m < axis; m++) {
      var perStream = state.streams.map(function (s) {
        var sum = 0;
        shownIn(s.id).forEach(function (b) { if (b.start <= m && m < b.end) { sum += b.effort; } });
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
    var gridStep = maxTotal > 20 ? 10 : 5;
    var yMax = Math.ceil(maxTotal / gridStep) * gridStep;
    var unit = PLOT_H / yMax;
    var bottom = PLOT_TOP + PLOT_H;
    var H = bottom + 30;
    var cw = colW();
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    el('title', { id: 'columns-title' }, svg, 'Stacked columns of total effort per month, by stream');

    var v, m;
    for (v = 0; v <= yMax; v += gridStep) {
      var gy = bottom - v * unit;
      el('line', { 'class': v === 0 ? 'axis-line' : 'grid-line', x1: LEFT, x2: W - RIGHT, y1: gy, y2: gy }, svg);
      el('text', { 'class': 't2', x: LEFT - 8, y: gy + 4, 'text-anchor': 'end' }, svg, String(v));
    }
    var step = axis > 48 ? 12 : 6;
    for (m = 0; m <= axis; m += step) {
      el('text', { 'class': 't2', x: X(m), y: bottom + 18, 'text-anchor': 'middle' }, svg, String(m));
    }
    el('text', { 'class': 't2', x: 8, y: bottom + 18 }, svg, 'Month');
    state.milestones.forEach(function (ms) {
      if (!milestoneShown(ms)) { return; }
      el('line', { 'class': 'ms-line', x1: X(ms.month), x2: X(ms.month), y1: PLOT_TOP, y2: bottom }, svg);
    });

    rows.forEach(function (r) {
      var g = el('g', { 'class': 'col', tabindex: 0, role: 'button',
        'aria-label': 'Months ' + r.m + ' to ' + (r.m + 1) + ': total effort ' + r.total + '. Open breakdown.' }, svg);
      var cum = 0;
      var lastIdx = -1;
      r.per.forEach(function (e, i) { if (e > 0) { lastIdx = i; } });
      r.per.forEach(function (e, i) {
        if (e <= 0) { return; }
        var x = X(r.m) + (MW - cw) / 2;
        var yTop = bottom - (cum + e) * unit + 1;
        var hh = e * unit - 2;
        if (i === lastIdx) {
          var rad = Math.min(4, hh / 2);
          var d = 'M' + x + ',' + (yTop + hh) + ' V' + (yTop + rad) + ' Q' + x + ',' + yTop + ' ' + (x + rad) + ',' + yTop +
            ' H' + (x + cw - rad) + ' Q' + (x + cw) + ',' + yTop + ' ' + (x + cw) + ',' + (yTop + rad) + ' V' + (yTop + hh) + ' Z';
          el('path', { 'class': 'vis f' + (i + 1), d: d }, g);
        } else {
          el('rect', { 'class': 'vis f' + (i + 1), x: x, y: yTop, width: cw, height: hh }, g);
        }
        cum += e;
      });
      el('rect', { 'class': 'hit', x: X(r.m), y: PLOT_TOP, width: MW, height: PLOT_H }, g);
      onActivate(g, function () { hideTip(); openMonth(r.m); });
      wireTip(g, function () { tipLines('Months ' + r.m + ' to ' + (r.m + 1), 'Total effort ' + r.total, 'Select for the breakdown'); });
    });
  }

  // ---------- Legend (effort chart only; streams with no shown blocks are left out) ----------
  function drawLegend() {
    var ul = $('#legend');
    ul.replaceChildren();
    lanes().forEach(function (l) {
      var li = h('li', null, ul);
      var sw = h('span', { 'class': 'sw' }, li);
      sw.style.background = 'var(--s' + (l.i + 1) + ')';
      h('span', null, li, l.s.name);
    });
  }

  // ---------- Modal layers ----------
  var stack = [];
  var modalSeq = 0;

  function closeAll() { stack.slice().reverse().forEach(function (d) { d.close(); }); }

  function openModal(opts) {
    hideTip();
    var id = 'modal-title-' + (++modalSeq);
    var dlg = h('dialog', { 'class': 'modal', 'aria-labelledby': id }, document.body);
    var box = h('div', { 'class': 'mbox' }, dlg);
    var head = h('div', { 'class': 'mhead' }, box);
    var tw = h('div', null, head);
    if (opts.kicker) {
      var k = h('div', { 'class': 'kicker' }, tw);
      if (opts.kickerIndex !== undefined) {
        var sw = h('span', { 'class': 'sw' }, k);
        sw.style.background = 'var(--s' + (opts.kickerIndex + 1) + ')';
      }
      h('span', null, k, opts.kicker);
    }
    h('h2', { id: id }, tw, opts.title);
    var x = h('button', { type: 'button', 'class': 'mclose', 'aria-label': 'Close this layer' }, head, '×');
    var body = h('div', { 'class': 'mbody' }, box);
    opts.build(body);
    var foot = h('div', { 'class': 'mfoot' }, box);
    var layered = stack.length > 0;
    if (layered) {
      var back = h('button', { type: 'button', 'class': 'plain' }, foot, 'Back');
      back.addEventListener('click', function () { dlg.close(); });
    }
    var done = h('button', { type: 'button', 'class': 'plain' }, foot, layered ? 'Close all' : 'Close');
    done.addEventListener('click', closeAll);
    x.addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) { dlg.close(); } });
    dlg.addEventListener('close', function () {
      var i = stack.indexOf(dlg);
      if (i >= 0) { stack.splice(i, 1); }
      dlg.remove();
    });
    stack.push(dlg);
    dlg.showModal();
    done.focus();
  }

  function section(body, title) {
    var s = h('div', { 'class': 'sect' }, body);
    h('h3', null, s, title);
    return s;
  }
  function bullets(parent, items) {
    var ul = h('ul', null, parent);
    items.forEach(function (t) { h('li', null, ul, t); });
  }
  function pips(parent, n, si) {
    var w = h('span', { 'class': 'pips', role: 'img', 'aria-label': 'Effort ' + n + ' of 5' }, parent);
    for (var i = 1; i <= 5; i++) {
      var p = h('span', { 'class': 'pip' }, w);
      if (i <= n) { p.style.background = 'var(--s' + (si + 1) + ')'; }
    }
    return w;
  }
  function blockRow(parent, b) {
    var si = streamIndex(b.stream);
    var btn = h('button', { type: 'button', 'class': 'row' }, parent);
    var sw = h('span', { 'class': 'sw' }, btn);
    sw.style.background = 'var(--s' + (si + 1) + ')';
    var txt = h('span', { 'class': 'rt' }, btn);
    h('span', { 'class': 'rn' }, txt, b.name);
    h('span', { 'class': 'rm' }, txt, 'Months ' + b.start + ' to ' + b.end);
    pips(btn, b.effort, si);
    btn.addEventListener('click', function () { openBlock(b.id); });
  }
  function textRow(parent, label, sub, fn) {
    var btn = h('button', { type: 'button', 'class': 'row' }, parent);
    var txt = h('span', { 'class': 'rt' }, btn);
    h('span', { 'class': 'rn' }, txt, label);
    if (sub) { h('span', { 'class': 'rm' }, txt, sub); }
    btn.addEventListener('click', fn);
  }

  function openBlock(id) {
    var b = blockById(id);
    var si = streamIndex(b.stream);
    openModal({
      kicker: streamName(b.stream), kickerIndex: si, title: b.name,
      build: function (body) {
        var facts = h('div', { 'class': 'facts' }, body);
        h('span', { 'class': 'tv' }, facts, 'Months ' + b.start + ' to ' + b.end);
        h('span', { 'class': 'muted' }, facts, '(' + (b.end - b.start) + ' months)');
        pips(facts, b.effort, si);
        h('span', { 'class': 'muted' }, facts, 'Effort ' + b.effort + ' of 5');

        var what = section(body, 'What it is and why it is needed');
        b.note.split('\n\n').forEach(function (para) { h('p', { 'class': 'lead' }, what, para); });

        var needs = shownList(b.after || []);
        if (needs.length) {
          var n = section(body, 'Needs first');
          needs.forEach(function (d) { blockRow(n, d); });
        }
        var dependents = shownBlocks().filter(function (o) { return (o.after || []).indexOf(id) >= 0; });
        if (dependents.length) {
          var u = section(body, 'Needed by');
          dependents.forEach(function (d) { blockRow(u, d); });
        }
        var ms = [];
        state.milestones.forEach(function (m, i) {
          if (m.needs.indexOf(id) >= 0) { ms.push({ i: i, text: 'Finished by milestone ' + (i + 1) + ' (month ' + m.month + ')' }); }
          if (m.releases.indexOf(id) >= 0) { ms.push({ i: i, text: 'Starts at or after milestone ' + (i + 1) + ' (month ' + m.month + ')' }); }
        });
        if (ms.length) {
          var ms2 = section(body, 'Milestones');
          ms.forEach(function (x) { textRow(ms2, x.text, state.milestones[x.i].name, function () { openMilestone(x.i); }); });
        }

        var issues = lastCheck.problems.filter(function (p) { return p.ids.indexOf(id) >= 0; });
        if (issues.length) {
          var c = section(body, 'Logic check');
          bullets(c, issues.map(function (p) { return p.text; }));
        }
      }
    });
  }

  function openMilestone(i) {
    var m = state.milestones[i];
    openModal({
      kicker: 'Milestone ' + (i + 1), title: m.name,
      build: function (body) {
        var facts = h('div', { 'class': 'facts' }, body);
        h('span', { 'class': 'tv' }, facts, 'Month ' + m.month);
        h('p', { 'class': 'lead' }, section(body, 'What it means'), m.note);
        var needs = shownList(m.needs);
        if (needs.length) {
          var n = section(body, 'Finished by then');
          needs.forEach(function (b) { blockRow(n, b); });
        }
        var rel = shownList(m.releases);
        if (rel.length) {
          var r = section(body, 'Starts at or after');
          rel.forEach(function (b) { blockRow(r, b); });
        }
      }
    });
  }

  function openStream(id) {
    var si = streamIndex(id);
    var list = shownIn(id).sort(function (a, c) { return a.start - c.start; });
    var start = Math.min.apply(null, list.map(function (b) { return b.start; }));
    var end = Math.max.apply(null, list.map(function (b) { return b.end; }));
    var total = state.blocks.filter(function (b) { return b.stream === id; }).length;
    openModal({
      kicker: 'Stream', kickerIndex: si, title: state.streams[si].name,
      build: function (body) {
        var facts = h('div', { 'class': 'facts' }, body);
        h('span', { 'class': 'tv' }, facts, 'Months ' + start + ' to ' + end);
        h('span', { 'class': 'muted' }, facts, list.length === total ? list.length + ' blocks' : list.length + ' of ' + total + ' blocks shown');
        var s = section(body, 'Blocks in order');
        list.forEach(function (b) { blockRow(s, b); });
      }
    });
  }

  function openMonth(m) {
    var row = effortByMonth()[m];
    openModal({
      kicker: 'Effort per month', title: 'Months ' + m + ' to ' + (m + 1),
      build: function (body) {
        var facts = h('div', { 'class': 'facts' }, body);
        h('span', { 'class': 'tv' }, facts, 'Total effort ' + row.total);
        state.streams.forEach(function (s, i) {
          if (row.per[i] <= 0) { return; }
          var sec = section(body, s.name + ': ' + row.per[i]);
          shownIn(s.id).filter(function (b) { return b.start <= m && m < b.end; })
            .forEach(function (b) { blockRow(sec, b); });
        });
      }
    });
  }

  function openAbout() {
    openModal({
      kicker: 'About', title: 'How to read this roadmap',
      build: function (body) {
        h('p', { 'class': 'lead' }, section(body, 'What it shows'),
          'The work needed to take a tool used inside one organisation and offer it to other organisations as a white-label SaaS product, laid out on a monthly timeline in streams. Each stream is split into blocks of work, and each block is one capability.');
        bullets(section(body, 'Reading the chart'), [
          'Each row is a stream. A stream starts when its first block starts.',
          'Thickness is relative effort, from 1 (thin) to 5 (thick).',
          'Diamonds are milestones. Milestones 1 and 2 are conditions on progress. Milestone 3 is a trigger set by committed demand, so its month moves with the market.',
          'The lower chart adds up the effort of every active block in each month.',
          'A dependency means a block cannot start until another has ended. Hover or focus a block to see its links, or switch all of them on.'
        ]);
        bullets(section(body, 'Terms'), [
          'Provider: the organisation that owns the tool and sells it.',
          'Partner: an organisation that resells the product under its own brand.',
          'Customer organisation: a customer of a partner.',
          'End user: a person who uses the product inside a customer organisation.',
          'Tenant: a separate space in the product for one party, arranged in four levels from provider to end user.'
        ]);
        bullets(section(body, 'What the numbers mean'), [
          'Months count from the decision to commercialise the tool (month 0).',
          'Effort is a relative scale from 1 to 5 with no unit. A higher number means more people and cost in that block.',
          'Both are planning assumptions, not measurements. Use Edit data to test other values.'
        ]);
        bullets(section(body, 'Changing the plan'), [
          'In Edit data, change the months and effort of a block, or untick a block to take it off the chart if the team decides it is not needed.',
          'The timeline, lanes, effort chart and checks adjust to what is shown. A stream with no blocks shown has no lane.',
          'Hidden blocks do not count in the checks. A block that needs a hidden block still starts on its own dates.'
        ]);
      }
    });
  }

  function openChecks() {
    openModal({
      kicker: 'Logic checks', title: lastCheck.problems.length ? 'Some checks fail' : (lastCheck.count ? 'All ' + lastCheck.count + ' checks pass' : 'No checks to run'),
      build: function (body) {
        h('p', { 'class': 'lead' }, body,
          'Blocks in a stream do not overlap. A block starts after the blocks it needs. Milestones come after the work they need and before the work they release. Blocks that are not shown are left out.');
        if (lastCheck.problems.length) {
          var s = section(body, lastCheck.problems.length + ' of ' + lastCheck.count + ' fail');
          lastCheck.problems.forEach(function (p) {
            textRow(s, p.text, 'Open the first block involved', function () { openBlock(p.ids[0]); });
          });
        }
      }
    });
  }

  // ---------- Edit data ----------
  var collapsed = {};
  var rowRefs = {};       // block id -> { tr, box, hint }
  var headRefs = {};      // stream id -> { box, sum, btn }
  var msRefs = [];        // milestone rows

  function chevron(parent) {
    var s = el('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, parent);
    el('path', { d: 'M4 6 L8 10 L12 6' }, s);
  }

  function numInput(value, min, max, label, onChange) {
    var inp = h('input', { type: 'number', min: min, max: max, step: 1, value: value, 'aria-label': label });
    inp.addEventListener('input', function () {
      var v = parseInt(inp.value, 10);
      if (isNaN(v)) { return; }
      onChange(v);
    });
    return inp;
  }

  function setCollapsed(key, on) {
    collapsed[key] = on;
    if (key === 'milestones') {
      $('#ms-wrap').hidden = on;
      $('#ms-toggle').setAttribute('aria-expanded', String(!on));
      return;
    }
    headRefs[key].btn.setAttribute('aria-expanded', String(!on));
    document.querySelectorAll('#blocks-body tr[data-stream="' + key + '"]').forEach(function (tr) { tr.hidden = on; });
  }

  function buildTables() {
    var tb = $('#blocks-body');
    tb.replaceChildren();
    rowRefs = {};
    headRefs = {};
    msRefs = [];
    state.streams.forEach(function (s, i) {
      var hr = h('tr', { 'class': 'stream-row' }, tb);
      var th = h('th', { colspan: 6, scope: 'colgroup' }, hr);
      var wrap = h('div', { 'class': 'sr-row' }, th);
      var btn = h('button', { type: 'button', 'class': 'sr-toggle', 'aria-expanded': 'true' }, wrap);
      chevron(btn);
      var sw = h('span', { 'class': 'sw' }, btn);
      sw.style.background = 'var(--s' + (i + 1) + ')';
      h('span', { 'class': 'sr-name' }, btn, s.name);
      var sum = h('span', { 'class': 'sr-summary' }, wrap);
      var lab = h('label', { 'class': 'check sr-show' }, wrap);
      var box = h('input', { type: 'checkbox', 'aria-label': 'Show every block in ' + s.name + ' on the chart' }, lab);
      h('span', null, lab, 'Show stream');
      headRefs[s.id] = { btn: btn, sum: sum, box: box };
      btn.addEventListener('click', function () { setCollapsed(s.id, btn.getAttribute('aria-expanded') === 'true'); });
      box.addEventListener('change', function () {
        var on = box.checked;
        state.blocks.forEach(function (b) { if (b.stream === s.id) { b.hidden = !on; } });
        refresh();
      });

      state.blocks.filter(function (b) { return b.stream === s.id; }).forEach(function (b) {
        var tr = h('tr', { 'data-id': b.id, 'data-stream': s.id }, tb);
        var nameCell = h('th', { scope: 'row', 'class': 'blk' }, tr);
        var inc = h('label', { 'class': 'inc' }, nameCell);
        var cb = h('input', { type: 'checkbox', 'aria-label': 'Show “' + b.name + '” on the chart' }, inc);
        var nm = h('span', null, inc);
        h('span', null, nm, b.name);
        var hint = h('div', { 'class': 'hint' }, nm);
        cb.addEventListener('change', function () { b.hidden = !cb.checked; refresh(); });
        h('td', null, tr).appendChild(numInput(b.start, 0, CAP - 1, b.name + ' start month', function (v) { b.start = v; refresh(); }));
        h('td', null, tr).appendChild(numInput(b.end, 1, CAP, b.name + ' end month', function (v) { b.end = v; refresh(); }));
        h('td', null, tr).appendChild(numInput(b.effort, 1, 5, b.name + ' effort', function (v) { b.effort = Math.max(1, Math.min(5, v)); refresh(); }));
        h('td', null, tr, (b.after && b.after.length) ? names(b.after).join('; ') : 'None');
        h('td', { 'class': 'note' }, tr, b.note.replace(/\n\n/g, ' '));
        rowRefs[b.id] = { tr: tr, box: cb, hint: hint };
      });
    });

    var mb = $('#milestones-body');
    mb.replaceChildren();
    state.milestones.forEach(function (m, i) {
      var tr = h('tr', null, mb);
      var th = h('th', { scope: 'row', 'class': 'blk' }, tr);
      h('span', null, th, 'Milestone ' + (i + 1) + ': ' + m.name);
      var hint = h('div', { 'class': 'hint' }, th);
      h('td', null, tr).appendChild(numInput(m.month, 0, CAP, 'Milestone ' + (i + 1) + ' month', function (v) { m.month = v; refresh(); }));
      h('td', null, tr, names(m.needs).join('; '));
      h('td', null, tr, names(m.releases).join('; '));
      h('td', { 'class': 'note' }, tr, m.note);
      msRefs.push({ tr: tr, hint: hint, m: m });
    });
    collapsed = {};
  }

  function updateTables() {
    state.blocks.forEach(function (b) {
      var r = rowRefs[b.id];
      if (!r) { return; }
      r.box.checked = shown(b);
      r.tr.classList.toggle('off', !shown(b));
      var dependants = shownBlocks().filter(function (o) { return (o.after || []).indexOf(b.id) >= 0; });
      r.hint.textContent = (!shown(b) && dependants.length)
        ? 'Not shown. Blocks that need it still start on their own dates: ' + dependants.map(function (d) { return d.name; }).join('; ') + '.'
        : (!shown(b) ? 'Not shown on the chart.' : '');
    });
    state.streams.forEach(function (s) {
      var all = state.blocks.filter(function (b) { return b.stream === s.id; });
      var on = shownIn(s.id);
      var ref = headRefs[s.id];
      ref.box.checked = on.length === all.length;
      ref.box.indeterminate = on.length > 0 && on.length < all.length;
      var range = on.length
        ? ', months ' + Math.min.apply(null, on.map(function (b) { return b.start; })) + ' to ' + Math.max.apply(null, on.map(function (b) { return b.end; }))
        : '';
      ref.sum.textContent = on.length + ' of ' + all.length + ' shown' + range;
    });
    msRefs.forEach(function (r) {
      var on = milestoneShown(r.m);
      r.tr.classList.toggle('off', !on);
      r.hint.textContent = on ? '' : 'Not shown: every block it refers to is hidden.';
    });
  }

  // ---------- Checks indicator and JSON ----------
  function renderChecks() {
    lastCheck = validate();
    var res = lastCheck;
    var bad = {};
    res.problems.forEach(function (p) { p.ids.forEach(function (id) { bad[id] = true; }); });
    document.querySelectorAll('#blocks-body tr[data-id]').forEach(function (tr) {
      tr.classList.toggle('bad', !!bad[tr.getAttribute('data-id')]);
    });
    var pill = $('#checks-pill');
    pill.replaceChildren();
    var icon = el('svg', { width: 14, height: 14, viewBox: '0 0 16 16', 'aria-hidden': 'true' }, pill);
    if (!res.problems.length) {
      el('circle', { cx: 8, cy: 8, r: 8, fill: '#0aac23' }, icon);
      el('path', { d: 'M4.5 8.3 L7 10.8 L11.5 5.8', fill: 'none', stroke: '#0b0b0b', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, icon);
      h('span', null, pill, res.count ? 'All ' + res.count + ' checks pass' : 'No checks to run');
    } else {
      el('path', { d: 'M8 1 L15.5 14.5 H0.5 Z', fill: '#dc3c3d' }, icon);
      el('path', { d: 'M8 6 V10 M8 12 V12.2', stroke: '#ffffff', 'stroke-width': 1.8, 'stroke-linecap': 'round' }, icon);
      h('span', null, pill, res.problems.length + (res.problems.length === 1 ? ' check fails' : ' checks fail'));
    }
    var out = {
      blocks: state.blocks.map(function (b) { return { id: b.id, start: b.start, end: b.end, effort: b.effort, hidden: !!b.hidden }; }),
      milestones: state.milestones.map(function (m) { return { id: m.id, month: m.month }; })
    };
    $('#json').value = JSON.stringify(out, null, 2);
  }

  function refresh() {
    axis = axisMonths();
    fitScale();
    var any = shownBlocks().length > 0;
    $('#empty').hidden = any;
    $('#ribbon-card').hidden = !any;
    $('#columns-card').hidden = !any;
    if (any) {
      drawLegend();
      drawRibbon();
      drawColumns();
    }
    renderChecks();
    updateTables();
  }

  // ---------- Controls ----------
  var tabButtons = [$('#view-chart'), $('#view-table')];
  function setView(view, focus) {
    var chart = view === 'chart';
    closeAll();
    $('#chart-view').hidden = !chart;
    $('#table-view').hidden = chart;
    tabButtons.forEach(function (b, i) {
      var on = (i === 0) === chart;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      if (on && focus) { b.focus(); }
    });
    hideTip();
    if (chart) { refresh(); }
  }
  tabButtons.forEach(function (b, i) {
    b.addEventListener('click', function () { setView(i === 0 ? 'chart' : 'table'); });
    b.addEventListener('keydown', function (e) {
      var next = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { next = 1 - i; }
      else if (e.key === 'Home') { next = 0; }
      else if (e.key === 'End') { next = 1; }
      if (next >= 0) { e.preventDefault(); setView(next === 0 ? 'chart' : 'table', true); }
    });
  });
  $('#show-deps').addEventListener('change', function () { $('#ribbon').classList.toggle('nodeps', !this.checked); });
  $('#reset').addEventListener('click', function () {
    closeAll();
    state = JSON.parse(JSON.stringify(ORIGINAL));
    buildTables();
    refresh();
  });
  $('#open-about').addEventListener('click', openAbout);
  $('#checks-pill').addEventListener('click', openChecks);
  $('#empty-edit').addEventListener('click', function () { setView('table', true); });
  $('#expand-all').addEventListener('click', function () {
    state.streams.forEach(function (s) { setCollapsed(s.id, false); });
    setCollapsed('milestones', false);
  });
  $('#collapse-all').addEventListener('click', function () {
    state.streams.forEach(function (s) { setCollapsed(s.id, true); });
    setCollapsed('milestones', true);
  });
  chevron($('#ms-toggle'));
  $('#ms-toggle').insertBefore($('#ms-toggle').lastChild, $('#ms-toggle').firstChild);
  $('#ms-toggle').addEventListener('click', function () { setCollapsed('milestones', $('#ms-toggle').getAttribute('aria-expanded') === 'true'); });

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      var before = MW;
      if (!$('#chart-view').hidden) { fitScale(); if (MW !== before) { refresh(); } }
    }, 120);
  });

  var themes = ['auto', 'light', 'dark'];
  var themeIdx = 0;
  function drawThemeIcon() {
    var btn = $('#theme');
    var t = themes[themeIdx];
    btn.replaceChildren();
    btn.setAttribute('aria-label', 'Colour theme: ' + t + '. Select to change.');
    btn.title = 'Colour theme: ' + t;
    var s = el('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, btn);
    if (t === 'light') {
      el('circle', { cx: 12, cy: 12, r: 4 }, s);
      el('path', { d: 'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4' }, s);
    } else if (t === 'dark') {
      el('path', { d: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z' }, s);
    } else {
      el('circle', { cx: 12, cy: 12, r: 9 }, s);
      el('path', { d: 'M12 3a9 9 0 0 1 0 18z', fill: 'currentColor' }, s);
    }
  }
  $('#theme').addEventListener('click', function () {
    themeIdx = (themeIdx + 1) % themes.length;
    var t = themes[themeIdx];
    if (t === 'auto') { document.documentElement.removeAttribute('data-theme'); }
    else { document.documentElement.setAttribute('data-theme', t); }
    drawThemeIcon();
  });
  drawThemeIcon();

  buildTables();
  refresh();
})();
