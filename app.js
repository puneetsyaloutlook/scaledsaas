(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var ORIGINAL = JSON.parse(JSON.stringify(window.ROADMAP));
  var state = JSON.parse(JSON.stringify(ORIGINAL));

  // Layout constants (pixels)
  var LEFT = 176;       // space for stream names and the effort axis
  var RIGHT = 28;
  var HEAD_H = 104;     // maturity levels, month label, milestones and month ticks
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

  function icon(parent, name, size) {
    var s = el('svg', { 'class': 'pd-icon' + (size ? ' pd-icon--' + size : ''), 'aria-hidden': 'true' }, parent);
    el('use', { href: '#pd-i-' + name }, s);
    return s;
  }
  function colW() { return Math.round(MW * 0.7); }
  function X(m) { return LEFT + m * MW; }
  function width() { return LEFT + axis * MW + RIGHT; }
  function blockById(id) { return state.blocks.filter(function (b) { return b.id === id; })[0]; }
  function streamIndex(id) { for (var i = 0; i < state.streams.length; i++) { if (state.streams[i].id === id) { return i; } } return -1; }
  function streamName(id) { return state.streams[streamIndex(id)].name; }
  var LENSES = (window.ROADMAP.lenses || []);
  function lensName(id) { for (var i = 0; i < LENSES.length; i++) { if (LENSES[i].id === id) { return LENSES[i].name; } } return ''; }
  function lensText(b) { return lensName(b.lens) + (b.lens2 ? ', also ' + lensName(b.lens2).toLowerCase() : ''); }
  var lensFocus = null;
  var MATURITY = (window.ROADMAP.maturity || []);
  function maturityMonth(lv) {
    if (typeof lv.by === 'number') { return pace() === 1 ? lv.by : planEnd; }
    for (var i = 0; i < state.milestones.length; i++) { if (state.milestones[i].id === lv.by) { var m = state.milestones[i]; return m.vm !== undefined ? m.vm : m.month; } }
    return null;
  }
  function maturityFor(msId) { return MATURITY.filter(function (lv) { return lv.by === msId; })[0] || null; }
  function maturityWhen(lv) {
    var i = -1;
    state.milestones.forEach(function (m, k) { if (m.id === lv.by) { i = k; } });
    return i >= 0 ? 'milestone ' + (i + 1) + ', month ' + maturityMonth(lv) : 'month ' + maturityMonth(lv);
  }
  function drawMaturity(svg) {
    var prev = 0;
    el('text', { 'class': 't-head', x: 8, y: 20 }, svg, 'Maturity');
    MATURITY.forEach(function (lv, i) {
      var end = maturityMonth(lv);
      if (end === null) { return; }
      end = Math.min(end, axis);
      var x0 = X(prev), x1 = X(end);
      var g = el('g', { 'class': 'mat', tabindex: 0, role: 'button', 'aria-label': lv.name + ' by ' + maturityWhen(lv) + '. Open details.' }, svg);
      el('rect', { 'class': 'mat-band mat-' + (i + 1), x: x0 + 1, y: 6, width: Math.max(2, x1 - x0 - 2), height: 22, rx: 2 }, g);
      measureCtx.font = '600 12px ' + getComputedStyle(document.body).fontFamily;
      var full = lv.name + ' by month ' + maturityMonth(lv);
      var label = measureCtx.measureText(full).width + 16 <= x1 - x0 ? full : lv.name;
      el('text', { 'class': 't-mat', x: x0 + 8, y: 21 }, g, label);
      el('rect', { 'class': 'hit', x: x0, y: 6, width: Math.max(2, x1 - x0), height: 22 }, g);
      onActivate(g, function () { openMaturity(i); });
      wireTip(g, function () { tipLines(lv.name + ' by ' + maturityWhen(lv), lv.def, 'Select for details'); });
      prev = end;
    });
  }
  function names(ids) { return ids.map(function (i) { var b = blockById(i); return b ? b.name : i; }); }
  var SCALES = (window.ROADMAP.scales || []);
  function scaleIdx(id) { for (var i = 0; i < SCALES.length; i++) { if (SCALES[i].id === id) { return i; } } return 0; }
  function scaleName(id) { return SCALES[scaleIdx(id)] ? SCALES[scaleIdx(id)].name : ''; }
  // A block is in scope when the chosen client scale is at least the smallest scale it is needed at.
  function inScale(b) { return !b.scale || !state.scale || scaleIdx(state.scale) >= scaleIdx(b.scale); }
  function shown(b) { return !!b && !b.hidden && inScale(b); }
  function shownBlocks() { return state.blocks.filter(shown); }
  function shownIn(streamId) { return state.blocks.filter(function (b) { return b.stream === streamId && shown(b); }); }
  function shownList(ids) { return ids.map(blockById).filter(shown); }
  // ---------- Schedule for the chosen scale ----------
  // The inputs hold the full plan. At a smaller scale, start months and the length of
  // blocks that are not fixed are multiplied by the scale's pace, and every block still
  // starts after the blocks and milestones it needs. At pace 1 this returns the full plan.
  var planEnd = 0;
  function pace() { var sc = SCALES[scaleIdx(state.scale)]; return sc && sc.pace ? sc.pace : 1; }
  // Months set by hand at a smaller scale replace the shortened months for that scale.
  function setAt(b) { return pace() < 1 && b.at && b.at[state.scale] ? b.at[state.scale] : null; }
  function msAt(m) { return pace() < 1 && m.at && m.at[state.scale] != null ? m.at[state.scale] : null; }
  function baseStart(b) { var o = setAt(b); return o ? o.start : Math.round(b.start * pace()); }
  function baseMonth(m) { var o = msAt(m); return o != null ? o : Math.round(m.month * pace()); }
  function schedule() {
    var f = pace();
    var list = shownBlocks().slice().sort(function (a, c) { return a.start - c.start || a.end - c.end; });
    list.forEach(function (b) {
      var o = setAt(b);
      b.dur = o ? Math.max(1, o.end - o.start) : b.fixed ? b.end - b.start : Math.max(1, Math.round((b.end - b.start) * f));
      b.vs = baseStart(b); b.ve = b.vs + b.dur;
    });
    state.milestones.forEach(function (m) { m.vm = baseMonth(m); });
    for (var pass = 0; pass < 30; pass++) {
      var moved = false;
      state.milestones.forEach(function (m) {
        var v = baseMonth(m);
        shownList(m.needs).forEach(function (d) { if (!d.untilEnd && d.ve > v) { v = d.ve; } });
        if (v !== m.vm) { m.vm = v; moved = true; }
      });
      var lastInStream = {};
      list.forEach(function (b) {
        // At a smaller scale, work in a stream follows straight on from the work before it,
        // so the people on that stream are not left without work. Only the work a
        // capability needs can delay it. The first capability in a stream keeps its start.
        // A block that runs to the end of the plan has its own track below the stream's work.
        var prev = b.untilEnd ? null : lastInStream[b.stream];
        var follow = f < 1 && !!prev;
        var o = setAt(b);
        var s = follow ? (o ? Math.max(o.start, prev.ve) : prev.ve) : baseStart(b);
        shownList(b.after || []).forEach(function (d) { if (d.ve > s) { s = d.ve; } });
        if (prev && prev.ve > s) { s = prev.ve; }
        if (!follow) { state.milestones.forEach(function (m) { if (m.releases.indexOf(b.id) >= 0 && m.vm > s) { s = m.vm; } }); }
        if (s !== b.vs) { b.vs = s; b.ve = s + b.dur; moved = true; }
        if (!b.untilEnd) { lastInStream[b.stream] = b; }
      });
      if (!moved) { break; }
    }
    planEnd = 0;
    list.forEach(function (b) { if (!b.untilEnd && b.ve > planEnd) { planEnd = b.ve; } });
    state.milestones.forEach(function (m) { if (milestoneShown(m) && m.vm > planEnd) { planEnd = m.vm; } });
    list.forEach(function (b) { if (b.untilEnd) { b.ve = Math.max(b.vs + 1, planEnd); } });
  }
  function fullEnd() {
    var end = 0;
    state.blocks.forEach(function (b) { if (!b.hidden && !b.untilEnd && b.end > end) { end = b.end; } });
    state.milestones.forEach(function (m) { if (m.month > end) { end = m.month; } });
    return end;
  }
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
    state.blocks.forEach(function (b) { if (!b.hidden && b.end > end) { end = b.end; } });
    state.milestones.forEach(function (m) { if (milestoneShown(m) && m.month > end) { end = m.month; } });
    if (planEnd > end) { end = planEnd; }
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
        problems.push({ ids: [b.id], text: '"' + b.name + '" needs a start month of 0 or more, an end month of ' + CAP + ' or less, and an end after its start.' });
      }
    });
    state.streams.forEach(function (s) {
      var list = shownIn(s.id).filter(function (b) { return !b.untilEnd; }).sort(function (a, c) { return a.start - c.start; });
      for (var k = 1; k < list.length; k++) {
        count++;
        if (list[k].start < list[k - 1].end) {
          problems.push({ ids: [list[k].id, list[k - 1].id], text: 'In ' + s.name + ', "' + list[k].name + '" starts in month ' + list[k].start + ', before "' + list[k - 1].name + '" ends in month ' + list[k - 1].end + '. Work in one stream runs one item at a time.' });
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
          problems.push({ ids: [d.id], text: label + ' (month ' + m.month + ') needs "' + d.name + '" finished, but it ends in month ' + d.end + '.' });
        }
      });
      shownList(m.releases).forEach(function (d) {
        count++;
        if (d.start < m.month) {
          problems.push({ ids: [d.id], text: '"' + d.name + '" starts in month ' + d.start + ', before ' + label + ' (month ' + m.month + ') allows it to start.' });
        }
      });
    });
    var prevM = -1;
    MATURITY.forEach(function (lv, i) {
      var mm = maturityMonth(lv);
      if (mm === null) { return; }
      count++;
      if (mm <= prevM) {
        problems.push({ ids: [], text: 'Maturity level "' + lv.name + '" is reached in month ' + mm + ', which is not after the level before it.' });
      }
      prevM = mm;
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
  function tipLines(title) {
    tip.replaceChildren();
    h('div', { 'class': 'tt' }, tip, title);
    var rest = Array.prototype.slice.call(arguments, 1);
    rest.forEach(function (line, i) {
      h('div', { 'class': i === rest.length - 1 ? 'muted' : 'tv' }, tip, line);
    });
  }
  // Touch has no hover: a tap opens the detail layer, so tooltips are mouse and keyboard only.
  var lastPointer = 'mouse';
  document.addEventListener('pointerdown', function (e) { lastPointer = e.pointerType; if (e.pointerType !== 'mouse') { hideTip(); } }, true);
  window.addEventListener('scroll', hideTip, true);
  function wireTip(node, fill) {
    node.addEventListener('pointerenter', function (e) {
      if (e.pointerType !== 'mouse') { return; }
      fill(); placeTip(e.clientX, e.clientY);
    });
    node.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { placeTip(e.clientX, e.clientY); } });
    node.addEventListener('pointerleave', hideTip);
    node.addEventListener('focus', function () {
      if (lastPointer !== 'mouse' && lastPointer !== 'keyboard') { return; }
      fill();
      var r = node.getBoundingClientRect();
      placeTip(r.left + r.width / 2, r.bottom);
    });
    node.addEventListener('blur', hideTip);
  }
  document.addEventListener('keydown', function () { lastPointer = 'keyboard'; }, true);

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
      var bid = g.getAttribute('data-id');
      var b = blockById(bid);
      var lensOff = !set && !!lensFocus && b.lens !== lensFocus && b.lens2 !== lensFocus;
      var lensSecond = !set && !!lensFocus && b.lens !== lensFocus && b.lens2 === lensFocus;
      g.classList.toggle('dim', (!!set && !set[bid]) || lensOff);
      g.classList.toggle('second', lensSecond);
    });
    document.querySelectorAll('#ribbon .dep').forEach(function (p) {
      var on = !!id && (p.getAttribute('data-from') === id || p.getAttribute('data-to') === id);
      p.classList.toggle('on', on);
    });
  }

  // ---------- Ribbon chart ----------
  var measureCtx = document.createElement('canvas').getContext('2d');
  function wrapLane(text, maxW) {
    measureCtx.font = '600 14px ' + getComputedStyle(document.body).fontFamily;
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
    var H = HEAD_H + L.length * LANE_H + 32;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.classList.toggle('nodeps', !$('#show-deps').checked);

    // An aria-label, not an SVG title, so the browser shows no tooltip over the chart.
    svg.setAttribute('aria-label', 'Ribbon roadmap with ' + L.length + ' streams over ' + axis + ' months');

    var defs = el('defs', null, svg);
    var mk = el('marker', { id: 'arrow', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L8,4 L0,8 z', 'class': 'dep-arrow' }, mk);

    el('rect', { 'class': 'plot', x: X(0), y: HEAD_H, width: axis * MW, height: L.length * LANE_H }, svg);

    // Time axis: years, then ticks every 6 months (every 12 on a long timeline)
    var step = axis > 48 ? 12 : 6;
    var m, y;
    for (y = 0; y * 12 < axis; y++) {
      var span = Math.min(12, axis - y * 12);
      el('text', { 'class': 't2', x: X(12 * y + span / 2), y: HEAD_H + L.length * LANE_H + 22, 'text-anchor': 'middle' }, svg, 'Year ' + (y + 1));
    }
    for (m = 0; m <= axis; m += step) {
      el('line', { 'class': 'grid-line', x1: X(m), x2: X(m), y1: HEAD_H - 6, y2: HEAD_H + L.length * LANE_H }, svg);
      el('text', { 'class': 't2 knock', x: X(m), y: 96, 'text-anchor': 'middle' }, svg, String(m));
    }
    el('line', { 'class': 'axis-line', x1: X(0), x2: X(axis), y1: HEAD_H, y2: HEAD_H }, svg);
    el('text', { 'class': 't2', x: X(axis / 2), y: 48, 'text-anchor': 'middle' }, svg, 'Month');
    drawMaturity(svg);
    el('text', { 'class': 't-head', x: 8, y: 96 }, svg, 'Capabilities');

    // Lanes: separator and a selectable stream name
    L.forEach(function (l, k) {
      var s = l.s;
      var y0 = HEAD_H + k * LANE_H;
      if (k > 0) { el('line', { 'class': 'grid-line', x1: 0, x2: X(axis), y1: y0, y2: y0 }, svg); }
      var cy = y0 + CENTRE;
      var g = el('g', { 'class': 'lane', tabindex: 0, role: 'button', 'aria-label': s.name + ', open stream details' }, svg);
      el('rect', { 'class': 'hit', x: 0, y: y0 + 2, width: LEFT - 8, height: LANE_H - 4 }, g);
      var lines = wrapLane(s.name, LEFT - 24);
      var tx = el('text', { 'class': 't-lane', x: 8, y: lines.length === 1 ? cy + 5 : cy - 3 }, g);
      lines.forEach(function (ln, j) { el('tspan', { x: 8, dy: j === 0 ? 0 : 17 }, tx, ln); });
      onActivate(g, function () { openStream(s.id); });
    });

    // Milestones: a line and a short selectable flag (a milestone with no visible blocks is left out)
    state.milestones.forEach(function (ms, i) {
      if (!milestoneShown(ms)) { return; }
      var x = X(ms.vm);
      el('line', { 'class': 'ms-line', x1: x, x2: x, y1: 68, y2: H - 8 }, svg);
      var g = el('g', { 'class': 'ms', tabindex: 0, role: 'button', 'aria-label': 'Milestone ' + (i + 1) + ', month ' + ms.vm + ', open details' }, svg);
      el('rect', { 'class': 'hit', x: x - 8, y: 58, width: 104, height: 22 }, g);
      el('rect', { 'class': 'ms-diamond', x: x - 4, y: 64, width: 8, height: 8, transform: 'rotate(45 ' + x + ' 68)' }, g);
      el('text', { 'class': 't-ms', x: x + 10, y: 72 }, g, 'Milestone ' + (i + 1));
      onActivate(g, function () { openMilestone(i); });
      wireTip(g, function () { tipLines('Milestone ' + (i + 1) + ': ' + ms.name, 'Month ' + ms.vm, 'Select for details'); });
    });

    // At a smaller scale: shade the months after the plan ends.
    if (pace() < 1) {
      var yTop = HEAD_H, yBot = HEAD_H + L.length * LANE_H;
      if (planEnd < axis) {
        el('rect', { 'class': 'beyond', x: X(planEnd), y: yTop, width: (axis - planEnd) * MW, height: yBot - yTop }, svg);
        el('line', { 'class': 'plan-end', x1: X(planEnd), x2: X(planEnd), y1: 6, y2: yBot }, svg);
        el('text', { 'class': 't-end', x: X(planEnd) - 6, y: 48, 'text-anchor': 'end' }, svg, 'Plan ends at month ' + planEnd + (planEnd > fullEnd() ? ', after month ' + fullEnd() + ' in the full plan' : ' of ' + fullEnd()));
      }
    }

    // Blocks (no text on the chart)
    var pos = {};
    var hasTrack = {};
    shownBlocks().forEach(function (b) { if (b.untilEnd) { hasTrack[b.stream] = true; } });
    var blocksLayer = el('g', null, svg);
    shownBlocks().forEach(function (b) {
      var si = streamIndex(b.stream);
      var y0 = HEAD_H + laneOf[b.stream] * LANE_H;
      var cy = b.untilEnd ? y0 + LANE_H - 9 : y0 + CENTRE;
      var x = X(b.vs) + 1;
      var w = Math.max(2, (b.ve - b.vs) * MW - 2);
      var th = b.effort * UNIT;
      pos[b.id] = { x0: X(b.vs), x1: X(b.ve), cy: cy };

      var g = el('g', { 'class': 'block', 'data-id': b.id, tabindex: 0, role: 'button',
        'aria-label': b.name + '. ' + streamName(b.stream) + '. Lens: ' + lensText(b) + '. Months ' + b.vs + ' to ' + b.ve + '. Effort ' + b.effort + ' of 5. Open details.' }, blocksLayer);
      el('rect', { 'class': 'vis lens-' + b.lens, x: x, y: cy - th / 2, width: w, height: th, rx: 2 }, g);
      var track = hasTrack[b.stream];
      el('rect', { 'class': 'hit', x: x, y: b.untilEnd ? y0 + LANE_H - 17 : y0 + 4, width: w, height: b.untilEnd ? 15 : (track ? LANE_H - 22 : LANE_H - 8) }, g);

      onActivate(g, function () { hideTip(); openBlock(b.id); });
      g.addEventListener('pointerenter', function () { highlight(b.id); });
      g.addEventListener('pointerleave', function () { highlight(null); });
      g.addEventListener('focus', function () { highlight(b.id); });
      g.addEventListener('blur', function () { highlight(null); });
      wireTip(g, function () { tipLines(b.name, lensText(b), 'Months ' + b.vs + ' to ' + b.ve + ', effort ' + b.effort + ' of 5', 'Select for details'); });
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
        shownIn(s.id).forEach(function (b) { if (b.vs <= m && m < b.ve) { sum += b.effort; } });
        return sum;
      });
      var perLens = {};
      LENSES.forEach(function (l) { perLens[l.id] = 0; });
      shownBlocks().forEach(function (b) { if (b.vs <= m && m < b.ve) { perLens[b.lens] = (perLens[b.lens] || 0) + b.effort; } });
      rows.push({ m: m, per: perStream, lens: perLens, total: perStream.reduce(function (a, c) { return a + c; }, 0) });
    }
    return rows;
  }

  function lensSummary(r) {
    return LENSES.filter(function (l) { return r.lens[l.id] > 0; })
      .map(function (l) { return l.name + ' ' + r.lens[l.id]; }).join(', ');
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
    svg.setAttribute('aria-label', 'Effort per month, stacked by lens');

    var v, m;
    el('rect', { 'class': 'plot', x: X(0), y: PLOT_TOP, width: axis * MW, height: PLOT_H }, svg);
    if (planEnd < axis) { el('rect', { 'class': 'beyond', x: X(planEnd), y: PLOT_TOP, width: (axis - planEnd) * MW, height: PLOT_H }, svg); }
    for (v = 0; v <= yMax; v += gridStep) {
      var gy = bottom - v * unit;
      el('line', { 'class': v === 0 ? 'axis-line' : 'grid-line', x1: X(0), x2: X(axis), y1: gy, y2: gy }, svg);
      el('text', { 'class': 't2', x: LEFT - 8, y: gy + 4, 'text-anchor': 'end' }, svg, String(v));
    }
    var step = axis > 48 ? 12 : 6;
    for (m = 0; m <= axis; m += step) {
      el('text', { 'class': 't2', x: X(m), y: bottom + 18, 'text-anchor': 'middle' }, svg, String(m));
    }
    el('text', { 'class': 't2', x: 8, y: bottom + 18 }, svg, 'Month');
    state.milestones.forEach(function (ms) {
      if (!milestoneShown(ms)) { return; }
      el('line', { 'class': 'ms-line', x1: X(ms.vm), x2: X(ms.vm), y1: PLOT_TOP, y2: bottom }, svg);
    });

    rows.forEach(function (r) {
      var g = el('g', { 'class': 'col', tabindex: 0, role: 'button',
        'aria-label': 'Months ' + r.m + ' to ' + (r.m + 1) + ': total effort ' + r.total + '. ' + lensSummary(r) + '. Open breakdown.' }, svg);
      if (r.total > 0) {
        var x = X(r.m) + (MW - cw) / 2;
        var yBase = bottom;
        LENSES.forEach(function (l) {
          var v = r.lens[l.id];
          if (!v) { return; }
          var hh = v * unit;
          el('rect', { 'class': 'vis lens-' + l.id + ' col-seg', x: x, y: yBase - hh + 1, width: cw, height: Math.max(1, hh - 2), rx: 2 }, g);
          yBase -= hh;
        });
      }
      el('rect', { 'class': 'hit', x: X(r.m), y: PLOT_TOP, width: MW, height: PLOT_H }, g);
      onActivate(g, function () { hideTip(); openMonth(r.m); });
      wireTip(g, function () { tipLines('Months ' + r.m + ' to ' + (r.m + 1), 'Total effort ' + r.total, lensSummary(r), 'Select for the breakdown'); });
    });
  }

  // ---------- Modal layers ----------
  var stack = [];
  var modalSeq = 0;

  function closeAll() { stack.slice().reverse().forEach(function (d) { d.close(); }); }

  function openModal(opts) {
    hideTip();
    var id = 'modal-title-' + (++modalSeq);
    var dlg = h('dialog', { 'class': 'pd-dialog', 'aria-labelledby': id }, document.body);
    var head = h('div', { 'class': 'mhead' }, dlg);
    var tw = h('div', null, head);
    if (opts.kicker) { h('p', { 'class': 'pd-kicker kicker' }, tw, opts.kicker); }
    h('h2', { id: id }, tw, opts.title);
    var x = h('button', { type: 'button', 'class': 'pd-btn pd-btn--tertiary', 'aria-label': 'Close this layer' }, head);
    icon(x, 'x');
    var body = h('div', { 'class': 'mbody' }, dlg);
    opts.build(body);
    var foot = h('div', { 'class': 'pd-dialog-actions' }, dlg);
    var layered = stack.length > 0;
    if (layered) {
      var back = h('button', { type: 'button', 'class': 'pd-btn pd-btn--secondary' }, foot, 'Back');
      back.addEventListener('click', function () { dlg.close(); });
    }
    var done = h('button', { type: 'button', 'class': 'pd-btn pd-btn--primary' }, foot, layered ? 'Close all' : 'Close');
    done.addEventListener('click', closeAll);
    x.addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) { dlg.close(); } });
    dlg.addEventListener('close', function () {
      var i = stack.indexOf(dlg);
      if (i >= 0) { stack.splice(i, 1); }
      dlg.remove();
      if (!stack.length) { document.documentElement.classList.remove('modal-open'); }
    });
    stack.push(dlg);
    document.documentElement.classList.add('modal-open');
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
  function pips(parent, n) {
    var w = h('span', { 'class': 'pips', role: 'img', 'aria-label': 'Effort ' + n + ' of 5' }, parent);
    for (var i = 1; i <= 5; i++) { h('span', { 'class': 'pip' + (i <= n ? ' on' : '') }, w); }
    return w;
  }
  function blockRow(parent, b) {
    var btn = h('button', { type: 'button', 'class': 'row' }, parent);
    var txt = h('span', { 'class': 'rt' }, btn);
    h('span', { 'class': 'rn' }, txt, b.name);
    h('span', { 'class': 'rm' }, txt, 'Months ' + b.vs + ' to ' + b.ve);
    pips(btn, b.effort);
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
    openModal({
      kicker: streamName(b.stream), title: b.name,
      build: function (body) {
        var facts = h('div', { 'class': 'facts' }, body);
        h('span', { 'class': 'tv' }, facts, 'Months ' + b.vs + ' to ' + b.ve);
        h('span', { 'class': 'muted' }, facts, '(' + (b.ve - b.vs) + ' months' + (b.vs !== b.start || b.ve !== b.end ? '; months ' + b.start + ' to ' + b.end + ' in the full plan' : '') + ')');
        pips(facts, b.effort);
        h('span', { 'class': 'muted' }, facts, 'Effort ' + b.effort + ' of 5');
        var lf = h('div', { 'class': 'facts' }, body);
        var sw = h('span', { 'class': 'sw lens-' + b.lens, 'aria-hidden': 'true' }, lf);
        h('span', null, lf, 'Lens: ' + lensText(b));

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
          if (m.needs.indexOf(id) >= 0) { ms.push({ i: i, text: 'Finished by milestone ' + (i + 1) + ' (month ' + m.vm + ')' }); }
          if (m.releases.indexOf(id) >= 0) { ms.push({ i: i, text: 'Starts at or after milestone ' + (i + 1) + ' (month ' + m.vm + ')' }); }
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

  function openMaturity(i) {
    var lv = MATURITY[i];
    openModal({
      kicker: 'Maturity level ' + (i + 1) + ' of ' + MATURITY.length, title: lv.name,
      build: function (body) {
        var facts = h('div', { 'class': 'facts' }, body);
        h('span', { 'class': 'tv' }, facts, 'Reached by ' + maturityWhen(lv));
        h('p', { 'class': 'lead' }, section(body, 'What it means'), lv.def);
        var ms = state.milestones.filter(function (m) { return m.id === lv.by; })[0];
        if (ms) {
          var s = section(body, 'Finished by then');
          shownList(ms.needs).forEach(function (b) { blockRow(s, b); });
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
        h('span', { 'class': 'tv' }, facts, 'Month ' + m.vm + (m.vm !== m.month ? ' (month ' + m.month + ' in the full plan)' : ''));
        var lv = maturityFor(m.id);
        if (lv) { h('span', { 'class': 'muted' }, facts, 'Product reaches ' + lv.name.toLowerCase()); }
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
    var list = shownIn(id).sort(function (a, c) { return a.vs - c.vs; });
    var start = Math.min.apply(null, list.map(function (b) { return b.vs; }));
    var end = Math.max.apply(null, list.map(function (b) { return b.ve; }));
    var total = state.blocks.filter(function (b) { return b.stream === id; }).length;
    openModal({
      kicker: 'Stream', title: state.streams[si].name,
      build: function (body) {
        if (state.streams[si].intro) { h('p', null, body, state.streams[si].intro); }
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
        if (row.total) { h('span', { 'class': 'muted' }, facts, lensSummary(row)); }
        state.streams.forEach(function (s, i) {
          if (row.per[i] <= 0) { return; }
          var sec = section(body, s.name + ': ' + row.per[i]);
          shownIn(s.id).filter(function (b) { return b.vs <= m && m < b.ve; })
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
          'The work needed to take a tool used inside one organisation and offer it as SaaS to other organisations, which can brand it as their own for their staff and their customers, laid out on a monthly timeline in streams. Each stream is split into blocks of work, and each block is one capability.');
        bullets(section(body, 'Reading the chart'), [
          'Each row is a stream. A stream starts when its first block starts.',
          'Thickness is relative effort, from 1 (thin) to 5 (thick).',
          'Diamonds are milestones. Milestones 1 and 2 are conditions on progress. Milestone 3 is a trigger set by committed demand, so its month moves with the market.',
          'Colour shows each block’s main lens, the kind of risk it reduces. Choose a lens above the chart to highlight its blocks; blocks where it is the second lens show lighter.',
          'The lower chart adds up the effort of every active block in each month, split by lens. Select a month to see the breakdown by stream.',
          'A dependency means a block cannot start until another has ended. Hover or focus a block to see its links, or switch all of them on.'
        ]);
        bullets(section(body, 'Client scale'), ['The scale control sets how many clients the organisation aims to serve. Capabilities that only matter at a larger scale are left out of the chart, the effort chart and the scheduling checks.'].concat(SCALES.map(function (sc) { return sc.name + ': ' + sc.def; })));
        bullets(section(body, 'Maturity'), ['The band above the chart shows the overall maturity of the product, and by when it reaches each level. Levels are tied to milestones, so they move when a milestone moves.'].concat(MATURITY.map(function (lv) { return lv.name + ': ' + lv.def; })));
        bullets(section(body, 'Lenses'), LENSES.map(function (l) { return l.name + ': ' + l.def; }));
        bullets(section(body, 'Terms'), [
          'Provider: the organisation that owns the tool and sells it.',
          'Client organisation: an organisation that buys the product and uses it under its own brand.',
          'User: a person who uses the product in a client organisation. Users can be the client’s staff or, where the client offers the product to them, its own customers.',
          'White-label: the client’s brand replaces the provider’s in the parts of the product its users see.',
          'Implementation partner: a firm that sets up or extends the product for a client. It does not resell the product.',
          'Tenant: a separate space in the product for one client organisation, arranged in three levels from provider to user.'
        ]);
        bullets(section(body, 'What the numbers mean'), [
          'Months count from the decision to commercialise the tool (month 0).',
          'Effort is a relative scale from 1 to 5 with no unit. A higher number means more people and cost in that block.',
          'Both are planning assumptions, not measurements. Use Edit inputs to test other values.'
        ]);
        bullets(section(body, 'Changing the plan'), [
          'In Edit inputs, choose the client scale, change the months and effort of a block, or untick a block to take it off the chart if the team decides it is not needed.',
          'The timeline, lanes and effort chart adjust to what is shown. A stream with no blocks shown has no lane.',
          'Hidden blocks are left out when Edit inputs looks for scheduling conflicts. A block that needs a hidden block still starts on its own dates.'
        ]);
      }
    });
  }

  // ---------- Edit inputs ----------
  var collapsed = {};
  var rowRefs = {};       // block id -> { tr, box, hint }
  var headRefs = {};      // stream id -> { box, sum, btn }
  var msRefs = [];        // milestone rows

  function infoButton(parent, label, onOpen) {
    var btn = h('button', { type: 'button', 'class': 'pd-btn pd-btn--tertiary info-btn', 'aria-label': 'About ' + label }, parent);
    icon(btn, 'info', 'sm');
    btn.addEventListener('click', onOpen);
    return btn;
  }
  function chevron(parent) { icon(parent, 'chevron-down', 'sm'); }

  function numInput(value, min, max, label, onChange) {
    var inp = h('input', { 'class': 'pd-input', type: 'number', min: min, max: max, step: 1, value: value, 'aria-label': label });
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
    state.streams.forEach(function (s) {
      var hr = h('tr', { 'class': 'stream-row' }, tb);
      var th = h('th', { colspan: 6, scope: 'colgroup' }, hr);
      var wrap = h('div', { 'class': 'sr-row' }, th);
      var btn = h('button', { type: 'button', 'class': 'sr-toggle', 'aria-expanded': 'true' }, wrap);
      chevron(btn);
      h('span', { 'class': 'sr-name' }, btn, s.name);
      var sum = h('span', { 'class': 'sr-summary' }, wrap);
      var lab = h('label', { 'class': 'pd-choice sr-show' }, wrap);
      var box = h('input', { type: 'checkbox', 'aria-label': 'Show every block in ' + s.name + ' on the chart' }, lab);
      h('span', null, lab, 'Show stream');
      headRefs[s.id] = { btn: btn, sum: sum, box: box };
      btn.addEventListener('click', function () { setCollapsed(s.id, btn.getAttribute('aria-expanded') === 'true'); });
      box.addEventListener('change', function () {
        var on = box.checked;
        state.blocks.forEach(function (b) { if (b.stream === s.id && inScale(b)) { b.hidden = !on; } });
        refresh();
      });

      state.blocks.filter(function (b) { return b.stream === s.id; }).forEach(function (b) {
        var tr = h('tr', { 'data-id': b.id, 'data-stream': s.id }, tb);
        var nameCell = h('th', { scope: 'row', 'class': 'blk' }, tr);
        var nameRow = h('div', { 'class': 'name-row' }, nameCell);
        var inc = h('label', { 'class': 'pd-choice' }, nameRow);
        var cb = h('input', { type: 'checkbox', 'aria-label': 'Show “' + b.name + '” on the chart' }, inc);
        var nm = h('span', null, inc);
        h('span', null, nm, b.name);
        infoButton(nameRow, b.name, function () { openBlock(b.id); });
        var hint = h('div', { 'class': 'hint' }, nameCell);
        cb.addEventListener('change', function () { b.hidden = !cb.checked; refresh(); });
        var reset = h('button', { type: 'button', 'class': 'pd-btn pd-btn--tertiary reset-at', hidden: '' }, nameCell, 'Use the shortened full plan');
        reset.addEventListener('click', function () { if (b.at) { delete b.at[state.scale]; } refresh(); });
        var sIn = numInput(b.start, 0, CAP - 1, b.name + ' start month', function (v) {
          if (pace() < 1) { putAt(b, v, Math.max(v + 1, viewEnd(b))); } else { b.start = v; }
          refresh();
        });
        var eIn = numInput(b.end, 1, CAP, b.name + ' end month', function (v) {
          if (pace() < 1) { var s0 = viewStart(b); putAt(b, Math.min(s0, v - 1), v); } else { b.end = v; }
          refresh();
        });
        h('td', null, tr).appendChild(sIn);
        h('td', null, tr).appendChild(eIn);
        h('td', null, tr).appendChild(numInput(b.effort, 1, 5, b.name + ' effort', function (v) { b.effort = Math.max(1, Math.min(5, v)); refresh(); }));
        var sel = h('select', { 'class': 'pd-input lens-select', 'aria-label': b.name + ' main lens' }, h('td', null, tr));
        LENSES.forEach(function (l) {
          var o = h('option', { value: l.id }, sel, l.name);
          if (l.id === b.lens) { o.selected = true; }
        });
        sel.addEventListener('change', function () { b.lens = sel.value; if (b.lens2 === b.lens) { b.lens2 = null; } refresh(); });
        h('td', null, tr, (b.after && b.after.length) ? names(b.after).join('; ') : 'None');
        rowRefs[b.id] = { tr: tr, box: cb, hint: hint, s: sIn, e: eIn, reset: reset };
      });
    });

    var mb = $('#milestones-body');
    mb.replaceChildren();
    state.milestones.forEach(function (m, i) {
      var tr = h('tr', null, mb);
      var th = h('th', { scope: 'row', 'class': 'blk' }, tr);
      var msRow = h('div', { 'class': 'name-row' }, th);
      h('span', null, msRow, 'Milestone ' + (i + 1) + ': ' + m.name);
      infoButton(msRow, 'Milestone ' + (i + 1), function () { openMilestone(i); });
      var hint = h('div', { 'class': 'hint' }, th);
      var mReset = h('button', { type: 'button', 'class': 'pd-btn pd-btn--tertiary reset-at', hidden: '' }, th, 'Use the shortened full plan');
      mReset.addEventListener('click', function () { if (m.at) { delete m.at[state.scale]; } refresh(); });
      var mIn = numInput(m.month, 0, CAP, 'Milestone ' + (i + 1) + ' month', function (v) {
        if (pace() < 1) { m.at = m.at || {}; m.at[state.scale] = v; } else { m.month = v; }
        refresh();
      });
      h('td', null, tr).appendChild(mIn);
      h('td', null, tr, names(m.needs).join('; '));
      h('td', null, tr, names(m.releases).join('; '));
      msRefs.push({ tr: tr, hint: hint, m: m, inp: mIn, reset: mReset });
    });
    collapsed = {};
  }

  function putAt(b, s, e) { b.at = b.at || {}; b.at[state.scale] = { start: Math.max(0, s), end: Math.max(s + 1, e) }; }
  function viewStart(b) { return pace() >= 1 ? b.start : shown(b) && b.vs != null ? b.vs : baseStart(b); }
  function viewEnd(b) {
    if (pace() >= 1) { return b.end; }
    if (shown(b) && b.ve != null) { return b.ve; }
    var o = setAt(b); return o ? o.end : baseStart(b) + (b.fixed ? b.end - b.start : Math.max(1, Math.round((b.end - b.start) * pace())));
  }
  function setVal(inp, v) { if (document.activeElement !== inp && String(inp.value) !== String(v)) { inp.value = v; } }
  function updateTables() {
    var small = pace() < 1;
    $('#th-start').textContent = small ? 'Start, ' + scaleName(state.scale).toLowerCase() : 'Start';
    $('#th-end').textContent = small ? 'End, ' + scaleName(state.scale).toLowerCase() : 'End';
    $('#th-month').textContent = small ? 'Month, ' + scaleName(state.scale).toLowerCase() : 'Month';
    state.blocks.forEach(function (b) {
      var r = rowRefs[b.id];
      if (!r) { return; }
      var inS = inScale(b);
      r.box.checked = shown(b);
      r.box.disabled = !inS;
      r.tr.classList.toggle('off', !shown(b));
      setVal(r.s, viewStart(b)); setVal(r.e, viewEnd(b));
      r.reset.hidden = !setAt(b);
      var dependants = shownBlocks().filter(function (o) { return (o.after || []).indexOf(b.id) >= 0; });
      r.hint.textContent = !inS
        ? 'Not needed at ' + scaleName(state.scale) + '. Needed from ' + scaleName(b.scale) + '.'
        : (!shown(b) && dependants.length)
          ? 'Hidden from the chart. These capabilities need it first, and their dates have not changed: ' + dependants.map(function (d) { return d.name; }).join('; ') + '.'
          : (!shown(b) ? 'Hidden from the chart.' : setAt(b) ? 'Months set by hand for ' + scaleName(state.scale).toLowerCase() + '.' : '');
    });
    state.streams.forEach(function (s) {
      var all = state.blocks.filter(function (b) { return b.stream === s.id && inScale(b); });
      var out = state.blocks.filter(function (b) { return b.stream === s.id && !inScale(b); }).length;
      var on = shownIn(s.id);
      var ref = headRefs[s.id];
      ref.box.checked = on.length === all.length;
      ref.box.indeterminate = on.length > 0 && on.length < all.length;
      var range = on.length
        ? ', months ' + Math.min.apply(null, on.map(viewStart)) + ' to ' + Math.max.apply(null, on.map(viewEnd))
        : '';
      ref.box.disabled = !all.length;
      ref.sum.textContent = on.length + ' of ' + all.length + ' shown' + range + (out ? '; ' + out + ' not needed at this scale' : '');
    });
    msRefs.forEach(function (r) {
      var on = milestoneShown(r.m);
      r.tr.classList.toggle('off', !on);
      setVal(r.inp, small && r.m.vm != null ? r.m.vm : small ? baseMonth(r.m) : r.m.month);
      r.reset.hidden = msAt(r.m) == null;
      r.hint.textContent = !on ? 'Not shown: every block it refers to is hidden.' : msAt(r.m) != null ? 'Month set by hand for ' + scaleName(state.scale).toLowerCase() + '.' : '';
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
    // Conflicts show only when an edit creates one: a summary at the top and the reason on each row.
    var box = $('#conflicts');
    var list = $('#conflicts-list');
    list.replaceChildren();
    res.problems.forEach(function (p) { h('li', null, list, p.text); });
    $('#conflicts-title').textContent = res.problems.length === 1 ? '1 scheduling conflict' : res.problems.length + ' scheduling conflicts';
    box.hidden = !res.problems.length;
    document.querySelectorAll('#blocks-body tr[data-id]').forEach(function (tr) {
      var id = tr.getAttribute('data-id');
      var cell = tr.querySelector('th.blk');
      var note = cell.querySelector('.row-conflict');
      var mine = res.problems.filter(function (p) { return p.ids.indexOf(id) >= 0; });
      if (!mine.length) { if (note) { note.remove(); } return; }
      if (!note) { note = h('p', { 'class': 'row-conflict' }, cell); }
      note.textContent = mine.map(function (p) { return p.text; }).join(' ');
    });
    var out = {
      blocks: state.blocks.map(function (b) { var o = { id: b.id, start: b.start, end: b.end, effort: b.effort, lens: b.lens, hidden: !!b.hidden }; if (b.at && Object.keys(b.at).length) { o.at = b.at; } return o; }),
      scale: state.scale,
      milestones: state.milestones.map(function (m) { var o = { id: m.id, month: m.month }; if (m.at && Object.keys(m.at).length) { o.at = m.at; } return o; })
    };
    $('#json').value = JSON.stringify(out, null, 2);
  }

  function refresh() {
    schedule();
    axis = axisMonths();
    fitScale();
    var any = shownBlocks().length > 0;
    $('#empty').hidden = any;
    $('#ribbon-card').hidden = !any;
    $('#columns-card').hidden = !any;
    if (any) {
      drawRibbon();
      highlight(null);
      drawColumns();
    }
    renderChecks();
    updateTables();
    scaleNote();
  }

  // ---------- Controls ----------
  var VIEWS = ['chart', 'table', 'report'];
  var tabButtons = [$('#view-chart'), $('#view-table'), $('#view-report')];
  var panels = [$('#chart-view'), $('#table-view'), $('#report-view')];
  function setView(view, focus) {
    var k = Math.max(0, VIEWS.indexOf(view));
    closeAll();
    panels.forEach(function (p, i) { p.hidden = i !== k; });
    tabButtons.forEach(function (b, i) {
      var on = i === k;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      if (on && focus) { b.focus(); }
    });
    hideTip();
    if (VIEWS[k] === 'chart') { refresh(); }
  }
  tabButtons.forEach(function (b, i) {
    b.addEventListener('click', function () { setView(VIEWS[i]); });
    b.addEventListener('keydown', function (e) {
      var n = tabButtons.length, next = -1;
      if (e.key === 'ArrowRight') { next = (i + 1) % n; }
      else if (e.key === 'ArrowLeft') { next = (i + n - 1) % n; }
      else if (e.key === 'Home') { next = 0; }
      else if (e.key === 'End') { next = n - 1; }
      if (next >= 0) { e.preventDefault(); setView(VIEWS[next], true); }
    });
  });
  function buildScaleBar() {
    var seg = $('#scale-seg');
    seg.replaceChildren();
    SCALES.forEach(function (sc) {
      var btn = h('button', { type: 'button', 'aria-pressed': String(sc.id === state.scale) }, seg);
      h('span', null, btn, sc.name);
      btn.addEventListener('click', function () { state.scale = sc.id; buildScaleBar(); refresh(); });
    });
  }
  function scaleNote() {
    var cur = SCALES[scaleIdx(state.scale)];
    var outN = state.blocks.filter(function (b) { return !inScale(b); }).length;
    var lenTxt = planEnd !== fullEnd() ? ' The plan takes ' + planEnd + ' months, against ' + fullEnd() + ' for the full plan.' : '';
    $('#scale-note-text').textContent = 'Showing the plan for ' + cur.name.charAt(0).toLowerCase() + cur.name.slice(1) + '.' + lenTxt + (outN ? ' ' + outN + (outN === 1 ? ' capability is' : ' capabilities are') + ' not needed at this scale and are left out.' : ' Every capability is included.');
    $('#scale-def').textContent = cur.def + (outN ? ' ' + outN + (outN === 1 ? ' capability is' : ' capabilities are') + ' left out at this scale.' : ' Every capability is included.');
  }
  buildScaleBar();
  (function buildLensBar() {
    var seg = $('#lens-seg');
    var opts = [{ id: null, name: 'All' }].concat(LENSES);
    opts.forEach(function (l) {
      var btn = h('button', { type: 'button', 'aria-pressed': String(l.id === lensFocus) }, seg);
      if (l.id) { h('span', { 'class': 'sw lens-' + l.id, 'aria-hidden': 'true' }, btn); }
      h('span', null, btn, l.name);
      btn.addEventListener('click', function () {
        lensFocus = l.id;
        seg.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === btn)); });
        highlight(null);
      });
    });
  })();
  $('#open-inputs-help').addEventListener('click', function () {
    openModal({
      kicker: 'Edit inputs', title: 'How this works',
      build: function (body) {
        bullets(section(body, 'Inputs'), [
          'Client scale: how many clients the organisation aims to serve. Capabilities not needed at that scale are left out of the roadmap.',
          'Capabilities: change the start, end, effort and main lens, or untick one to take it off the roadmap. The info icon opens its description.',
          'Months are for the selected scale. At 100 or more clients they are the full plan. At a smaller scale the roadmap starts from a shortened copy of the full plan: work that depends on the number of clients takes less time and starts sooner, while fixed-length work such as audits, certifications, the core platform and the pilot keeps its length. Work in each stream follows straight on from the work before it, so no stream is left without work while it waits for a milestone.',
          'At a smaller scale you can change any month, including into the months after the shortened plan ends. Your change applies only to that scale and does not change the full plan. Use the shortened full plan removes it.',
          'Milestones: change the month of each milestone.'
        ]);
        bullets(section(body, 'Conflicts'), ['If a change makes work start before the work it needs has finished, or breaks a milestone, the conflict is listed above the table and on the rows involved.']);
        bullets(section(body, 'Keeping changes'), ['Changes last until you reload the page. To keep them, copy the JSON at the end of this page into data.js. Reset to original values undoes every change.']);
      }
    });
  });
  $('#show-deps').addEventListener('change', function () { $('#ribbon').classList.toggle('nodeps', !this.checked); });
  $('#reset').addEventListener('click', function () {
    closeAll();
    state = JSON.parse(JSON.stringify(ORIGINAL));
    buildScaleBar();
    buildTables();
    refresh();
  });
  $('#open-about').addEventListener('click', openAbout);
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
    icon(btn, t === 'light' ? 'sun' : (t === 'dark' ? 'moon' : 'contrast'));
  }
  $('#theme').addEventListener('click', function () {
    themeIdx = (themeIdx + 1) % themes.length;
    var t = themes[themeIdx];
    if (t === 'auto') { document.documentElement.removeAttribute('data-theme'); }
    else { document.documentElement.setAttribute('data-theme', t); }
    drawThemeIcon();
  });
  drawThemeIcon();

  // ---------- Report contents: mark the section being read ----------
  (function () {
    var links = Array.prototype.slice.call(document.querySelectorAll('.report-toc a'));
    if (!links.length) { return; }
    var heads = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
    var current = null;
    function update() {
      var body = document.querySelector('.report-body');
      if (!body || !body.offsetParent) { return; }   // the Report tab is not showing
      var idx = 0;
      for (var i = 0; i < heads.length; i++) {
        if (heads[i] && heads[i].getBoundingClientRect().top <= 120) { idx = i; }
      }
      // At the very end of the page, the last section is the one being read.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) { idx = heads.length - 1; }
      if (links[idx] === current) { return; }
      if (current) { current.removeAttribute('aria-current'); }
      current = links[idx];
      current.setAttribute('aria-current', 'location');
      var nav = document.querySelector('.report-toc');
      if (nav && nav.scrollHeight > nav.clientHeight) {
        var r = current.getBoundingClientRect(), n = nav.getBoundingClientRect();
        if (r.top < n.top + 40 || r.bottom > n.bottom - 40) { nav.scrollTop += r.top - n.top - nav.clientHeight / 2; }
      }
    }
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    document.addEventListener('click', function () { setTimeout(update, 50); });
    update();
  })();

  buildTables();
  refresh();
})();
