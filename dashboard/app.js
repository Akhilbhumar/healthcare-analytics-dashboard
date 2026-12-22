/* ============================================================================
 * Healthcare Data Analytics & Patient Insights Dashboard (Zero-Dependency)
 * Reads window.HEALTHCARE_DATA from dashboard/data.js (works offline & GitHub Pages)
 * ============================================================================ */
(function () {
  'use strict';

  const RAW = window.HEALTHCARE_DATA;
  const { departments, lookups } = RAW;
  const DEPTS_BY_IDX = departments;

  // Decode tuple indices:
  // [0:id, 1:patId, 2:age, 3:genderIdx, 4:chronic, 5:deptIdx, 6:docName,
  //  7:admitDate, 8:dischargeDate, 9:typeIdx, 10:sevIdx, 11:diagIdx, 12:trtIdx,
  //  13:waitMin, 14:losDays, 15:costUsd, 16:insIdx, 17:outIdx, 18:sat, 19:readmit30d]
  const MS_DAY = 86400000;
  const RECORDS = RAW.records.map((r) => ({
    id: r[0],
    patId: r[1],
    age: r[2],
    genderIdx: r[3],
    gender: lookups.genders[r[3]],
    chronic: r[4],
    deptIdx: r[5],
    dept: DEPTS_BY_IDX[r[5]].name,
    sla: DEPTS_BY_IDX[r[5]].slaWait,
    doc: r[6],
    admit: r[7],
    admitYear: r[7].slice(0, 4),
    admitMonth: r[7].slice(0, 7),
    admitMs: Date.parse(r[7] + 'T00:00:00Z'),
    discharge: r[8],
    dischargeMonth: r[8].slice(0, 7),
    dischargeMs: Date.parse(r[8] + 'T00:00:00Z'),
    typeIdx: r[9],
    type: lookups.admissionTypes[r[9]],
    sevIdx: r[10],
    sev: lookups.severities[r[10]],
    diagIdx: r[11],
    diag: lookups.diagnoses[r[11]],
    trt: lookups.treatments[r[12]],
    wait: r[13],
    los: r[14],
    cost: r[15],
    insIdx: r[16],
    ins: lookups.insurances[r[16]],
    outIdx: r[17],
    out: lookups.outcomes[r[17]],
    sat: r[18],
    readmit: r[19],
  }));

  const AGE_GROUPS = [
    { label: '0–17', test: (a) => a <= 17 },
    { label: '18–39', test: (a) => a >= 18 && a <= 39 },
    { label: '40–59', test: (a) => a >= 40 && a <= 59 },
    { label: '60–74', test: (a) => a >= 60 && a <= 74 },
    { label: '75+', test: (a) => a >= 75 },
  ];

  const PALETTE = ['#0f3d5e', '#0e9aa7', '#e59a24', '#d9534f', '#64748b', '#1f9d7a'];

  const state = {
    year: 'all',
    dept: 'all',
    type: 'all',
    ins: 'all',
    gender: 'all',
    chronic: 'all',
    search: '',
    sortKey: 'admit',
    sortDir: 'desc',
    page: 1,
    pageSize: 25,
    filtered: RECORDS,
  };

  // ---------- Utilities ----------
  const fmtNum = (n) => Math.round(n).toLocaleString('en-US');
  const fmtUsd = (n) =>
    n >= 1e6
      ? `$${(n / 1e6).toFixed(2)}M`
      : n >= 1e3
        ? `$${Math.round(n).toLocaleString('en-US')}`
        : `$${Math.round(n)}`;
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function getPeriodBounds() {
    if (state.year === '2024') {
      return { start: Date.parse('2024-01-01T00:00:00Z'), end: Date.parse('2025-01-01T00:00:00Z'), days: 366 };
    }
    if (state.year === '2025') {
      return { start: Date.parse('2025-01-01T00:00:00Z'), end: Date.parse('2026-01-01T00:00:00Z'), days: 365 };
    }
    return { start: Date.parse('2024-01-01T00:00:00Z'), end: Date.parse('2026-01-01T00:00:00Z'), days: 731 };
  }

  function overlapDays(aStart, aEnd, bStart, bEnd) {
    const s = aStart > bStart ? aStart : bStart;
    const e = aEnd < bEnd ? aEnd : bEnd;
    return e > s ? Math.round((e - s) / MS_DAY) : 0;
  }

  // ---------- Tooltip ----------
  const tooltipEl = document.getElementById('tooltip');
  function showTip(evt, html) {
    tooltipEl.innerHTML = html;
    tooltipEl.hidden = false;
    const pad = 14;
    let x = evt.clientX + pad;
    let y = evt.clientY + pad;
    const rect = tooltipEl.getBoundingClientRect();
    if (x + rect.width > window.innerWidth - 10) x = evt.clientX - rect.width - pad;
    if (y + rect.height > window.innerHeight - 10) y = evt.clientY - rect.height - pad;
    tooltipEl.style.left = `${x}px`;
    tooltipEl.style.top = `${y}px`;
  }
  function hideTip() {
    tooltipEl.hidden = true;
  }

  function bindTips(container) {
    container.querySelectorAll('[data-tip]').forEach((el) => {
      el.addEventListener('mousemove', (e) => showTip(e, el.getAttribute('data-tip')));
      el.addEventListener('mouseleave', hideTip);
    });
  }

  // ---------- Populate Filters ----------
  function initFilters() {
    const deptSel = document.getElementById('filter-dept');
    DEPTS_BY_IDX.forEach((d, idx) => {
      deptSel.insertAdjacentHTML('beforeend', `<option value="${idx}">${esc(d.name)}</option>`);
    });
    const typeSel = document.getElementById('filter-type');
    lookups.admissionTypes.forEach((t, idx) => {
      typeSel.insertAdjacentHTML('beforeend', `<option value="${idx}">${esc(t)}</option>`);
    });
    const insSel = document.getElementById('filter-ins');
    lookups.insurances.forEach((t, idx) => {
      insSel.insertAdjacentHTML('beforeend', `<option value="${idx}">${esc(t)}</option>`);
    });
    const genSel = document.getElementById('filter-gender');
    lookups.genders.forEach((g, idx) => {
      genSel.insertAdjacentHTML('beforeend', `<option value="${idx}">${esc(g)}</option>`);
    });

    const map = [
      ['filter-year', 'year'],
      ['filter-dept', 'dept'],
      ['filter-type', 'type'],
      ['filter-ins', 'ins'],
      ['filter-gender', 'gender'],
      ['filter-chronic', 'chronic'],
    ];
    map.forEach(([id, key]) => {
      document.getElementById(id).addEventListener('change', (e) => {
        state[key] = e.target.value;
        state.page = 1;
        applyAndRender();
      });
    });

    document.getElementById('btn-reset').addEventListener('click', () => {
      state.year = 'all';
      state.dept = 'all';
      state.type = 'all';
      state.ins = 'all';
      state.gender = 'all';
      state.chronic = 'all';
      state.search = '';
      state.page = 1;
      map.forEach(([id]) => (document.getElementById(id).value = 'all'));
      document.getElementById('table-search').value = '';
      applyAndRender();
    });

    document.getElementById('btn-export').addEventListener('click', exportCsv);

    document.getElementById('btn-theme').addEventListener('click', () => {
      const html = document.documentElement;
      const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      html.setAttribute('data-theme', next);
      document.getElementById('theme-icon').innerHTML = next === 'dark' ? '&#9788;' : '&#9790;';
    });

    document.getElementById('table-search').addEventListener('input', (e) => {
      state.search = e.target.value.trim().toLowerCase();
      state.page = 1;
      renderEncountersTable();
    });

    document.querySelectorAll('.tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach((t) => {
          t.classList.remove('active');
          t.setAttribute('aria-selected', 'false');
        });
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        btn.setAttribute('aria-selected', 'true');
        document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
      });
    });

    document.querySelectorAll('#encounters-table th[data-sort]').forEach((th) => {
      th.addEventListener('click', () => {
        const key = th.dataset.sort;
        if (state.sortKey === key) state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
        else {
          state.sortKey = key;
          state.sortDir = key === 'cost' || key === 'wait' || key === 'los' || key === 'readmit' ? 'desc' : 'asc';
        }
        renderEncountersTable();
      });
    });
  }

  function applyAndRender() {
    state.filtered = RECORDS.filter((r) => {
      if (state.year !== 'all' && r.admitYear !== state.year) return false;
      if (state.dept !== 'all' && r.deptIdx !== Number(state.dept)) return false;
      if (state.type !== 'all' && r.typeIdx !== Number(state.type)) return false;
      if (state.ins !== 'all' && r.insIdx !== Number(state.ins)) return false;
      if (state.gender !== 'all' && r.genderIdx !== Number(state.gender)) return false;
      if (state.chronic !== 'all' && r.chronic !== Number(state.chronic)) return false;
      return true;
    });

    const pill = document.getElementById('active-records-pill');
    pill.textContent = `${fmtNum(state.filtered.length)} encounters`;
    document.getElementById('header-range').textContent =
      state.year === 'all' ? '2024 – 2025' : `Year ${state.year}`;

    const deptMetrics = computeDeptMetrics(state.filtered);
    renderKPIs(state.filtered, deptMetrics);
    renderInsights(state.filtered, deptMetrics);
    renderMonthlyFlow(state.filtered);
    renderAdmitTypeDonut(state.filtered);
    renderDeptOccupancyChart(deptMetrics);
    renderWaitSlaChart(deptMetrics);
    renderDeptScorecard(deptMetrics);
    renderDeptReadmitChart(deptMetrics);
    renderPayerMixChart(state.filtered);
    renderReadmitHeatmap(state.filtered);
    renderOutcomeChart(state.filtered);
    renderTopDiagnosesChart(state.filtered);
    renderEncountersTable();
  }

  // ---------- Aggregations ----------
  function computeDeptMetrics(rows) {
    const { start, end, days } = getPeriodBounds();
    const map = DEPTS_BY_IDX.map((d, idx) => ({
      idx,
      name: d.name,
      beds: d.beds,
      sla: d.slaWait,
      admissions: 0,
      discharges: 0,
      bedDays: 0,
      availBedDays: d.beds * days,
      waitSum: 0,
      slaMet: 0,
      losSum: 0,
      readmits: 0,
      satSum: 0,
      revenue: 0,
      readmitRev: 0,
    }));

    for (const r of rows) {
      const m = map[r.deptIdx];
      m.admissions++;
      if (r.dischargeMs < end) m.discharges++;
      m.bedDays += overlapDays(r.admitMs, r.dischargeMs, start, end);
      m.waitSum += r.wait;
      if (r.wait <= m.sla) m.slaMet++;
      m.losSum += r.los;
      m.readmits += r.readmit;
      m.satSum += r.sat;
      m.revenue += r.cost;
      if (r.readmit === 1) m.readmitRev += r.cost;
    }

    return map
      .filter((m) => state.dept === 'all' || m.idx === Number(state.dept))
      .map((m) => ({
        ...m,
        occPct: m.availBedDays > 0 ? (m.bedDays / m.availBedDays) * 100 : 0,
        avgWait: m.admissions ? m.waitSum / m.admissions : 0,
        slaPct: m.admissions ? (m.slaMet / m.admissions) * 100 : 0,
        avgLos: m.admissions ? m.losSum / m.admissions : 0,
        readmitPct: m.admissions ? (m.readmits / m.admissions) * 100 : 0,
        avgSat: m.admissions ? m.satSum / m.admissions : 0,
      }));
  }

  // ---------- Render KPI Cards ----------
  function renderKPIs(rows, deptMetrics) {
    const grid = document.getElementById('kpi-grid');
    const n = rows.length;
    const { end } = getPeriodBounds();
    const discharges = rows.filter((r) => r.dischargeMs < end).length;
    const uniquePatients = new Set(rows.map((r) => r.patId)).size;
    const avgWait = n ? rows.reduce((s, r) => s + r.wait, 0) / n : 0;
    const slaMetPct = n ? (rows.filter((r) => r.wait <= r.sla).length / n) * 100 : 0;
    const avgLos = n ? rows.reduce((s, r) => s + r.los, 0) / n : 0;
    const readmits = rows.reduce((s, r) => s + r.readmit, 0);
    const readmitPct = n ? (readmits / n) * 100 : 0;
    const totalRev = rows.reduce((s, r) => s + r.cost, 0);
    const avgSat = n ? rows.reduce((s, r) => s + r.sat, 0) / n : 0;

    const totalBedDays = deptMetrics.reduce((s, d) => s + d.bedDays, 0);
    const totalAvail = deptMetrics.reduce((s, d) => s + d.availBedDays, 0);
    const occPct = totalAvail ? (totalBedDays / totalAvail) * 100 : 0;
    const hasSubFilter = state.type !== 'all' || state.ins !== 'all' || state.gender !== 'all' || state.chronic !== 'all';

    const kpis = [
      {
        cls: 'navy',
        label: 'Total Admissions',
        value: fmtNum(n),
        meta: `<strong>${fmtNum(uniquePatients)}</strong> unique patients`,
      },
      {
        cls: 'green',
        label: 'Discharges',
        value: fmtNum(discharges),
        meta: `Avg LOS: <strong>${avgLos.toFixed(2)} days</strong>`,
      },
      {
        cls: occPct >= 85 ? 'danger' : occPct >= 78 ? 'warn' : '',
        label: 'Bed Occupancy Rate',
        value: `${occPct.toFixed(1)}%`,
        meta: hasSubFilter
          ? `Filtered stays / ${fmtNum(totalAvail)} bed-days`
          : `<strong>${fmtNum(totalBedDays)}</strong> / ${fmtNum(totalAvail)} bed-days`,
      },
      {
        cls: slaMetPct < 55 ? 'danger' : 'warn',
        label: 'Avg Waiting Time',
        value: `${avgWait.toFixed(1)} min`,
        meta: `SLA compliance: <strong>${slaMetPct.toFixed(1)}%</strong>`,
      },
      {
        cls: readmitPct >= 18 ? 'danger' : readmitPct >= 14 ? 'warn' : 'green',
        label: '30-Day Readmission',
        value: `${readmitPct.toFixed(2)}%`,
        meta: `<strong>${fmtNum(readmits)}</strong> repeat encounters`,
      },
      {
        cls: 'navy',
        label: 'Total Revenue',
        value: fmtUsd(totalRev),
        meta: `Satisfaction: <strong>${avgSat.toFixed(2)} / 5.0</strong>`,
      },
    ];

    grid.innerHTML = kpis
      .map(
        (k) => `
      <div class="kpi-card ${k.cls}">
        <span class="kpi-label">${k.label}</span>
        <span class="kpi-value">${k.value}</span>
        <span class="kpi-meta">${k.meta}</span>
      </div>`,
      )
      .join('');
  }

  function renderInsights(rows, deptMetrics) {
    const strip = document.getElementById('insight-strip');
    if (!rows.length) {
      strip.innerHTML = `<div class="insight-chip alert">No encounters match the current filter combination.</div>`;
      return;
    }
    const worstWait = [...deptMetrics].sort((a, b) => b.avgWait - b.sla - (a.avgWait - a.sla))[0];
    const highestReadmit = [...deptMetrics].sort((a, b) => b.readmitPct - a.readmitPct)[0];
    const totalReadmitCost = rows.reduce((s, r) => s + (r.readmit ? r.cost : 0), 0);
    const totalRev = rows.reduce((s, r) => s + r.cost, 0);
    const pctCost = totalRev ? (totalReadmitCost / totalRev) * 100 : 0;

    strip.innerHTML = `
      <div class="insight-chip alert">
        <b>SLA Priority:</b> ${esc(worstWait.name)} averages <b>${worstWait.avgWait.toFixed(1)} min</b> vs ${worstWait.sla}m SLA (${worstWait.slaPct.toFixed(1)}% met).
      </div>
      <div class="insight-chip">
        <b>Readmission Watch:</b> ${esc(highestReadmit.name)} leads at <b>${highestReadmit.readmitPct.toFixed(1)}%</b> 30-day readmissions (${fmtNum(highestReadmit.readmits)} cases).
      </div>
      <div class="insight-chip">
        <b>Financial Exposure:</b> 30-day readmissions account for <b>${fmtUsd(totalReadmitCost)}</b> (<b>${pctCost.toFixed(1)}%</b>) of filtered billing.
      </div>
    `;
  }

  // ---------- Chart 1: Monthly Admissions vs Discharges ----------
  function renderMonthlyFlow(rows) {
    const el = document.getElementById('chart-monthly-flow');
    if (!rows.length) {
      el.innerHTML = '<p class="card-sub">No data for current filters.</p>';
      return;
    }
    const months = [];
    const yStart = state.year === '2025' ? 2025 : 2024;
    const yEnd = state.year === '2024' ? 2024 : 2025;
    for (let y = yStart; y <= yEnd; y++) {
      for (let m = 1; m <= 12; m++) months.push(`${y}-${String(m).padStart(2, '0')}`);
    }
    const admMap = Object.fromEntries(months.map((m) => [m, 0]));
    const disMap = Object.fromEntries(months.map((m) => [m, 0]));
    for (const r of rows) {
      if (r.admitMonth in admMap) admMap[r.admitMonth]++;
      if (r.dischargeMonth in disMap) disMap[r.dischargeMonth]++;
    }
    const admVals = months.map((m) => admMap[m]);
    const disVals = months.map((m) => disMap[m]);
    const maxVal = Math.max(10, ...admVals, ...disVals);
    const yMax = Math.ceil(maxVal / 20) * 20;

    const W = 740, H = 250, P = { t: 16, r: 18, b: 36, l: 42 };
    const cw = W - P.l - P.r;
    const ch = H - P.t - P.b;
    const xPos = (i) => P.l + (months.length === 1 ? cw / 2 : (i / (months.length - 1)) * cw);
    const yPos = (v) => P.t + ch - (v / yMax) * ch;

    const yTicks = 4;
    let gridSvg = '';
    for (let t = 0; t <= yTicks; t++) {
      const val = (yMax / yTicks) * t;
      const y = yPos(val);
      gridSvg += `<line class="svg-grid" x1="${P.l}" y1="${y}" x2="${W - P.r}" y2="${y}" stroke-dasharray="${t === 0 ? '0' : '3,3'}"/>`;
      gridSvg += `<text class="svg-label" x="${P.l - 8}" y="${y + 4}" text-anchor="end">${Math.round(val)}</text>`;
    }

    const admPath = admVals.map((v, i) => `${i === 0 ? 'M' : 'L'}${xPos(i).toFixed(1)},${yPos(v).toFixed(1)}`).join(' ');
    const disPath = disVals.map((v, i) => `${i === 0 ? 'M' : 'L'}${xPos(i).toFixed(1)},${yPos(v).toFixed(1)}`).join(' ');
    const areaPath = `${admPath} L${xPos(months.length - 1).toFixed(1)},${yPos(0).toFixed(1)} L${xPos(0).toFixed(1)},${yPos(0).toFixed(1)} Z`;

    const labelStep = months.length > 14 ? 2 : 1;
    let labels = '';
    let points = '';
    months.forEach((m, i) => {
      const x = xPos(i);
      if (i % labelStep === 0 || i === months.length - 1) {
        const shortM = m.slice(2); // "24-01"
        labels += `<text class="svg-label" x="${x}" y="${H - 12}" text-anchor="middle">${shortM}</text>`;
      }
      const net = admVals[i] - disVals[i];
      const tip = `<b>${m}</b><br>Admissions: ${admVals[i]}<br>Discharges: ${disVals[i]}<br>Net Flow: ${net > 0 ? '+' : ''}${net}`;
      points += `<circle cx="${x}" cy="${yPos(admVals[i])}" r="3.4" fill="var(--accent-navy)" />`;
      points += `<circle cx="${x}" cy="${yPos(disVals[i])}" r="3" fill="var(--accent-teal)" />`;
      points += `<rect x="${x - 12}" y="${P.t}" width="24" height="${ch}" fill="transparent" data-tip="${esc(tip)}" />`;
    });

    el.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        ${gridSvg}
        <path d="${areaPath}" fill="var(--accent-navy)" opacity="0.08" />
        <path d="${admPath}" fill="none" stroke="var(--accent-navy)" stroke-width="2.5" stroke-linejoin="round" />
        <path d="${disPath}" fill="none" stroke="var(--accent-teal)" stroke-width="2.2" stroke-dasharray="5,4" stroke-linejoin="round" />
        ${labels}
        ${points}
      </svg>`;
    bindTips(el);
  }

  // ---------- Chart 2: Admission Type Donut ----------
  function renderAdmitTypeDonut(rows) {
    const el = document.getElementById('chart-admit-type');
    if (!rows.length) {
      el.innerHTML = '<p class="card-sub">No data for current filters.</p>';
      return;
    }
    const counts = lookups.admissionTypes.map((name, idx) => ({
      name,
      count: rows.filter((r) => r.typeIdx === idx).length,
      color: PALETTE[idx % PALETTE.length],
    })).filter((c) => c.count > 0);
    const total = rows.length;
    const R = 70, r = 44, cx = 90, cy = 90;
    let angle = -Math.PI / 2;

    const slices = counts.map((c) => {
      const pct = c.count / total;
      const start = angle;
      const end = angle + pct * Math.PI * 2;
      angle = end;
      if (counts.length === 1) {
        return `<circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="${c.color}" stroke-width="${R - r}" data-tip="${esc(`<b>${c.name}</b><br>${fmtNum(c.count)} (${(pct * 100).toFixed(1)}%)`)}" />`;
      }
      const large = pct > 0.5 ? 1 : 0;
      const x1 = cx + R * Math.cos(start), y1 = cy + R * Math.sin(start);
      const x2 = cx + R * Math.cos(end), y2 = cy + R * Math.sin(end);
      const x3 = cx + r * Math.cos(end), y3 = cy + r * Math.sin(end);
      const x4 = cx + r * Math.cos(start), y4 = cy + r * Math.sin(start);
      const d = `M${x1},${y1} A${R},${R} 0 ${large},1 ${x2},${y2} L${x3},${y3} A${r},${r} 0 ${large},0 ${x4},${y4} Z`;
      return `<path class="bar-interactive" d="${d}" fill="${c.color}" data-tip="${esc(`<b>${c.name}</b><br>${fmtNum(c.count)} (${(pct * 100).toFixed(1)}%)`)}" />`;
    }).join('');

    const legend = counts
      .map(
        (c) => `
      <div class="donut-legend-row">
        <span><i class="dot" style="background:${c.color}"></i>${esc(c.name)}</span>
        <strong>${((c.count / total) * 100).toFixed(1)}%</strong>
      </div>`,
      )
      .join('');

    el.innerHTML = `
      <svg viewBox="0 0 180 180" style="max-width:190px">
        ${slices}
        <text x="${cx}" y="${cy - 4}" text-anchor="middle" class="svg-value" style="font-size:17px">${fmtNum(total)}</text>
        <text x="${cx}" y="${cy + 13}" text-anchor="middle" class="svg-label">encounters</text>
      </svg>
      <div class="donut-legend">${legend}</div>`;
    bindTips(el);
  }

  // ---------- Chart 3: Dept Volume & Bed Occupancy ----------
  function renderDeptOccupancyChart(deptMetrics) {
    const el = document.getElementById('chart-dept-occ');
    const sorted = [...deptMetrics].sort((a, b) => b.occPct - a.occPct);
    const W = 540, rowH = 30, P = { t: 10, r: 58, b: 28, l: 120 };
    const H = P.t + P.b + sorted.length * rowH;
    const cw = W - P.l - P.r;
    const maxOcc = Math.max(95, Math.ceil(Math.max(...sorted.map((d) => d.occPct), 0) / 10) * 10);
    const xPos = (v) => P.l + (v / maxOcc) * cw;

    const bars = sorted
      .map((d, i) => {
        const y = P.t + i * rowH + 5;
        const w = Math.max(2, (d.occPct / maxOcc) * cw);
        const color = d.occPct >= 85 ? 'var(--accent-coral)' : d.occPct >= 78 ? 'var(--accent-amber)' : 'var(--accent-teal)';
        const tip = `<b>${d.name}</b><br>Bed Occupancy: ${d.occPct.toFixed(2)}%<br>Admissions: ${fmtNum(d.admissions)}<br>Beds: ${d.beds}<br><i>Click to filter</i>`;
        return `
          <text class="svg-label" x="${P.l - 10}" y="${y + 14}" text-anchor="end">${esc(d.name)}</text>
          <rect x="${P.l}" y="${y}" width="${cw}" height="19" rx="4" fill="var(--surface-alt)" />
          <rect class="bar-interactive" data-dept-idx="${d.idx}" x="${P.l}" y="${y}" width="${w}" height="19" rx="4" fill="${color}" data-tip="${esc(tip)}" />
          <text class="svg-value" x="${P.l + w + 6}" y="${y + 14}">${d.occPct.toFixed(1)}%</text>`;
      })
      .join('');

    const targetX = xPos(85);
    el.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}">
        ${bars}
        <line x1="${targetX}" y1="${P.t - 2}" x2="${targetX}" y2="${H - P.b}" stroke="var(--accent-coral)" stroke-width="1.6" stroke-dasharray="4,3" />
        <text class="svg-label" x="${targetX}" y="${H - 8}" text-anchor="middle" style="fill:var(--accent-coral);font-weight:700">85%</text>
      </svg>`;

    bindTips(el);
    el.querySelectorAll('[data-dept-idx]').forEach((rect) => {
      rect.addEventListener('click', () => {
        const idx = rect.getAttribute('data-dept-idx');
        state.dept = state.dept === idx ? 'all' : idx;
        document.getElementById('filter-dept').value = state.dept;
        state.page = 1;
        applyAndRender();
      });
    });
  }

  // ---------- Chart 4: Avg Wait Time vs SLA ----------
  function renderWaitSlaChart(deptMetrics) {
    const el = document.getElementById('chart-wait-sla');
    const sorted = [...deptMetrics].sort((a, b) => b.avgWait - a.avgWait);
    const W = 540, rowH = 30, P = { t: 10, r: 58, b: 28, l: 120 };
    const H = P.t + P.b + sorted.length * rowH;
    const cw = W - P.l - P.r;
    const maxW = Math.max(48, Math.ceil(Math.max(...sorted.map((d) => Math.max(d.avgWait, d.sla)), 0) / 10) * 10);
    const xPos = (v) => P.l + (v / maxW) * cw;

    const rows = sorted
      .map((d, i) => {
        const y = P.t + i * rowH + 5;
        const w = Math.max(2, (d.avgWait / maxW) * cw);
        const breach = d.avgWait > d.sla;
        const color = breach ? 'var(--accent-coral)' : 'var(--accent-navy)';
        const tip = `<b>${d.name}</b><br>Avg Wait: ${d.avgWait.toFixed(1)} min<br>SLA Target: ${d.sla} min<br>SLA Compliance: ${d.slaPct.toFixed(1)}%`;
        const sx = xPos(d.sla);
        return `
          <text class="svg-label" x="${P.l - 10}" y="${y + 14}" text-anchor="end">${esc(d.name)}</text>
          <rect x="${P.l}" y="${y}" width="${cw}" height="19" rx="4" fill="var(--surface-alt)" />
          <rect class="bar-interactive" x="${P.l}" y="${y}" width="${w}" height="19" rx="4" fill="${color}" data-tip="${esc(tip)}" />
          <line x1="${sx}" y1="${y - 2}" x2="${sx}" y2="${y + 21}" stroke="var(--accent-amber)" stroke-width="3" stroke-linecap="round" />
          <text class="svg-value" x="${P.l + w + 6}" y="${y + 14}">${d.avgWait.toFixed(1)}m</text>`;
      })
      .join('');

    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${rows}<text class="svg-label" x="${P.l + cw / 2}" y="${H - 8}" text-anchor="middle">Minutes (Amber line = SLA target)</text></svg>`;
    bindTips(el);
  }

  // ---------- Scorecard Table ----------
  function renderDeptScorecard(deptMetrics) {
    const tbl = document.getElementById('dept-scorecard-table');
    const sorted = [...deptMetrics].sort((a, b) => b.admissions - a.admissions);
    tbl.innerHTML = `
      <thead>
        <tr>
          <th>Department</th>
          <th class="num">Beds</th>
          <th class="num">Admissions</th>
          <th class="num">Discharges</th>
          <th class="num">Occupancy</th>
          <th class="num">Avg Wait</th>
          <th class="num">SLA Met</th>
          <th class="num">Avg LOS</th>
          <th class="num">30d Readmit</th>
          <th class="num">Sat.</th>
          <th class="num">Revenue</th>
        </tr>
      </thead>
      <tbody>
        ${sorted
          .map((d) => {
            const slaCls = d.slaPct >= 65 ? 'badge-ok' : d.slaPct >= 50 ? 'badge-warn' : 'badge-danger';
            const rCls = d.readmitPct >= 20 ? 'badge-danger' : d.readmitPct >= 14 ? 'badge-warn' : 'badge-ok';
            return `<tr>
              <td><strong>${esc(d.name)}</strong></td>
              <td class="num">${d.beds}</td>
              <td class="num">${fmtNum(d.admissions)}</td>
              <td class="num">${fmtNum(d.discharges)}</td>
              <td class="num">${d.occPct.toFixed(1)}%</td>
              <td class="num">${d.avgWait.toFixed(1)}m <span style="color:var(--text-muted)">(${d.sla}m)</span></td>
              <td class="num"><span class="badge ${slaCls}">${d.slaPct.toFixed(1)}%</span></td>
              <td class="num">${d.avgLos.toFixed(2)}d</td>
              <td class="num"><span class="badge ${rCls}">${d.readmitPct.toFixed(1)}%</span></td>
              <td class="num">${d.avgSat.toFixed(2)}</td>
              <td class="num">${fmtUsd(d.revenue)}</td>
            </tr>`;
          })
          .join('')}
      </tbody>`;
  }

  // ---------- Tab 2: Quality & Readmissions ----------
  function renderDeptReadmitChart(deptMetrics) {
    const el = document.getElementById('chart-dept-readmit');
    const sorted = [...deptMetrics].sort((a, b) => b.readmitPct - a.readmitPct);
    const W = 540, rowH = 30, P = { t: 10, r: 62, b: 24, l: 120 };
    const H = P.t + P.b + sorted.length * rowH;
    const cw = W - P.l - P.r;
    const maxR = Math.max(28, Math.ceil(Math.max(...sorted.map((d) => d.readmitPct), 0) / 5) * 5);

    const bars = sorted
      .map((d, i) => {
        const y = P.t + i * rowH + 5;
        const w = Math.max(2, (d.readmitPct / maxR) * cw);
        const color = d.readmitPct >= 20 ? 'var(--accent-coral)' : d.readmitPct >= 14 ? 'var(--accent-amber)' : 'var(--accent-green)';
        const share = d.revenue ? (d.readmitRev / d.revenue) * 100 : 0;
        const tip = `<b>${d.name}</b><br>Readmission Rate: ${d.readmitPct.toFixed(2)}%<br>Readmit Cases: ${fmtNum(d.readmits)}<br>Readmit Cost: ${fmtUsd(d.readmitRev)} (${share.toFixed(1)}%)`;
        return `
          <text class="svg-label" x="${P.l - 10}" y="${y + 14}" text-anchor="end">${esc(d.name)}</text>
          <rect x="${P.l}" y="${y}" width="${cw}" height="19" rx="4" fill="var(--surface-alt)" />
          <rect class="bar-interactive" x="${P.l}" y="${y}" width="${w}" height="19" rx="4" fill="${color}" data-tip="${esc(tip)}" />
          <text class="svg-value" x="${P.l + w + 6}" y="${y + 14}">${d.readmitPct.toFixed(1)}%</text>`;
      })
      .join('');

    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${bars}</svg>`;
    bindTips(el);
  }

  function renderPayerMixChart(rows) {
    const el = document.getElementById('chart-payer-mix');
    if (!rows.length) {
      el.innerHTML = '<p class="card-sub">No data for current filters.</p>';
      return;
    }
    const items = lookups.insurances.map((name, idx) => {
      const sub = rows.filter((r) => r.insIdx === idx);
      return {
        name,
        count: sub.length,
        rev: sub.reduce((s, r) => s + r.cost, 0),
        color: PALETTE[idx % PALETTE.length],
      };
    }).sort((a, b) => b.rev - a.rev);

    const totalRev = items.reduce((s, i) => s + i.rev, 0) || 1;
    const maxRev = Math.max(...items.map((i) => i.rev), 1);
    const W = 540, rowH = 38, P = { t: 10, r: 75, b: 18, l: 122 };
    const H = P.t + P.b + items.length * rowH;
    const cw = W - P.l - P.r;

    const bars = items
      .map((d, i) => {
        const y = P.t + i * rowH + 6;
        const w = Math.max(2, (d.rev / maxRev) * cw);
        const share = (d.rev / totalRev) * 100;
        const tip = `<b>${d.name}</b><br>Total Billed: ${fmtUsd(d.rev)} (${share.toFixed(1)}%)<br>Admissions: ${fmtNum(d.count)}`;
        return `
          <text class="svg-label" x="${P.l - 10}" y="${y + 15}" text-anchor="end">${esc(d.name)}</text>
          <rect x="${P.l}" y="${y}" width="${cw}" height="22" rx="4" fill="var(--surface-alt)" />
          <rect class="bar-interactive" x="${P.l}" y="${y}" width="${w}" height="22" rx="4" fill="${d.color}" data-tip="${esc(tip)}" />
          <text class="svg-value" x="${P.l + w + 6}" y="${y + 15}">${fmtUsd(d.rev)}</text>`;
      })
      .join('');

    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${bars}</svg>`;
    bindTips(el);
  }

  function renderReadmitHeatmap(rows) {
    const el = document.getElementById('heatmap-readmit');
    const depts = DEPTS_BY_IDX.filter((_, i) => state.dept === 'all' || i === Number(state.dept));

    function heatColor(pct) {
      if (pct < 10) return { bg: '#b8e6d5', fg: '#0c3b2e' };
      if (pct < 14) return { bg: '#dff2cc', fg: '#264415' };
      if (pct < 18) return { bg: '#f8dfa1', fg: '#4f3704' };
      if (pct < 23) return { bg: '#f4b084', fg: '#4d1f06' };
      return { bg: '#e87a74', fg: '#3d0c09' };
    }

    const head = `<tr><th class="row-head">Department</th>${AGE_GROUPS.map((g) => `<th>${g.label}</th>`).join('')}</tr>`;
    const body = depts
      .map((d) => {
        const cells = AGE_GROUPS.map((g) => {
          const sub = rows.filter((r) => r.dept === d.name && g.test(r.age));
          if (!sub.length) return `<td class="heat-empty">&mdash;</td>`;
          const cnt = sub.reduce((s, r) => s + r.readmit, 0);
          const pct = (cnt / sub.length) * 100;
          const { bg, fg } = heatColor(pct);
          const tip = `<b>${d.name} &middot; Age ${g.label}</b><br>Readmission Rate: ${pct.toFixed(1)}%<br>${cnt} of ${sub.length} encounters`;
          return `<td class="heat-cell" style="background:${bg};color:${fg}" data-tip="${esc(tip)}">${pct.toFixed(1)}%</td>`;
        }).join('');
        return `<tr><th class="row-head">${esc(d.name)}</th>${cells}</tr>`;
      })
      .join('');

    el.innerHTML = `<table class="heatmap-table"><thead>${head}</thead><tbody>${body}</tbody></table>`;
    bindTips(el);
  }

  function renderOutcomeChart(rows) {
    const el = document.getElementById('chart-outcomes');
    const total = rows.length || 1;
    const colors = {
      Recovered: 'var(--accent-green)',
      Improved: 'var(--accent-teal)',
      Transferred: 'var(--accent-navy)',
      AMA: 'var(--accent-amber)',
      Deceased: 'var(--accent-coral)',
    };
    const items = lookups.outcomes.map((name, idx) => ({
      name,
      count: rows.filter((r) => r.outIdx === idx).length,
    })).sort((a, b) => b.count - a.count);

    const maxC = Math.max(...items.map((i) => i.count), 1);
    const W = 540, rowH = 38, P = { t: 10, r: 78, b: 14, l: 104 };
    const H = P.t + P.b + items.length * rowH;
    const cw = W - P.l - P.r;

    const bars = items
      .map((d, i) => {
        const y = P.t + i * rowH + 6;
        const w = Math.max(2, (d.count / maxC) * cw);
        const pct = (d.count / total) * 100;
        const tip = `<b>${d.name}</b><br>${fmtNum(d.count)} encounters (${pct.toFixed(2)}%)`;
        return `
          <text class="svg-label" x="${P.l - 10}" y="${y + 15}" text-anchor="end">${esc(d.name)}</text>
          <rect x="${P.l}" y="${y}" width="${cw}" height="22" rx="4" fill="var(--surface-alt)" />
          <rect class="bar-interactive" x="${P.l}" y="${y}" width="${w}" height="22" rx="4" fill="${colors[d.name]}" data-tip="${esc(tip)}" />
          <text class="svg-value" x="${P.l + w + 6}" y="${y + 15}">${pct.toFixed(1)}%</text>`;
      })
      .join('');

    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${bars}</svg>`;
    bindTips(el);
  }

  function renderTopDiagnosesChart(rows) {
    const el = document.getElementById('chart-top-diagnoses');
    const byDiag = new Map();
    for (const r of rows) {
      const cur = byDiag.get(r.diag) || { name: r.diag, rev: 0, count: 0 };
      cur.rev += r.cost;
      cur.count++;
      byDiag.set(r.diag, cur);
    }
    const top = [...byDiag.values()].sort((a, b) => b.rev - a.rev).slice(0, 8);
    if (!top.length) {
      el.innerHTML = '<p class="card-sub">No data for current filters.</p>';
      return;
    }
    const maxR = Math.max(...top.map((t) => t.rev), 1);
    const W = 540, rowH = 30, P = { t: 8, r: 70, b: 12, l: 170 };
    const H = P.t + P.b + top.length * rowH;
    const cw = W - P.l - P.r;

    const bars = top
      .map((d, i) => {
        const y = P.t + i * rowH + 5;
        const w = Math.max(2, (d.rev / maxR) * cw);
        const avg = d.rev / d.count;
        const tip = `<b>${d.name}</b><br>Total Cost: ${fmtUsd(d.rev)}<br>Cases: ${fmtNum(d.count)}<br>Avg Cost: ${fmtUsd(avg)}`;
        return `
          <text class="svg-label" x="${P.l - 10}" y="${y + 14}" text-anchor="end">${esc(d.name.length > 25 ? d.name.slice(0, 24) + '…' : d.name)}</text>
          <rect x="${P.l}" y="${y}" width="${cw}" height="19" rx="4" fill="var(--surface-alt)" />
          <rect class="bar-interactive" x="${P.l}" y="${y}" width="${w}" height="19" rx="4" fill="var(--accent-navy)" data-tip="${esc(tip)}" />
          <text class="svg-value" x="${P.l + w + 6}" y="${y + 14}">${fmtUsd(d.rev)}</text>`;
      })
      .join('');

    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${bars}</svg>`;
    bindTips(el);
  }

  // ---------- Tab 3: Searchable Encounters Table ----------
  function renderEncountersTable() {
    const q = state.search;
    let rows = q
      ? state.filtered.filter(
          (r) =>
            r.id.toLowerCase().includes(q) ||
            r.patId.toLowerCase().includes(q) ||
            r.dept.toLowerCase().includes(q) ||
            r.diag.toLowerCase().includes(q) ||
            r.doc.toLowerCase().includes(q),
        )
      : [...state.filtered];

    const dir = state.sortDir === 'asc' ? 1 : -1;
    rows.sort((a, b) => {
      const av = a[state.sortKey];
      const bv = b[state.sortKey];
      if (typeof av === 'number') return (av - bv) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });

    const totalPages = Math.max(1, Math.ceil(rows.length / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    const start = (state.page - 1) * state.pageSize;
    const slice = rows.slice(start, start + state.pageSize);

    const tbody = document.getElementById('encounters-tbody');
    tbody.innerHTML = slice.length
      ? slice
          .map(
            (r) => `
          <tr>
            <td><strong>${esc(r.id)}</strong></td>
            <td>${esc(r.patId)}</td>
            <td>${r.age}</td>
            <td>${esc(r.dept)}</td>
            <td>${r.admit}</td>
            <td>${esc(r.type)}</td>
            <td>${esc(r.diag)}</td>
            <td class="num">${r.wait > r.sla ? `<span style="color:var(--accent-coral);font-weight:700">${r.wait}</span>` : r.wait}</td>
            <td class="num">${r.los}</td>
            <td class="num">${fmtNum(r.cost)}</td>
            <td>${esc(r.out)}</td>
            <td>${r.readmit ? '<span class="badge badge-danger">Yes</span>' : '<span class="badge badge-ok">No</span>'}</td>
          </tr>`,
          )
          .join('')
      : `<tr><td colspan="12" style="text-align:center;color:var(--text-muted);padding:20px">No matching encounters found.</td></tr>`;

    document.getElementById('table-summary-text').textContent =
      `Showing ${rows.length ? start + 1 : 0}–${Math.min(start + state.pageSize, rows.length)} of ${fmtNum(rows.length)} filtered encounters`;

    const pag = document.getElementById('pagination');
    pag.innerHTML = `
      <span>Page <strong>${state.page}</strong> of <strong>${totalPages}</strong></span>
      <div class="pagination-btns">
        <button class="btn btn-ghost" id="pg-prev" ${state.page <= 1 ? 'disabled' : ''}>Prev</button>
        <button class="btn btn-ghost" id="pg-next" ${state.page >= totalPages ? 'disabled' : ''}>Next</button>
      </div>`;
    document.getElementById('pg-prev').onclick = () => {
      if (state.page > 1) {
        state.page--;
        renderEncountersTable();
      }
    };
    document.getElementById('pg-next').onclick = () => {
      if (state.page < totalPages) {
        state.page++;
        renderEncountersTable();
      }
    };
  }

  // ---------- CSV Export ----------
  function exportCsv() {
    const headers = [
      'admission_id', 'patient_id', 'age', 'gender', 'chronic_condition',
      'department', 'doctor', 'admission_date', 'discharge_date', 'admission_type',
      'severity_level', 'diagnosis', 'treatment_category', 'waiting_time_minutes',
      'length_of_stay_days', 'total_cost_usd', 'insurance_type', 'discharge_outcome',
      'patient_satisfaction', 'readmitted_30d',
    ];
    const lines = [headers.join(',')];
    for (const r of state.filtered) {
      const vals = [
        r.id, r.patId, r.age, r.gender, r.chronic ? 'Yes' : 'No',
        r.dept, r.doc, r.admit, r.discharge, r.type,
        r.sev, r.diag, r.trt, r.wait,
        r.los, r.cost, r.ins, r.out,
        r.sat, r.readmit,
      ].map((v) => {
        const s = String(v);
        return s.includes(',') || s.includes('"') ? `"${s.replaceAll('"', '""')}"` : s;
      });
      lines.push(vals.join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `healthcare_filtered_${state.year}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // Boot
  initFilters();
  applyAndRender();
})();
