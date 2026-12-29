(function () {
  const C = window.KSP_CONFIG, R = window.KSPRender;
  const BASE = window.KSP;
  let year = BASE.TAHUN;
  const keyOf = y => `ksp-draf-${y}`;
  const form = document.getElementById("form");
  const secWrap = document.getElementById("sections");
  const connected = C.APPS_SCRIPT_URL && /^https:\/\/script\.google\.com\//.test(C.APPS_SCRIPT_URL);

  function setYear(y) {
    year = Number(y);
    window.KSP = BASE.forYear(year);   // label borang ikut tahun KSP dipilih
    const yr = document.getElementById("yr"); if (yr) yr.textContent = year;
    document.getElementById("yrK").textContent = year;
    document.getElementById("yrD").textContent = year - 1;
  }
  setYear(year);
  document.getElementById("demo").hidden = connected;
  document.getElementById("contact").innerHTML =
    `<div class="side-title">Pertanyaan</div><div>${R.esc(C.HUBUNGI_NAMA || "")}</div>` +
    (C.HUBUNGI_EMEL ? `<div><a href="mailto:${R.esc(C.HUBUNGI_EMEL)}">${R.esc(C.HUBUNGI_EMEL)}</a></div>` : "") +
    (C.HUBUNGI_TELEFON ? `<div><a href="tel:${R.esc(C.HUBUNGI_TELEFON.replace(/\s/g, ""))}">${R.esc(C.HUBUNGI_TELEFON)}</a></div>` : "");

  /* ---------- simpan & muat data ---------- */
  function store(y) { try { return JSON.parse(localStorage.getItem(keyOf(y || year)) || "{}"); } catch (e) { return {}; } }
  function persist(d) { try { localStorage.setItem(keyOf(year), JSON.stringify(d)); return true; } catch (e) { return false; } }

  function collect() {
    const d = {};
    form.querySelectorAll("[name]").forEach(el => {
      if (el.type === "radio") { if (el.checked) d[el.name] = el.value; return; }
      if (el.value !== "") d[el.name] = el.value;
    });
    return d;
  }

  function render(data) {
    secWrap.innerHTML = KSP.SECTIONS.map(s => R.section(s, data, "edit")).join("");
    document.getElementById("nav").innerHTML = KSP.SECTIONS.map(s => (s.group ? `<li class="nav-grp">${R.esc(s.group)}${s.group === "Bahagian A" ? " · Perkara 1–2" : " · Perkara 3–7"}</li>` : "") +
      `<li><a href="#sec-${s.id}" data-sec="${s.id}"><span>${R.esc(s.short)}</span><i data-prog="${s.id}"></i></a></li>`).join("");
    update();
  }

  function progress(data) {
    KSP.SECTIONS.forEach(s => {
      const el = document.getElementById("sec-" + s.id);
      const inputs = [...el.querySelectorAll("[name]")].filter(i => i.type !== "hidden" && !i.readOnly);
      const names = [...new Set(inputs.map(i => i.name))];
      const filled = names.filter(n => data[n] !== undefined && data[n] !== "").length;
      const p = document.querySelector(`[data-prog="${s.id}"]`);
      p.textContent = `${filled}/${names.length}`;
      p.className = filled === 0 ? "" : filled >= names.length ? "full" : "part";
    });
  }

  let timer;
  function update() {
    const d = collect();
    R.refreshCalcs(form, d);
    progress(d);
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (persist(d) && !ID) document.getElementById("saveState").textContent = "Draf disimpan " + jam();
      if (ID) jadualSync();
    }, 600);
  }
  const jam = () => new Date().toLocaleTimeString("ms-MY", { hour: "2-digit", minute: "2-digit" });

  form.addEventListener("input", update);
  form.addEventListener("change", e => {
    if (e.target.name === "asas.tahun" && Number(e.target.value) !== year) {
      const cur = collect(); delete cur["asas.tahun"];
      persist(Object.assign(cur, { "asas.tahun": String(year) }));      // simpan draf tahun lama
      setYear(e.target.value);
      const next = store(year);
      // bawa maklumat asas (kampus, pegawai) ke tahun baharu jika draf tahun itu kosong
      ["asas.kampus", "asas.penyedia", "asas.jawatan", "asas.emel", "asas.telefon"].forEach(k => { if (!next[k] && cur[k]) next[k] = cur[k]; });
      next["asas.tahun"] = String(year);
      render(next);
      document.querySelectorAll(".sec").forEach(s => io.observe(s));
      if (ID) muatDalamTalian(false);
      return;
    }
    update();
  });

  // tambah / padam baris jadual dinamik
  form.addEventListener("click", e => {
    const add = e.target.closest("[data-add]"), del = e.target.closest("[data-del]");
    if (!add && !del) return;
    const d = collect();
    const id = (add || del).dataset.add || del.dataset.del;
    const b = KSP.getBlock(id);
    let n = Number(d[`${id}.__n`]) || 0;
    if (add) n++;
    else {
      const r = Number(del.dataset.row);
      for (let i = r; i < n - 1; i++) b.cols.forEach(c => {
        const nx = d[`${id}.${i + 1}.${c.id}`];
        if (nx === undefined) delete d[`${id}.${i}.${c.id}`]; else d[`${id}.${i}.${c.id}`] = nx;
      });
      b.cols.forEach(c => delete d[`${id}.${n - 1}.${c.id}`]);
      n = Math.max(n - 1, b.minRows || 1);
    }
    d[`${id}.__n`] = String(n);
    document.getElementById("blk-" + id).outerHTML = R.block(b, d, "edit");
    update();
  });

  // sorot bahagian aktif dalam menu
  const io = new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting) document.querySelectorAll("#nav a").forEach(a => a.classList.toggle("on", a.dataset.sec === en.target.id.slice(4)));
  }), { rootMargin: "-30% 0px -60% 0px" });

  render(Object.assign(store(), { "asas.tahun": String(year) }));
  document.querySelectorAll(".sec").forEach(s => io.observe(s));

  /* ---------- ID Kampus: draf dalam talian (boleh disambung di komputer lain) ---------- */
  const ID_KEY = "ksp-id-kampus";
  let ID = "", KAMPUS_ID = "", snap = {}, syncT = null, syncing = false, lagi = false;
  const snapKey = y => `ksp-snap-${y}`;
  const muatSnap = () => { try { return JSON.parse(localStorage.getItem(snapKey(year)) || "null"); } catch (e) { return null; } };
  const simpanSnap = d => { try { localStorage.setItem(snapKey(year), JSON.stringify(d)); } catch (e) { } };
  const stat = t => { document.getElementById("saveState").textContent = t; };
  async function api(body) {
    const r = await fetch(C.APPS_SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) });
    return r.json();
  }
  function beza(cur, base) {
    const set = {}, clear = [];
    Object.keys(cur).forEach(k => { if (cur[k] !== base[k]) set[k] = cur[k]; });
    Object.keys(base).forEach(k => { if (!(k in cur)) clear.push(k); });
    return { set, clear, kosong: !Object.keys(set).length && !clear.length };
  }
  function kunciKampus() {
    const el = form.querySelector('[name="asas.kampus"]');
    if (!el) return;
    if (ID) { el.value = KAMPUS_ID; el.disabled = true; el.title = "Ditetapkan oleh ID Kampus"; } else { el.disabled = false; el.title = ""; }
  }
  function papar(d) {
    const y = window.scrollY;
    render(d); kunciKampus(); document.querySelectorAll(".sec").forEach(s => io.observe(s));
    window.scrollTo(0, y);
  }
  // masukkan perubahan pegawai lain ke dalam borang tanpa mengganggu medan yang sedang diubah di sini
  function gabungJauh(serverD, rujukan) {
    const cur = collect();
    const kunci = new Set([...Object.keys(serverD), ...Object.keys(rujukan)]);
    const ubah = [...kunci].filter(k => serverD[k] !== rujukan[k] && cur[k] === rujukan[k]);
    if (!ubah.length) return;
    const d = Object.assign({}, cur);
    ubah.forEach(k => { if (serverD[k] === undefined) delete d[k]; else d[k] = serverD[k]; });
    const perluRender = ubah.some(k => /\.__n$/.test(k) || !form.querySelector(`[name="${CSS.escape(k)}"]`));
    if (perluRender) papar(d);
    else ubah.forEach(k => form.querySelectorAll(`[name="${CSS.escape(k)}"]`).forEach(el => {
      if (el.type === "radio") el.checked = el.value === d[k]; else el.value = d[k] === undefined ? "" : d[k];
    }));
    persist(collect()); R.refreshCalcs(form, collect()); progress(collect());
  }
  function jadualSync(ms) { clearTimeout(syncT); syncT = setTimeout(sync, ms || 2500); }
  async function sync() {
    if (!ID) return;
    if (syncing) { lagi = true; return; }
    const sent = collect();
    const b = beza(sent, snap);
    if (b.kosong) { stat("Disimpan dalam talian " + jam()); return; }
    syncing = true; stat("Menyimpan dalam talian…");
    try {
      const res = await api({ action: "draftSave", id: ID, tahun: year, set: b.set, clear: b.clear });
      if (!res.ok) throw new Error(res.error || "Gagal");
      gabungJauh(res.data, sent);
      snap = res.data; simpanSnap(snap);
      stat("Disimpan dalam talian " + jam());
    } catch (e) {
      stat("Tiada sambungan — draf disimpan dalam pelayar, akan cuba semula");
      jadualSync(15000);
    } finally {
      syncing = false;
      if (lagi) { lagi = false; jadualSync(500); }
    }
  }
  // muat draf dalam talian bagi tahun semasa dan gabungkan dengan isian yang belum sempat disimpan
  async function muatDalamTalian(baru) {
    stat("Memuatkan draf dalam talian…");
    let res;
    try { res = await api({ action: "draftLoad", id: ID, tahun: year }); }
    catch (e) { stat("Tiada sambungan — guna draf dalam pelayar"); kunciKampus(); return false; }
    if (!res.ok) { stat(""); return res; }
    KAMPUS_ID = res.kampus;
    const S = res.data || {}, L = collect(), base = baru ? null : muatSnap();
    let merged;
    if (base) {                       // gunakan draf pelayan + perubahan tempatan yang belum dihantar
      const b = beza(L, base); merged = Object.assign({}, S, b.set); b.clear.forEach(k => delete merged[k]);
    } else {                          // kali pertama di komputer ini: draf pelayan diutamakan, medan kosong diisi daripada pelayar
      merged = Object.assign({}, L, S);
      if (L["asas.kampus"] && L["asas.kampus"] !== res.kampus && Object.keys(S).length) merged = Object.assign({}, S);
    }
    merged["asas.kampus"] = res.kampus; merged["asas.tahun"] = String(year);
    snap = S; simpanSnap(S); persist(merged); papar(merged);
    paparId(); jadualSync(300);
    return res;
  }
  function paparId() {
    document.getElementById("idOff").hidden = !!ID;
    document.getElementById("idOn").hidden = !ID;
    if (ID) { document.getElementById("idKampus").textContent = KAMPUS_ID; document.getElementById("idShow").textContent = ID; }
  }
  document.getElementById("idGo").onclick = async () => {
    const v = document.getElementById("idIn").value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const err = document.getElementById("idErr"); err.textContent = "";
    if (v.length !== 8) { err.textContent = "ID Kampus mengandungi 8 aksara, contoh: AB2C-DE3F."; return; }
    if (!connected) { err.textContent = "Borang belum disambung ke pelayan."; return; }
    const id = v.slice(0, 4) + "-" + v.slice(4);
    const btn = document.getElementById("idGo"); btn.disabled = true; btn.textContent = "Menyemak…";
    const prev = ID; ID = id;
    const res = await muatDalamTalian(true);
    btn.disabled = false; btn.textContent = "Sambung";
    if (!res || !res.ok) { ID = prev; err.textContent = (res && res.error) || "Tiada sambungan internet. Cuba lagi."; kunciKampus(); return; }
    localStorage.setItem(ID_KEY, ID);
  };
  document.getElementById("idIn").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); document.getElementById("idGo").click(); } });
  document.getElementById("idOut").onclick = () => modal("Tukar ID Kampus?", "<p>Borang di komputer ini akan berhenti menyimpan draf dalam talian. Draf yang sudah disimpan dalam talian tidak terjejas dan boleh dibuka semula dengan ID yang sama.</p>",
    [{ label: "Batal" }, { label: "Ya, tukar", primary: true, fn: () => { ID = ""; KAMPUS_ID = ""; localStorage.removeItem(ID_KEY); paparId(); kunciKampus(); stat(""); } }]);
  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState !== "visible" || !ID || syncing) return;
    try { const res = await api({ action: "draftLoad", id: ID, tahun: year }); if (res.ok) { gabungJauh(res.data || {}, snap); snap = res.data || {}; simpanSnap(snap); } } catch (e) { }
  });
  // butang Simpan: simpan sekarang ke pelayan supaya boleh disambung di komputer lain
  document.getElementById("btnSimpan").onclick = async () => {
    const d = collect(); persist(d);
    if (!ID) {
      return modal("Masukkan ID Kampus dahulu", "<p>Draf sudah disimpan dalam pelayar ini. Untuk menyambung di komputer lain, masukkan <b>ID Kampus</b> di bahagian atas borang dan tekan <b>Sambung</b>. Draf akan disimpan dalam talian.</p><p class='small muted'>ID Kampus diberikan oleh urus setia.</p>",
        [{ label: "Tutup" }, { label: "Masukkan ID", primary: true, fn: () => { const i = document.getElementById("idIn"); window.scrollTo({ top: i.getBoundingClientRect().top + window.scrollY - 140, behavior: "smooth" }); setTimeout(() => i.focus(), 400); } }]);
    }
    const btn = document.getElementById("btnSimpan"); btn.disabled = true; btn.textContent = "Menyimpan…";
    clearTimeout(syncT);
    for (let i = 0; i < 20 && syncing; i++) await new Promise(r => setTimeout(r, 300));
    await sync();
    btn.disabled = false; btn.textContent = "💾 Simpan";
    const ok = /^Disimpan dalam talian/.test(document.getElementById("saveState").textContent);
    modal(ok ? "Draf disimpan" : "Belum disimpan dalam talian",
      ok ? `<p>Draf <b>${R.esc(KAMPUS_ID)}</b> (KSP ${year}) sudah disimpan dalam talian.</p><p>Untuk menyambung di komputer lain, buka borang dan masukkan ID Kampus <b>${R.esc(ID)}</b>.</p>`
         : "<p>Tiada sambungan internet. Draf masih selamat dalam pelayar ini dan akan disimpan dalam talian secara automatik apabila sambungan pulih.</p>");
  };
  if (connected && localStorage.getItem(ID_KEY)) { ID = localStorage.getItem(ID_KEY); paparId(); muatDalamTalian(false); }

  /* ---------- modal ---------- */
  function modal(title, body, actions) {
    const m = document.getElementById("modal");
    document.getElementById("mTitle").textContent = title;
    document.getElementById("mBody").innerHTML = body;
    const a = document.getElementById("mActions");
    a.innerHTML = "";
    (actions || [{ label: "Tutup", primary: true }]).forEach(ac => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "btn " + (ac.primary ? "primary" : "ghost");
      b.textContent = ac.label;
      b.onclick = () => { m.hidden = true; ac.fn && ac.fn(); };
      a.appendChild(b);
    });
    m.hidden = false;
  }

  /* ---------- butang sisi ---------- */
  (document.getElementById("btnDraft") || {}).onclick = () => { persist(collect()); modal("Draf disimpan", "<p>Draf disimpan dalam pelayar ini. Untuk sambung di komputer lain, gunakan <b>Muat turun salinan</b>.</p>"); };
  (document.getElementById("btnClear") || {}).onclick = () => modal("Kosongkan borang?", "<p>Semua isian dalam pelayar ini akan dipadam. Hantaran yang sudah dihantar tidak terjejas.</p>",
    [{ label: "Batal" }, { label: "Ya, kosongkan", primary: true, fn: () => { localStorage.removeItem(keyOf(year)); render({ "asas.tahun": String(year) }); } }]);
  (document.getElementById("btnExport") || {}).onclick = () => {
    const d = collect();
    const blob = new Blob([JSON.stringify({ ksp: year, data: d }, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `KSP_${year}_${(d["asas.kampus"] || "draf").replace(/[^\w]+/g, "_")}.json`;
    a.click();
  };
  (document.getElementById("fileImport") || {}).onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    f.text().then(t => {
      const j = JSON.parse(t);
      const dd = j.data || {};
      if (dd["asas.tahun"] && document.querySelector(`[name="asas.tahun"] option[value="${dd["asas.tahun"]}"]`)) setYear(dd["asas.tahun"]);
      dd["asas.tahun"] = String(year);
      render(dd); persist(collect());
      modal("Salinan dibuka", "<p>Isian daripada fail telah dimuatkan.</p>");
    }).catch(() => modal("Ralat", "<p>Fail tidak sah.</p>"));
    e.target.value = "";
  };

  /* ---------- hantar ---------- */
  function summary(d) {
    const comp = KSP.computeAll(d), s = {};
    KSP.indicators().forEach(i => { const v = KSP.achievement(i.block, d, comp); s[i.id] = v === null ? "" : Math.round(v * 10) / 10; });
    s.rumusan = d.rumusan || "";
    return s;
  }

  form.addEventListener("submit", e => {
    e.preventDefault();
    const d = collect();
    const miss = [...form.querySelectorAll("[required]")].filter(el => !el.value);
    const bad = [...form.querySelectorAll("input,select,textarea")].filter(el => !el.checkValidity());
    if (miss.length || bad.length) {
      const el = miss[0] || bad[0];
      el.scrollIntoView({ behavior: "smooth", block: "center" }); el.focus();
      el.classList.add("err"); setTimeout(() => el.classList.remove("err"), 2500);
      return modal("Borang belum lengkap", miss.length
        ? "<p>Sila isi semua medan wajib (<b class='req'>*</b>) di bahagian Maklumat Asas.</p>"
        : "<p>Terdapat nilai yang tidak sah (contoh: peratus melebihi 100 atau e-mel tidak betul).</p>");
    }
    if (!connected) return modal("Mod demo", "<p>URL Web App belum ditetapkan dalam <code>assets/config.js</code>. Data tidak dihantar.</p>");
    modal("Hantar laporan?", `<p>Anda akan menghantar Laporan KSP ${year} (data tahun ${year - 1}) bagi <b>${R.esc(d["asas.kampus"])}</b>.</p><p class="small muted">${d["asas.kampus"] === "Ibu Pejabat JTM" ? "Hantaran Ibu Pejabat disimpan sebagai laporan berasingan. Laporan yang dihantar sebelum ini tidak dipadam." : "Jika kampus ini sudah menghantar, hantaran baharu akan menggantikan yang lama."}</p>`,
      [{ label: "Batal" }, { label: "Hantar", primary: true, fn: () => send(d) }]);
  });

  function send(d) {
    const btn = document.getElementById("btnSubmit");
    btn.disabled = true; btn.textContent = "Menghantar…";
    fetch(C.APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "submit", data: d, summary: summary(d) })
    }).then(r => r.json()).then(res => {
      if (!res.ok) throw new Error(res.error || "Ralat pelayan");
      persist(d);
      modal("Laporan berjaya dihantar ✓",
        `<p>Terima kasih. Laporan KSP <b>${R.esc(d["asas.kampus"])}</b> telah ${res.updated ? "dikemas kini" : "diterima"}.</p>
         <p>No. rujukan: <b>${R.esc(res.ref)}</b><br><span class="small muted">${R.esc(res.time || "")}</span></p>`);
    }).catch(err => modal("Penghantaran gagal",
      `<p>${R.esc(err.message)}</p><p class="small">Draf anda masih selamat dalam pelayar ini. Cuba lagi atau hubungi ${R.esc(C.HUBUNGI_EMEL || "urus setia")}.</p>`))
      .finally(() => { btn.disabled = false; btn.textContent = "Hantar Laporan"; });
  }
})();
