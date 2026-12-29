/* Paparan borang (mod 'edit') dan laporan baca sahaja (mod 'view') */
(function () {
  const esc = s => String(s === null || s === undefined ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  function fmt(v, unit) {
    if (v === null || v === undefined || v === "" || (typeof v === "number" && !isFinite(v))) return "–";
    if (typeof v === "number") {
      const s = unit === "%" ? v.toFixed(1) : (Number.isInteger(v) ? v.toLocaleString("ms-MY") : v.toLocaleString("ms-MY", { maximumFractionDigits: 2 }));
      return unit === "%" ? s + "%" : s;
    }
    return v;
  }

  function statusClass(v, target) {
    if (v === null || v === undefined || target === undefined) return "st-none";
    if (v >= target) return "st-ok";
    if (v >= target * 0.9) return "st-warn";
    return "st-bad";
  }

  function input(path, f, data, mode) {
    const val = data[path] !== undefined ? data[path] : (f.value !== undefined ? f.value : "");
    if (f.kind === "calc") return `<output class="calc" data-calc="${path}" data-unit="${f.unit || ""}">–</output>`;
    if (mode === "view") {
      const shown = f.kind === "number" && val !== "" && !f.readonly ? fmt(KSP.num(val), f.unit) : esc(val);
      return `<span class="val ${f.kind === "textarea" ? "val-long" : ""}">${shown === "" ? '<span class="muted">–</span>' : shown}</span>`;
    }
    const req = f.required ? "required" : "";
    const ro = f.readonly ? "readonly" : "";
    if (f.kind === "textarea")
      return `<textarea name="${path}" rows="${f.rows || 2}" ${req}>${esc(val)}</textarea>`;
    if (f.kind === "select")
      return `<select name="${path}">${f.options.map(o => `<option ${o === val ? "selected" : ""} value="${esc(o)}">${esc(o || "— pilih —")}</option>`).join("")}</select>`;
    if (f.kind === "year") {
      const C = window.KSP_CONFIG, now = C.TAHUN, start = C.TAHUN_MULA || 2026, end = Math.max(C.TAHUN_AKHIR || now, now);
      const ys = []; for (let y = start; y <= end; y++) ys.push(y);
      return `<select name="${path}" ${req}>${ys.map(y => `<option value="${y}" ${String(y) === String(val) ? "selected" : ""}>KSP ${y} (data tahun ${y - 1})${y === now ? " — semasa" : y < now ? " — hantaran lewat" : ""}</option>`).join("")}</select>`;
    }
    if (f.kind === "campus") {
      const list = (window.KSP_CONFIG.KAMPUS || []);
      return `<select name="${path}" ${req}><option value="">— pilih kampus —</option>${list.map(o => `<option ${o === val ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
    }
    if (f.kind === "number")
      return `<input type="number" inputmode="decimal" step="${f.step || "any"}" min="0" ${f.max ? `max="${f.max}"` : ""} name="${path}" value="${esc(val)}" ${req} ${ro}>`;
    const type = f.kind === "email" ? "email" : f.kind === "tel" ? "tel" : "text";
    return `<input type="${type}" name="${path}" value="${esc(val)}" ${f.short ? 'class="short" placeholder="% / TB"' : ""} ${req} ${ro}>`;
  }

  function head(b) {
    let h = "";
    if (b.title) h += `<h3>${esc(b.title)}${b.target !== undefined ? ` <span class="chip" data-ach="${b.id}" data-target="${b.target}">Sasaran ${b.target}%</span>` : ""}${b.pic ? ` <span class="pic">PIC: ${esc(b.pic)}</span>` : ""}</h3>`;
    if (b.note) h += `<p class="note">${esc(b.note)}</p>`;
    return h;
  }

  function block(b, data, mode) {
    let h = `<div class="block" id="blk-${b.id}">` + head(b);
    if (b.type === "fields") {
      h += `<div class="fields${b.cls ? " " + b.cls : ""}">` + b.fields.map(f => {
        const path = `${b.id}.${f.id}`;
        const wide = f.kind === "textarea" ? "span2" : "";
        return `<label class="fld ${wide}"${f.hideEmpty ? ` data-hideempty="${path}"` : ""}><span>${esc(f.label)}${f.required ? ' <b class="req">*</b>' : ""}${f.unit && f.kind !== "calc" ? ` (${f.unit})` : ""}</span>${input(path, f, data, mode)}</label>`;
      }).join("") + `</div>`;
    } else if (b.type === "ratio") {
      const multi = b.parts.length > 1 || b.parts[0].label;
      h += `<div class="tbl-wrap"><table class="tbl ratio"><thead><tr>${multi ? "<th>Tempoh / Perkara</th>" : ""}<th>${esc(b.parts[0].x)}</th><th>${esc(b.parts[0].y)}</th>${b.direct ? "<th>atau Peratus terus (%)</th>" : ""}<th>Peratus</th></tr></thead><tbody>`;
      b.parts.forEach(p => {
        const fx = { kind: "number" }, fy = { kind: "number" };
        h += `<tr>${multi ? `<th class="rowh">${esc(p.label || "")}${p.list ? `<div class="sub">${input(`${b.id}.${p.k}_list`, { kind: "text" }, data, mode).replace("<input", `<input placeholder="${esc(p.list)}"`)}</div>` : ""}</th>` : ""}
          <td>${input(`${b.id}.${p.k}_x`, fx, data, mode)}</td><td>${input(`${b.id}.${p.k}_y`, fy, data, mode)}</td>${b.direct ? `<td>${input(`${b.id}.${p.k}_pd`, { kind: "number" }, data, mode)}</td>` : ""}
          <td><output class="calc" data-calc="${b.id}.${p.k}_pct" data-unit="%">–</output></td></tr>`;
      });
      if (b.total) h += `<tr class="total"><th class="rowh">Peratus Pencapaian Tahunan<br><small>${esc(b.formula || "((Y1+Y2)/(X1+X2)) × 100%")}</small></th><td></td><td></td>${b.direct ? `<td>${input(`${b.id}.total_pd`, { kind: "number" }, data, mode)}</td>` : ""}<td><output class="calc" data-calc="${b.id}.total_pct" data-unit="%">–</output></td></tr>`;
      h += `</tbody></table></div>`;
      if (b.extras) h += `<div class="fields">` + b.extras.map(f => `<label class="fld ${f.kind === "textarea" ? "span2" : ""}"><span>${esc(f.label)}${f.unit ? ` (${f.unit})` : ""}</span>${input(`${b.id}.${f.id}`, f, data, mode)}</label>`).join("") + `</div>`;
    } else if (b.type === "grid" || b.type === "dyn") {
      const n = b.type === "grid" ? b.rows.length : Math.max(Number(data[`${b.id}.__n`]) || 0, mode === "edit" ? (b.minRows || 1) : 0);
      if (b.type === "dyn" && mode === "view" && n === 0) return h + `<p class="muted">Tiada rekod.</p></div>`;
      h += `<div class="tbl-wrap ${b.wide ? "wide" : ""}"><table class="tbl grid"><thead>`;
      if (b.groups) h += `<tr><th rowspan="2" class="rowh">${esc(b.rowHead)}</th>${b.groups.map(g => `<th colspan="${g.span}" class="grp">${esc(g.label)}</th>`).join("")}</tr><tr>${b.cols.map(c => `<th>${esc(c.label)}</th>`).join("")}</tr>`;
      else h += `<tr>${b.numbered ? '<th class="bil">Bil</th>' : ""}<th class="rowh">${b.type === "dyn" ? "Bil" : esc(b.rowHead)}</th>${b.info ? b.info.cols.map(c => `<th class="info">${esc(c)}</th>`).join("") : ""}${b.cols.map(c => `<th>${esc(c.label)}</th>`).join("")}${b.type === "dyn" && mode === "edit" ? "<th></th>" : ""}</tr>`;
      h += `</thead><tbody>`;
      for (let r = 0; r < n; r++) {
        h += `<tr>${b.numbered ? `<td class="bil">${r + 1}</td>` : ""}<th class="rowh">${b.type === "grid" ? esc(b.rows[r]) : r + 1}</th>` +
          (b.info ? b.info.rows[r].map(t => `<td class="info">${esc(t)}</td>`).join("") : "") +
          b.cols.map(c => `<td class="${c.kind === "textarea" || c.id === "ulasan" || c.id === "catatan" || c.id === "tindakan" ? "td-wide" : ""}">${input(`${b.id}.${r}.${c.id}`, c, data, mode)}</td>`).join("") +
          (b.type === "dyn" && mode === "edit" ? `<td><button type="button" class="btn-x" data-del="${b.id}" data-row="${r}" title="Padam baris">✕</button></td>` : "") + `</tr>`;
      }
      if (b.sum) h += `<tr class="total">${b.numbered ? "<td></td>" : ""}<th class="rowh">Jumlah</th>${b.info ? b.info.cols.map(() => "<td></td>").join("") : ""}${b.cols.map(c => `<td>${b.sum.includes(c.id) ? `<output class="calc" data-calc="${b.id}.sum.${c.id}">–</output>` : ""}</td>`).join("")}${b.type === "dyn" && mode === "edit" ? "<td></td>" : ""}</tr>`;
      h += `</tbody></table></div>`;
      if (b.type === "dyn" && mode === "edit") h += `<input type="hidden" name="${b.id}.__n" value="${n}"><button type="button" class="btn-add" data-add="${b.id}">+ Tambah baris</button>`;
      if (b.type === "dyn" && mode === "view") h += `<input type="hidden" value="${n}">`;
    } else if (b.type === "radio") {
      const val = data[b.id] || "";
      h += `<div class="radios">` + b.options.map(o => mode === "edit"
        ? `<label class="radio"><input type="radio" name="${b.id}" value="${esc(o)}" ${o === val ? "checked" : ""}> ${esc(o)}</label>`
        : `<div class="radio ${o === val ? "on" : ""}">${o === val ? "☑" : "☐"} ${esc(o)}</div>`).join("") + `</div>`;
    }
    return h + `</div>`;
  }

  function section(s, data, mode) {
    const grp = s.groupTitle ? `<div class="grp-banner">${esc(s.groupTitle)}</div>` : "";
    const h2 = s.title ? `<h2>${esc(s.title)}${s.pic ? ` <span class="pic">PIC: ${esc(s.pic)}</span>` : ""}</h2>` : "";
    return grp + `<section class="sec${s.title ? "" : " notitle"}" id="sec-${s.id}">${h2}${s.blocks.map(b => block(b, data, mode)).join("")}</section>`;
  }

  function refreshCalcs(root, data) {
    const comp = KSP.computeAll(data);
    root.querySelectorAll("output[data-calc]").forEach(o => {
      const v = comp[o.dataset.calc];
      o.textContent = fmt(v === undefined ? null : v, o.dataset.unit);
    });
    root.querySelectorAll("[data-hideempty]").forEach(l => { const v = comp[l.dataset.hideempty]; l.hidden = v === null || v === undefined; });
    root.querySelectorAll("[data-ach]").forEach(c => {
      const b = KSP.getBlock(c.dataset.ach);
      const v = KSP.achievement(b, data, comp);
      const t = Number(c.dataset.target);
      c.className = "chip " + statusClass(v, t);
      c.textContent = v === null || v === undefined ? `Sasaran ${t}%` : `${v.toFixed(1)}% / sasaran ${t}%`;
    });
    return comp;
  }

  window.KSPRender = { section, block, refreshCalcs, fmt, statusClass, esc };
})();
