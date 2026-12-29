(function () {
  const C = window.KSP_CONFIG, R = window.KSPRender;
  const connected = C.APPS_SCRIPT_URL && /^https:\/\/script\.google\.com\//.test(C.APPS_SCRIPT_URL);
  const $ = id => document.getElementById(id);
  const COL = { s1: "#257de0", s2: "#f47230", grey: "#c9d2dd", ink: "#191919", ink2: "#666666", grid: "#e6eaf0",
    good: "#0aac23", warn: "#fbb315", crit: "#dc3c3d", none: "#b8c0cc" };
  const short = k => k.replace("ADTEC JTM Kampus ", "").replace(/ \(.*\)$/, "");
  let rows = [], allRows = [], demo = false, charts = {}, zoneFilter = "";
  let tahun = KSP.TAHUN;

  // senarai tahun: dari 2026 hingga tahun semasa / tahun dalam config
  const thisYear = new Date().getFullYear();
  const yEnd = Math.max(C.TAHUN_AKHIR || KSP.TAHUN, KSP.TAHUN, thisYear), yStart = C.TAHUN_MULA || 2026;
  const years = []; for (let y = yEnd; y >= yStart; y--) years.push(y);
  $("yearSel").innerHTML = years.map(y => `<option value="${y}" ${y === tahun ? "selected" : ""}>KSP ${y}</option>`).join("");
  const setYearLabels = () => { $("yr").textContent = $("yr2").textContent = tahun; };
  setYearLabels();
  $("yearSel").onchange = () => { tahun = Number($("yearSel").value); setYearLabels(); demo ? show() : load(sessionStorage.getItem("ksp-key")); };

  /* ---------- wilayah ---------- */
  const W = C.WILAYAH || {};
  const zoneOf = k => Object.keys(W).find(z => W[z].some(x => k.includes(x))) || "Lain-lain";
  $("zone").innerHTML += Object.keys(W).map(z => `<option>${R.esc(z)}</option>`).join("");

  /* ---------- log masuk ---------- */
  const saved = sessionStorage.getItem("ksp-key");
  if (saved && connected) load(saved);
  $("loginForm").onsubmit = e => { e.preventDefault(); load($("key").value.trim()); };
  $("btnDemo").onclick = () => { demo = true; allRows = sample(); show(); };
  $("btnLogout").onclick = () => { sessionStorage.removeItem("ksp-key"); location.reload(); };
  $("btnReload").onclick = () => demo ? show() : load(sessionStorage.getItem("ksp-key"));

  function load(key) {
    if (!connected) { $("loginErr").textContent = "URL Web App belum ditetapkan dalam assets/config.js."; return; }
    $("loginErr").textContent = "Memuatkan…";
    fetch(`${C.APPS_SCRIPT_URL}?action=list&tahun=${tahun}&key=${encodeURIComponent(key)}`)
      .then(r => r.json()).then(res => {
        if (!res.ok) throw new Error(res.error || "Ralat");
        sessionStorage.setItem("ksp-key", key);
        allRows = res.rows || []; demo = false; $("loginErr").textContent = ""; show();
      }).catch(err => { sessionStorage.removeItem("ksp-key"); $("loginErr").textContent = err.message === "Kunci tidak sah" ? "Kunci Admin tidak sah." : "Gagal memuatkan: " + err.message; });
  }

  /* ---------- bantuan ---------- */
  const byCampus = () => {
    const m = {}; rows.forEach(r => { m[r.kampus] = r; });
    return [...new Set([...(C.KAMPUS || []), ...rows.map(r => r.kampus)])].map(k => ({ kampus: k, row: m[k], zone: zoneOf(k) }));
  };
  const ach = (i, r) => KSP.achievement(i.block, r.data, r.comp);
  const avgOf = i => { const v = rows.map(r => ach(i, r)).filter(x => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const stIcon = c => c === "st-ok" ? "✔" : c === "st-warn" ? "▲" : c === "st-bad" ? "▼" : "";
  const stLabel = c => c === "st-ok" ? "Capai sasaran" : c === "st-warn" ? "Hampir sasaran" : c === "st-bad" ? "Bawah sasaran" : "Tiada data";
  const stColor = c => c === "st-ok" ? COL.good : c === "st-warn" ? COL.warn : c === "st-bad" ? COL.crit : COL.none;

  if (window.Chart) {
    Chart.defaults.font.family = '"Segoe UI", system-ui, -apple-system, Roboto, Arial, sans-serif';
    Chart.defaults.font.size = 12; Chart.defaults.color = COL.ink2;
    Chart.defaults.plugins.tooltip.backgroundColor = COL.ink; Chart.defaults.plugins.tooltip.padding = 8;
    Chart.defaults.plugins.tooltip.cornerRadius = 6; Chart.defaults.plugins.legend.labels.boxWidth = 12;
    Chart.defaults.plugins.legend.labels.boxHeight = 12; Chart.defaults.plugins.legend.labels.useBorderRadius = true;
    Chart.defaults.plugins.legend.labels.borderRadius = 3;
  }
  function chart(id, cfg) { if (!window.Chart) return; if (charts[id]) charts[id].destroy(); charts[id] = new Chart($(id), cfg); }
  const axis = (extra) => Object.assign({ grid: { color: COL.grid, drawTicks: false }, border: { display: false }, ticks: { padding: 6 } }, extra || {});

  /* ---------- paparan ---------- */
  function show() {
    $("login").hidden = true; $("app").hidden = false; $("demoBanner").hidden = !demo;
    $("lastLoad").textContent = "Dikemas kini " + new Date().toLocaleString("ms-MY", { dateStyle: "short", timeStyle: "short" });
    allRows.forEach(r => { r.comp = KSP.computeAll(r.data); });
    // statistik guna hantaran terkini setiap kampus; Ibu Pejabat boleh ada beberapa hantaran (semua dikekalkan)
    const m = {}; allRows.forEach(r => { m[r.kampus] = r; }); rows = Object.values(m);
    hero(); tiles(); kpiChart(); zoneChart(); aduanChart(); rumusanChart(); auditChart(); leader(); heat(); pbChart(); pbTable();
  }

  function hero() {
    const all = byCampus(), done = all.filter(x => x.row).length, pct = all.length ? done / all.length : 0;
    $("ringPct").textContent = Math.round(pct * 100) + "%";
    requestAnimationFrame(() => { $("ringFg").style.strokeDashoffset = 314.16 * (1 - pct); });
    const kpis = KSP.indicators().filter(i => i.kpi);
    let ok = 0, n = 0; rows.forEach(r => kpis.forEach(i => { const v = ach(i, r); if (v !== null) { n++; if (v >= i.target) ok++; } }));
    const pend = all.filter(x => !x.row).length;
    $("heroSub").textContent = `Menilai data tahun ${tahun - 1} · ` + (rows.length === 0 && tahun !== KSP.TAHUN ? `Tiada data bagi KSP ${tahun}.` : `${done} daripada ${all.length} lokasi telah menghantar laporan` + (pend ? ` · ${pend} belum hantar` : " · semua sudah hantar 🎉"));
    const last = rows.slice().sort((a, b) => String(b.time).localeCompare(String(a.time)))[0];
    $("heroStats").innerHTML = [
      [done, "Sudah hantar"], [pend, "Belum hantar"],
      [n ? Math.round(ok / n * 100) + "%" : "–", "Keputusan KPI capai sasaran"],
      [last ? short(last.kampus) : "–", "Hantaran terkini" + (last ? " · " + last.time : "")]
    ].map(([v, l]) => `<div class="hstat"><b>${R.esc(v)}</b><span>${R.esc(l)}</span></div>`).join("");
  }

  function tiles() {
    $("kpiTiles").innerHTML = KSP.indicators().filter(i => i.kpi).map(i => {
      const v = avgOf(i), c = R.statusClass(v, i.target), col = stColor(c);
      const max = Math.max(100, v || 0);
      return `<div class="ktile" style="--kc:${col}">
        <div class="kt-name">${R.esc(i.label)}</div>
        <div class="kt-val">${v === null ? "–" : v.toFixed(1) + "%"}</div>
        <div class="kt-target">Purata kampus · sasaran ${i.target}%</div>
        <div class="kt-meter"><i style="width:${v === null ? 0 : Math.min(v / max * 100, 100)}%"></i><u style="left:${i.target / max * 100}%"></u></div>
        <span class="kt-badge ${c}">${stIcon(c)} ${stLabel(c)}</span></div>`;
    }).join("");
  }

  // garis sasaran pada carta bar mendatar
  const targetLines = {
    id: "targetLines",
    afterDatasetsDraw(ch, _a, opts) {
      const { ctx, scales: { x, y } } = ch; const t = opts.targets || [];
      ctx.save(); ctx.strokeStyle = COL.ink; ctx.lineWidth = 2;
      t.forEach((v, idx) => { if (v == null) return; const px = x.getPixelForValue(v), py = y.getPixelForValue(idx), h = (y.getPixelForValue(1) - y.getPixelForValue(0)) * 0.36;
        ctx.beginPath(); ctx.moveTo(px, py - h); ctx.lineTo(px, py + h); ctx.stroke(); });
      ctx.restore();
    }
  };

  function kpiChart() {
    const inds = KSP.indicators().filter(i => i.target !== undefined);
    const vals = inds.map(avgOf);
    chart("chKpi", {
      type: "bar", plugins: [targetLines],
      data: { labels: inds.map(i => i.label), datasets: [{ label: "Purata pencapaian (%)", data: vals.map(v => v === null ? null : +v.toFixed(1)),
        backgroundColor: inds.map((i, k) => stColor(R.statusClass(vals[k], i.target))), borderRadius: 4, borderSkipped: "start", barPercentage: .7, categoryPercentage: .9 }] },
      options: { indexAxis: "y", maintainAspectRatio: false,
        plugins: { legend: { display: false }, targetLines: { targets: inds.map(i => i.target) },
          tooltip: { callbacks: { label: c => { const i = inds[c.dataIndex], cl = R.statusClass(vals[c.dataIndex], i.target); return ` ${c.raw}% · sasaran ${i.target}% · ${stLabel(cl)}`; } } } },
        scales: { x: axis({ min: 0, suggestedMax: 100, ticks: { callback: v => v + "%" } }), y: axis({ grid: { display: false }, ticks: { autoSkip: false } }) } }
    });
  }

  function zoneChart() {
    const zones = Object.keys(W), all = byCampus();
    const done = zones.map(z => all.filter(x => x.zone === z && x.row).length);
    const pend = zones.map(z => all.filter(x => x.zone === z && !x.row).length);
    chart("chZone", {
      type: "bar",
      data: { labels: zones, datasets: [
        { label: "Sudah hantar", data: done, backgroundColor: COL.s1, borderRadius: 4, borderSkipped: "start", borderColor: "#fff", borderWidth: { right: 2 } },
        { label: "Belum hantar", data: pend, backgroundColor: COL.grey, borderRadius: 4, borderSkipped: "start" }] },
      options: { indexAxis: "y", maintainAspectRatio: false,
        plugins: { legend: { position: "top", align: "end" }, tooltip: { mode: "index", intersect: false,
          callbacks: { footer: it => { const z = zones[it[0].dataIndex]; return "Belum: " + all.filter(x => x.zone === z && !x.row).map(x => short(x.kampus)).join(", "); } } } },
        scales: { x: axis({ stacked: true, ticks: { precision: 0 } }), y: axis({ stacked: true, grid: { display: false }, ticks: { autoSkip: false } }) },
        onClick: (_e, el) => { if (!el.length) return; zoneFilter = zones[el[0].index]; $("zone").value = zoneFilter; heat(); $("heat").scrollIntoView({ behavior: "smooth", block: "start" }); },
        onHover: (e, el) => { e.native.target.style.cursor = el.length ? "pointer" : "default"; } }
    });
  }

  function aduanChart() {
    const b = KSP.getBlock("aduan_kategori");
    const sum = (r, ids) => rows.reduce((s, x) => s + ids.reduce((a, id) => a + (KSP.num(x.data[`aduan_kategori.${r}.${id}`]) || 0), 0), 0);
    const sel = b.rows.map((_, r) => sum(r, ["s_sispaa", "s_lain"]));
    const tdk = b.rows.map((_, r) => sum(r, ["t_sispaa", "t_lain"]));
    const lbl = b.rows.map(l => l.replace(" (Service Delivery)", "").replace("Tatakelakuan / Salah Laku Penjawat Awam", "Tatakelakuan / Salah Laku"));
    chart("chAduan", {
      type: "bar",
      data: { labels: lbl, datasets: [
        { label: "Selesai", data: sel, backgroundColor: COL.s1, borderRadius: 4, borderSkipped: "start", borderColor: "#fff", borderWidth: { right: 2 } },
        { label: "Tidak selesai", data: tdk, backgroundColor: COL.s2, borderRadius: 4, borderSkipped: "start" }] },
      options: { indexAxis: "y", maintainAspectRatio: false,
        plugins: { legend: { position: "top", align: "end" }, tooltip: { mode: "index", intersect: false,
          callbacks: { afterTitle: it => b.info ? b.info.rows[it[0].dataIndex][0] : "" } } },
        scales: { x: axis({ stacked: true, ticks: { precision: 0 } }), y: axis({ stacked: true, grid: { display: false }, ticks: { autoSkip: false } }) } }
    });
  }

  function rumusanChart() {
    const opts = KSP.getBlock("rumusan").options, cols = [COL.good, COL.warn, COL.crit], icons = ["✔", "▲", "▼"];
    const cnt = opts.map(o => rows.filter(r => r.data.rumusan === o).length), none = rows.filter(r => !r.data.rumusan).length;
    const labels = [...opts, "Tidak dinyatakan"], data = [...cnt, none], colors = [...cols, COL.none];
    chart("chRumusan", {
      type: "doughnut",
      data: { labels, datasets: [{ data, backgroundColor: colors, borderColor: "#fff", borderWidth: 2, hoverOffset: 4 }] },
      options: { maintainAspectRatio: false, cutout: "68%", plugins: { legend: { display: false } } },
      plugins: [{ id: "center", afterDraw(ch) { const { ctx, chartArea: a } = ch; ctx.save(); ctx.textAlign = "center"; ctx.fillStyle = COL.ink;
        ctx.font = "700 26px Segoe UI, sans-serif"; ctx.fillText(rows.length, (a.left + a.right) / 2, (a.top + a.bottom) / 2 + 4);
        ctx.font = "12px Segoe UI, sans-serif"; ctx.fillStyle = COL.ink2; ctx.fillText("laporan", (a.left + a.right) / 2, (a.top + a.bottom) / 2 + 22); ctx.restore(); } }]
    });
    $("rumusanLegend").innerHTML = labels.map((l, k) => `<div><i style="background:${colors[k]}"></i>${icons[k] || "•"} ${R.esc(l)}<b>${data[k]}</b></div>`).join("");
  }

  function auditChart() {
    const g = (r, p) => (r.comp[p] || 0);
    const list = rows.map(r => ({ k: short(r.kampus), ofi: g(r, "audit_dalam.sum.ofi") + g(r, "audit_luar.sum.ofi"), ncr: g(r, "audit_dalam.sum.ncr") + g(r, "audit_luar.sum.ncr") }))
      .filter(x => x.ofi + x.ncr > 0).sort((a, b) => (b.ofi + b.ncr) - (a.ofi + a.ncr)).slice(0, 10);
    chart("chAudit", {
      type: "bar",
      data: { labels: list.map(x => x.k), datasets: [
        { label: "OFI (Pemerhatian)", data: list.map(x => x.ofi), backgroundColor: COL.s1, borderRadius: 4, borderSkipped: "start", borderColor: "#fff", borderWidth: { top: 2 } },
        { label: "NCR (Ketidakakuran)", data: list.map(x => x.ncr), backgroundColor: COL.s2, borderRadius: 4, borderSkipped: "start" }] },
      options: { maintainAspectRatio: false, plugins: { legend: { position: "top", align: "end" }, tooltip: { mode: "index", intersect: false } },
        scales: { x: axis({ stacked: true, grid: { display: false } }), y: axis({ stacked: true, ticks: { precision: 0 } }) } }
    });
  }

  function leader() {
    const kpis = KSP.indicators().filter(i => i.kpi);
    const list = rows.map(r => {
      const v = kpis.map(i => ach(i, r)).filter(x => x !== null);
      const ok = kpis.filter(i => { const a = ach(i, r); return a !== null && a >= i.target; }).length;
      const avg = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
      return { k: r.kampus, ok, n: v.length, avg };
    }).sort((a, b) => b.ok - a.ok || b.avg - a.avg).slice(0, 8);
    $("leader").innerHTML = list.length ? list.map((x, k) => `<li><span class="rk">${k + 1}</span><span>${R.esc(short(x.k))}<div class="sub">${R.esc(zoneOf(x.k))} · purata ${x.avg.toFixed(1)}%</div></span><span class="sc">${x.ok}/${kpis.length}</span></li>`).join("")
      : `<li><span></span><span class="muted">Belum ada hantaran</span><span></span></li>`;
  }

  function heat() {
    const scope = $("scope").value, q = $("q").value.toLowerCase(), sv = $("show").value, zv = $("zone").value;
    const inds = KSP.indicators().filter(i => scope === "all" || i.kpi);
    let list = byCampus().filter(x => x.kampus.toLowerCase().includes(q) && (!zv || x.zone === zv));
    if (sv === "done") list = list.filter(x => x.row);
    if (sv === "pending") list = list.filter(x => !x.row);
    let h = `<thead><tr><th class="rowh">Kampus</th><th>Status</th>${inds.map(i => `<th title="${R.esc(i.block.title)}">${R.esc(i.label)}<br><small>Sasaran ${i.target !== undefined ? i.target + "%" : "–"}</small></th>`).join("")}<th></th></tr></thead><tbody>`;
    list.forEach(x => {
      const zt = `<div class="zone-tag">${R.esc(x.zone)}</div>`;
      if (!x.row) { h += `<tr class="pending"><th class="rowh">${R.esc(x.kampus)}${zt}</th><td><span class="tag">Belum hantar</span></td>${inds.map(() => "<td></td>").join("")}<td></td></tr>`; return; }
      const subs = allRows.filter(r => r.kampus === x.kampus).reverse();   // terkini dahulu
      subs.forEach((row, k) => {
        const lbl = subs.length > 1 ? `<div class="small muted">${R.esc(row.ref || "")}${row.penyedia ? " · " + R.esc(row.penyedia) : ""}${k === 0 ? " · terkini" : ""}</div>` : "";
        h += `<tr${k > 0 ? ' class="older"' : ""}><th class="rowh">${R.esc(x.kampus)}${lbl}${zt}</th><td><span class="tag ok">Dihantar</span><div class="small muted">${R.esc(row.time || "")}</div></td>` +
          inds.map(i => { const v = ach(i, row), c = R.statusClass(v, i.target); return `<td class="hc ${c}" title="${R.esc(i.label)}: ${stLabel(c)}">${v === null ? "–" : `<span class="ic">${stIcon(c)}</span>${v.toFixed(1)}%`}</td>`; }).join("") +
          `<td><button class="btn tiny" data-view="${R.esc(row.ref)}">Lihat laporan</button><button class="btn tiny del" data-del="${R.esc(row.ref)}" title="Padam hantaran ini">🗑 Padam</button></td></tr>`;
      });
    });
    if (rows.length) h += `<tr class="total"><th class="rowh">Purata semua kampus</th><td></td>` + inds.map(i => { const a = avgOf(i), c = R.statusClass(a, i.target); return `<td class="hc ${c}">${a === null ? "–" : a.toFixed(1) + "%"}</td>`; }).join("") + `<td></td></tr>`;
    $("heat").innerHTML = h + "</tbody>";
  }
  ["q", "scope", "show", "zone"].forEach(id => $(id).addEventListener("input", heat));

  /* ---------- laporan penuh ---------- */
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-view]"); if (!b) return;
    const r = allRows.find(x => x.ref === b.dataset.view); if (!r) return;
    const base = window.KSP; window.KSP = base.forYear(tahun);   // label ikut tahun laporan yang dipilih
    try {
    $("reportBody").innerHTML =
      `<div class="rep-head"><img src="../assets/logo-jtm.png" alt="Jabatan Tenaga Manusia" class="rep-logo"><h1>LAPORAN KAJIAN SEMULA PENGURUSAN (KSP) TAHUN ${tahun}</h1><div class="small muted">Menilai data tahun ${tahun - 1}</div><div>NAMA KAMPUS: <b>${R.esc(r.kampus)}</b></div>
       <div class="small muted">No. rujukan ${R.esc(r.ref || "")} · Dihantar ${R.esc(r.time || "")}</div></div>` +
      KSP.SECTIONS.map(s => R.section(s, r.data, "view")).join("");
    R.refreshCalcs($("reportBody"), r.data);
    } finally { window.KSP = base; }
    $("report").hidden = false; $("app").hidden = true; window.scrollTo(0, 0);
  });
  $("btnBack").onclick = () => { $("report").hidden = true; $("app").hidden = false; };
  $("btnPrint").onclick = () => window.print();

  /* ---------- padam hantaran ---------- */
  function modal(title, body, actions) {
    $("mTitle").textContent = title; $("mBody").innerHTML = body;
    const a = $("mActions"); a.innerHTML = "";
    (actions || [{ label: "Tutup", primary: true }]).forEach(ac => {
      const b = document.createElement("button"); b.type = "button";
      b.className = "btn " + (ac.cls || (ac.primary ? "primary" : "ghost")); b.textContent = ac.label;
      b.onclick = () => { $("modal").hidden = true; ac.fn && ac.fn(); }; a.appendChild(b);
    });
    $("modal").hidden = false;
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-del]"); if (!b) return;
    const r = allRows.find(x => x.ref === b.dataset.del); if (!r) return;
    if (demo) return modal("Mod contoh", "<p>Padam tidak tersedia dalam paparan contoh.</p>");
    modal("Padam hantaran?", `<p>Hantaran <b>${R.esc(r.kampus)}</b> bagi tahun ${tahun} (No. rujukan ${R.esc(r.ref)}) akan dipadam daripada Google Sheet.</p>
      <p class="small muted">Kampus boleh menghantar semula melalui borang selepas ini. Tindakan ini direkodkan dalam helaian Log.</p>`,
      [{ label: "Batal" }, { label: "Ya, padam", cls: "danger-fill", fn: () => doDelete(r) }]);
  });
  function doDelete(r) {
    fetch(C.APPS_SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "delete", key: sessionStorage.getItem("ksp-key"), kampus: r.kampus, ref: r.ref, tahun }) })
      .then(x => x.json()).then(res => {
        if (!res.ok) throw new Error(res.error || "Ralat");
        modal("Dipadam ✓", `<p>Hantaran ${R.esc(r.kampus)} (${R.esc(res.ref)}) telah dipadam.</p>`);
        load(sessionStorage.getItem("ksp-key"));
      }).catch(err => modal("Gagal memadam", `<p>${R.esc(err.message)}</p>`));
  }

  /* ---------- muat turun ---------- */
  function download(name, text, type) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); }
  $("btnCsv").onclick = () => {
    const inds = KSP.indicators();
    const lines = [["Kampus", "Wilayah", "Status", "No Rujukan", "Tarikh Hantar", "Penyedia", "Emel", ...inds.map(i => i.label + " (%)"), "Rumusan SPK"]];
    byCampus().forEach(x => {
      const subs = allRows.filter(r => r.kampus === x.kampus).reverse();
      if (!subs.length) return lines.push([x.kampus, x.zone, "Belum hantar"]);
      subs.forEach((r, k) => lines.push([x.kampus, x.zone, k === 0 ? "Dihantar" : "Hantaran lama", r.ref, r.time, r.penyedia, r.emel, ...inds.map(i => { const v = ach(i, r); return v === null ? "" : v.toFixed(1); }), r.data.rumusan || ""]));
    });
    download(`Ringkasan_KSP_${tahun}.csv`, "﻿" + lines.map(l => l.map(c => `"${String(c === undefined ? "" : c).replace(/"/g, '""')}"`).join(",")).join("\r\n"), "text/csv");
  };
  $("btnJson").onclick = () => download(`Data_KSP_${tahun}.json`, JSON.stringify(allRows.map(({ comp, ...r }) => r), null, 1), "application/json");

  /* ---------- Perkara 6: Peluang Penambahbaikan ---------- */
  const PB_KOSONG = /^\s*(tiada|-+|–|—|nil|n\/?a|tidak berkaitan|tb|none)?\s*\.?\s*$/i;
  const pbRows = () => (KSP.getBlock("peluang") || { rows: [] }).rows;
  $("pbPerkara").innerHTML += pbRows().map((p, i) => `<option value="${i}">${R.esc(p)}</option>`).join("");
  function pbList() {
    const out = [];
    allRows.forEach(r => pbRows().forEach((p, i) => {
      const isu = String(r.data[`peluang.${i}.isu`] || "").trim(), cad = String(r.data[`peluang.${i}.cadangan`] || "").trim();
      if (PB_KOSONG.test(isu) && PB_KOSONG.test(cad)) return;
      out.push({ kampus: r.kampus, ref: r.ref, multi: allRows.filter(z => z.kampus === r.kampus).length > 1, zone: zoneOf(r.kampus), i, perkara: p, isu: PB_KOSONG.test(isu) ? "" : isu, cadangan: PB_KOSONG.test(cad) ? "" : cad });
    }));
    return out.sort((a, b) => a.i - b.i || a.kampus.localeCompare(b.kampus));
  }
  function pbChart() {
    const L = pbList(), labels = pbRows();
    const n = labels.map((_, i) => new Set(L.filter(x => x.i === i).map(x => x.kampus)).size);
    const sel = $("pbPerkara").value;
    chart("chPb", {
      type: "bar",
      data: { labels: labels.map(l => l.replace("Prestasi proses dan keakuran produk dan perkhidmatan", "Proses & keakuran produk").replace("Petunjuk Prestasi Utama (KPI)", "KPI").replace("Pengurusan risiko dan peluang", "Risiko & peluang")),
        datasets: [{ label: "Bil. kampus", data: n, backgroundColor: labels.map((_, i) => sel === "" || String(i) === sel ? COL.s1 : COL.grey), borderRadius: 4, barThickness: 16 }] },
      options: { indexAxis: "y", maintainAspectRatio: false, plugins: { legend: { display: false },
          tooltip: { callbacks: { title: c => labels[c[0].dataIndex], label: c => `${c.raw} kampus` } } },
        scales: { x: axis({ beginAtZero: true, ticks: { precision: 0, padding: 6 } }), y: axis({ grid: { display: false }, ticks: { autoSkip: false, padding: 6 } }) },
        onClick: (e, el) => { if (!el.length) return; const v = String(el[0].index); $("pbPerkara").value = $("pbPerkara").value === v ? "" : v; pbChart(); pbTable(); } }
    });
  }
  function pbTable() {
    const q = $("pbQ").value.toLowerCase(), pv = $("pbPerkara").value;
    const L = pbList().filter(x => (pv === "" || String(x.i) === pv) && (!q || `${x.kampus} ${x.isu} ${x.cadangan}`.toLowerCase().includes(q)));
    $("pbCount").textContent = `· ${L.length} maklum balas daripada ${new Set(L.map(x => x.kampus)).size} kampus`;
    $("pbTbl").innerHTML = `<thead><tr><th>Bil</th><th>Perkara</th><th>Kampus</th><th>Isu</th><th>Cadangan Penambahbaikan</th></tr></thead><tbody>` +
      (L.length ? L.map((x, k) => `<tr><td>${k + 1}</td><td><span class="pk">${R.esc(x.perkara)}</span></td><td class="k">${R.esc(short(x.kampus))}${x.multi ? `<div class="small muted">${R.esc(x.ref)}</div>` : ""}<div class="zone-tag">${R.esc(x.zone)}</div></td><td class="txt">${R.esc(x.isu) || '<span class="muted">–</span>'}</td><td class="txt">${R.esc(x.cadangan) || '<span class="muted">–</span>'}</td></tr>`).join("")
        : `<tr><td colspan="5" class="muted">Tiada maklum balas Perkara 6 bagi pilihan ini.</td></tr>`) + "</tbody>";
  }
  $("pbQ").addEventListener("input", pbTable);
  $("pbPerkara").addEventListener("input", () => { pbChart(); pbTable(); });
  $("btnPbCsv").onclick = () => {
    const lines = [["Bil", "Perkara", "Kampus", "No Rujukan", "Wilayah", "Isu", "Cadangan Penambahbaikan"]].concat(pbList().map((x, k) => [k + 1, x.perkara, x.kampus, x.ref, x.zone, x.isu, x.cadangan]));
    download(`Penambahbaikan_KSP_${tahun}.csv`, "\ufeff" + lines.map(l => l.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\r\n"), "text/csv");
  };

  /* ---------- ID Kampus (untuk diedarkan kepada kampus) ---------- */
  $("btnKod").onclick = async () => {
    if (demo) return modal("ID Kampus", "<p>Tidak tersedia dalam mod contoh.</p>");
    modal("ID Kampus", "<p>Memuatkan…</p>");
    try {
      const res = await fetch(`${C.APPS_SCRIPT_URL}?action=kod&key=${encodeURIComponent(sessionStorage.getItem("ksp-key") || "")}`).then(r => r.json());
      if (!res.ok) throw new Error(res.error);
      const t = res.kod.map(x => `${x.kampus}\t${x.id}`).join("\n");
      modal("ID Kampus", `<p class="small muted">Edarkan ID kepada kampus masing-masing sahaja. Dengan ID ini, draf borang disimpan dalam talian dan boleh disambung di komputer lain. Senarai yang sama ada dalam helaian <b>ID Kampus</b> di Google Sheet.</p>
        <div class="tbl-wrap" style="max-height:52vh;overflow:auto"><table class="tbl"><thead><tr><th>Kampus</th><th>ID Kampus</th></tr></thead><tbody>${res.kod.map(x => `<tr><td>${R.esc(x.kampus)}</td><td><code>${R.esc(x.id)}</code></td></tr>`).join("")}</tbody></table></div>`,
        [{ label: "Salin senarai", fn: () => navigator.clipboard && navigator.clipboard.writeText(t) }, { label: "Tutup", primary: true }]);
    } catch (e) { modal("ID Kampus", `<p>Gagal memuatkan: ${R.esc(e.message || "ralat")}</p>`); }
  };

  /* ---------- data contoh ---------- */
  function sample() {
    let seed = 11; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const ri = (a, b) => Math.round(a + rnd() * (b - a));
    return (C.KAMPUS || []).filter(() => rnd() > .3).map((k, idx) => {
      const d = { "asas.kampus": k, "asas.tahun": KSP.TAHUN, "asas.penyedia": "Pegawai Contoh " + (idx + 1), "asas.emel": "contoh@jtm.gov.my" };
      if (KSP.getBlock("kpi2").type === "fields") { const c = ri(1000, 1500); d["kpi2.kapasiti"] = c; d["kpi2.enrol1"] = Math.round(c * (.55 + rnd() * .2)); d["kpi2.intake2"] = Math.round(c * (.25 + rnd() * .2)); }
      [["kpi1", 300, .82], ["kpi2", 600, .82], ["kpi4", 250, .75], ["kpi5", 60, .5], ["k1", 500, .8], ["k2", 300, .7]].forEach(([id, base, lo]) => ["s1", "s2"].forEach(s => {
        const x = ri(base * .8, base * 1.2); d[`${id}.${s}_x`] = x; d[`${id}.${s}_y`] = Math.min(x, Math.round(x * (lo + rnd() * (1.02 - lo))));
      }));
      ["pp3", "pp4", "pp5", "kpi3", "k5", "k6"].forEach(id => { const x = ri(50, 4000); d[`${id}.a_x`] = x; d[`${id}.a_y`] = Math.round(x * (0.85 + rnd() * 0.2)); });
      d["pp1.pct"] = rnd() > .2 ? 100 : 0; d["pp2.pct"] = rnd() > .15 ? 100 : 0;
      d["kpi6.pct"] = ri(82, 99); d["k3.pct"] = ri(85, 100); d["k4.dicerap"] = ri(14, 20);
      d["jawatan.lulus"] = 120; d["jawatan.isi"] = ri(95, 120); d["kewangan.asal"] = 5000000; d["kewangan.belanja"] = ri(4200000, 5000000);
      for (let r = 0; r < 11; r++) { d[`aduan_kategori.${r}.s_sispaa`] = ri(0, r === 10 ? 6 : 3); d[`aduan_kategori.${r}.s_lain`] = ri(0, 2); if (rnd() > .8) d[`aduan_kategori.${r}.t_sispaa`] = 1; }
      d["audit_dalam.__n"] = 2; d["audit_dalam.0.ofi"] = ri(0, 3); d["audit_dalam.0.ncr"] = ri(0, 2); d["audit_dalam.1.ofi"] = ri(0, 2); d["audit_dalam.1.ncr"] = ri(0, 1);
      d["audit_luar.__n"] = 1; d["audit_luar.0.ofi"] = ri(0, 2); d["audit_luar.0.ncr"] = ri(0, 1);
      if (rnd() > .4) { const i = ri(0, 9); d[`peluang.${i}.isu`] = "Contoh isu bagi " + KSP.getBlock("peluang").rows[i]; d[`peluang.${i}.cadangan`] = "Contoh cadangan penambahbaikan"; }
      d.rumusan = KSP.getBlock("rumusan").options[rnd() > .65 ? 0 : rnd() > .1 ? 1 : 2];
      return { kampus: k, ref: `KSP${KSP.TAHUN}-${String(idx + 1).padStart(3, "0")}`, penyedia: d["asas.penyedia"], emel: d["asas.emel"], time: `${String(ri(1, 3)).padStart(2, "0")}/12/${KSP.TAHUN} ${ri(8, 17)}:${ri(10, 59)}`, data: d };
    });
  }
})();
