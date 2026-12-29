/**
 * BACKEND LAPORAN KSP — Google Apps Script
 * Tampal kod ini dalam: Google Sheet > Extensions > Apps Script
 *
 * Langkah:
 *  1. Pilih fungsi "setup" di atas, tekan Run, benarkan akses.
 *     Kunci Admin akan dipaparkan dalam helaian "Tetapan".
 *  2. Deploy > New deployment > Web app
 *       Execute as : Me
 *       Who has access : Anyone
 *  3. Salin URL Web App (berakhir /exec) ke assets/config.js
 */

const SHEET_DATA = 'Hantaran';   // helaian data ikut tahun: 'Hantaran 2026', 'Hantaran 2027', ...
const SHEET_LOG = 'Log';
const SHEET_SET = 'Tetapan';
const HQ = 'Ibu Pejabat JTM';      // Ibu Pejabat: setiap hantaran disimpan sebagai rekod baharu (tidak menggantikan)
const SHEET_PB = 'Penambahbaikan';   // helaian Perkara 6 ikut tahun: 'Penambahbaikan 2026', ...
const PB_PERKARA = ['Aduan Pelanggan', 'Maklum balas Pelanggan', 'Objektif Kualiti', 'Petunjuk Prestasi Utama (KPI)',
  'Prestasi proses dan keakuran produk dan perkhidmatan', 'Audit dalaman', 'Prestasi pembekal',
  'Kecukupan sumber', 'Pengurusan risiko dan peluang', 'Lain-lain (nyatakan)'];
const PB_HEADERS = ['No Rujukan', 'Kampus', 'Tahun', 'Bil', 'Perkara', 'Isu', 'Cadangan Penambahbaikan', 'Tarikh Hantar'];
const TZ = 'Asia/Kuala_Lumpur';
const CHUNK = 45000;  // had sel Google Sheet ialah 50,000 aksara
const JSON_COLS = 4;

// (Pilihan) e-mel makluman setiap kali kampus menghantar. Biarkan '' untuk tutup.
const NOTIFY_EMAIL = '';

const SUMMARY = [
  ['pp1', 'Piagam Tawaran (%)'], ['pp2', 'Piagam Pengesahan (%)'], ['pp3', 'Piagam Surat KJP (%)'],
  ['pp4', 'Piagam Sijil KJP (%)'], ['pp5', 'Piagam Aduan (%)'],
  ['kpi1', 'KPI1 Pengambilan (%)'], ['kpi2', 'KPI2 Enrolmen (%)'], ['kpi3', 'KPI3 Peserta KJP (%)'],
  ['kpi4', 'KPI4 Kelulusan Sijil (%)'], ['kpi5', 'KPI5 Persijilan Prof (%)'], ['kpi6', 'KPI6 Kebolehpasaran (%)'],
  ['k1', 'SPePL (%)'], ['k2', 'SKPG (%)'], ['k3', 'KeLI (%)'], ['k4', 'IKON (%)'], ['k5', 'Penilaian KJP (%)'], ['k6', 'Pengesanan KJP (%)'],
  ['jawatan', 'Pengisian Jawatan (%)'], ['kewangan', 'Perbelanjaan (%)'], ['rumusan', 'Rumusan SPK']
];
const BASE = ['No Rujukan', 'Kampus', 'Tahun', 'Penyedia', 'Jawatan', 'Emel', 'Telefon', 'Tarikh Hantar', 'Bil Hantaran'];
const HEADERS = BASE.concat(SUMMARY.map(s => s[1])).concat(Array.from({ length: JSON_COLS }, (_, i) => 'DATA_JSON_' + (i + 1)));

/* ---------------- Sediakan helaian & kunci admin ---------------- */
function setup() {
  const ss = SpreadsheetApp.getActive();
  dataSheet(Math.max(2026, new Date().getFullYear()), true);
  let lg = ss.getSheetByName(SHEET_LOG) || ss.insertSheet(SHEET_LOG);
  lg.getRange(1, 1, 1, 6).setValues([['Masa', 'No Rujukan', 'Kampus', 'Tahun', 'Penyedia', 'Emel']]).setFontWeight('bold');
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('ADMIN_KEY');
  if (!key) { key = Utilities.getUuid().split('-').slice(0, 2).join('').toUpperCase(); props.setProperty('ADMIN_KEY', key); }
  let st = ss.getSheetByName(SHEET_SET) || ss.insertSheet(SHEET_SET);
  st.getRange('A1:B3').setValues([
    ['Kunci Admin Dashboard', key],
    ['Nota', 'JANGAN letak kunci ini dalam GitHub. Kongsi hanya dengan urus setia.'],
    ['Tukar kunci', 'Jalankan fungsi tukarKunciAdmin()']
  ]);
  st.getRange('A1:A3').setFontWeight('bold');
  Logger.log('Kunci Admin: ' + key);
}

function tukarKunciAdmin() {
  PropertiesService.getScriptProperties().deleteProperty('ADMIN_KEY');
  setup();
}

/* ---------------- Terima hantaran borang ---------------- */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const body = JSON.parse(e.postData.contents);
    if (body.action === 'delete') return padam(body);
    if (body.action === 'draftLoad') return drafMuat(body);
    if (body.action === 'draftSave') return drafSimpan(body);
    if (body.action !== 'submit') return out({ ok: false, error: 'Tindakan tidak sah' });
    const d = body.data || {};
    const kampus = String(d['asas.kampus'] || '').trim();
    const tahun = Number(d['asas.tahun']);
    if (!kampus || !tahun) return out({ ok: false, error: 'Nama kampus dan tahun wajib diisi' });
    if (!d['asas.penyedia'] || !d['asas.emel']) return out({ ok: false, error: 'Nama penyedia dan e-mel wajib diisi' });

    const json = JSON.stringify(d);
    if (json.length > CHUNK * JSON_COLS) return out({ ok: false, error: 'Data terlalu besar. Sila ringkaskan teks panjang.' });
    const parts = [];
    for (let i = 0; i < JSON_COLS; i++) parts.push(json.substr(i * CHUNK, CHUNK));

    const sh = dataSheet(tahun, true);
    const last = sh.getLastRow();
    const keys = last > 1 ? sh.getRange(2, 2, last - 1, 2).getValues() : [];
    let idx = kampus === HQ ? -1 : keys.findIndex(r => String(r[0]) === kampus && Number(r[1]) === tahun);
    const now = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm');
    const updated = idx >= 0;
    let ref, count = 1, rowNo;
    if (updated) {
      rowNo = idx + 2;
      ref = sh.getRange(rowNo, 1).getValue();
      count = Number(sh.getRange(rowNo, 9).getValue() || 0) + 1;
    } else {
      rowNo = last + 1;
      ref = nextRef(sh, tahun);
    }
    const s = body.summary || {};
    const row = [ref, kampus, tahun, safe(d['asas.penyedia']), safe(d['asas.jawatan']), safe(d['asas.emel']), safe(d['asas.telefon']), now, count]
      .concat(SUMMARY.map(c => (typeof s[c[0]] === 'number' ? s[c[0]] : safe(s[c[0]] || ''))))
      .concat(parts);
    sh.getRange(rowNo, 1, 1, row.length).setNumberFormat('@').setValues([row.map(String)]);
    sh.getRange(rowNo, 10, 1, SUMMARY.length - 1).setNumberFormat('0.0').setValues([SUMMARY.slice(0, -1).map(c => s[c[0]] === '' || s[c[0]] === undefined ? '' : Number(s[c[0]]))]);

    SpreadsheetApp.getActive().getSheetByName(SHEET_LOG).appendRow([now, ref, kampus, tahun, safe(d['asas.penyedia']), safe(d['asas.emel'])]);
    try { pbTulis(tahun, ref, pbBaris(ref, kampus, tahun, d, now)); } catch (err) { }

    if (NOTIFY_EMAIL) {
      try { MailApp.sendEmail(NOTIFY_EMAIL, 'Laporan KSP ' + tahun + ' — ' + kampus, kampus + (updated ? ' mengemas kini' : ' menghantar') + ' laporan KSP.\nNo. rujukan: ' + ref + '\nPenyedia: ' + d['asas.penyedia'] + ' (' + d['asas.emel'] + ')\nMasa: ' + now); } catch (err) { }
    }
    return out({ ok: true, ref: ref, updated: updated, time: now });
  } catch (err) {
    return out({ ok: false, error: 'Ralat pelayan: ' + err.message });
  } finally {
    lock.releaseLock();
  }
}

/* ---------------- No. rujukan unik bagi setiap tahun ---------------- */
function nextRef(sh, tahun) {
  const last = sh.getLastRow();
  const pre = 'KSP' + tahun + '-';
  let max = 0;
  if (last > 1) sh.getRange(2, 1, last - 1, 1).getDisplayValues().forEach(r => {
    const v = String(r[0]);
    if (v.indexOf(pre) === 0) max = Math.max(max, Number(v.slice(pre.length)) || 0);
  });
  const lg = SpreadsheetApp.getActive().getSheetByName(SHEET_LOG);   // elak guna semula nombor yang pernah dipadam
  if (lg && lg.getLastRow() > 1) lg.getRange(2, 2, lg.getLastRow() - 1, 1).getDisplayValues().forEach(r => {
    const v = String(r[0]);
    if (v.indexOf(pre) === 0) max = Math.max(max, Number(v.slice(pre.length)) || 0);
  });
  return pre + ('00' + (max + 1)).slice(-3);
}

/* ---------------- Padam hantaran (Kunci Admin sahaja) ---------------- */
function padam(body) {
  const key = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!key || body.key !== key) return out({ ok: false, error: 'Kunci tidak sah' });
  const kampus = String(body.kampus || ''), tahun = Number(body.tahun);
  const ss = SpreadsheetApp.getActive(), sh = dataSheet(tahun, false);
  if (!sh) return out({ ok: false, error: 'Tiada data bagi tahun ' + tahun });
  const last = sh.getLastRow();
  if (last < 2) return out({ ok: false, error: 'Tiada data' });
  const keys = sh.getRange(2, 1, last - 1, 3).getDisplayValues();
  const idx = body.ref ? keys.findIndex(r => r[0] === String(body.ref) && r[1] === kampus)
                       : keys.findIndex(r => r[1] === kampus && Number(r[2]) === tahun);
  if (idx < 0) return out({ ok: false, error: 'Hantaran tidak dijumpai' });
  const ref = keys[idx][0];
  sh.deleteRow(idx + 2);
  try { pbTulis(tahun, ref, []); } catch (err) { }
  const now = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm');
  ss.getSheetByName(SHEET_LOG).appendRow([now, ref, kampus, tahun, 'DIPADAM oleh urus setia', safe(body.oleh || '')]);
  return out({ ok: true, ref: ref, time: now });
}

/* ---------------- Bekalkan data kepada dashboard ---------------- */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.action === 'ping') return out({ ok: true });
  if (p.action === 'years') return out({ ok: true, years: tahunAda() });
  if (p.action === 'kod') {
    const k = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
    if (!k || p.key !== k) return out({ ok: false, error: 'Kunci tidak sah' });
    return out({ ok: true, kod: senaraiKod() });
  }
  if (p.action !== 'list') return out({ ok: false, error: 'Tindakan tidak sah' });
  const key = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!key || p.key !== key) return out({ ok: false, error: 'Kunci tidak sah' });
  const sh = dataSheet(p.tahun || new Date().getFullYear(), false);
  if (!sh) return out({ ok: true, rows: [] });
  if (!SpreadsheetApp.getActive().getSheetByName(SHEET_PB + ' ' + (p.tahun || new Date().getFullYear()))) {
    try { binaPenambahbaikan(p.tahun || new Date().getFullYear()); } catch (err) { }
  }
  const last = sh.getLastRow();
  if (last < 2) return out({ ok: true, rows: [] });
  const vals = sh.getRange(2, 1, last - 1, HEADERS.length).getDisplayValues();
  const j0 = BASE.length + SUMMARY.length;
  const rows = vals.filter(r => !p.tahun || String(r[2]) === String(p.tahun)).map(r => {
    let data = {};
    try { data = JSON.parse(r.slice(j0, j0 + JSON_COLS).join('')); } catch (err) { }
    return { ref: r[0], kampus: r[1], tahun: r[2], penyedia: r[3], jawatan: r[4], emel: r[5], telefon: r[6], time: r[7], count: r[8], data: data };
  });
  return out({ ok: true, rows: rows });
}

function tahunAda() {
  return SpreadsheetApp.getActive().getSheets().map(s => (s.getName().match(/^Hantaran (\d{4})$/) || [])[1]).filter(Boolean).sort();
}

/* ---------------- Helaian data bagi setiap tahun KSP ---------------- */
function dataSheet(tahun, create) {
  const ss = SpreadsheetApp.getActive();
  const name = SHEET_DATA + ' ' + tahun;
  let sh = ss.getSheetByName(name);
  if (sh) return sh;
  const legacy = ss.getSheetByName(SHEET_DATA);           // helaian lama 'Hantaran' (data KSP 2026)
  if (legacy && String(tahun) === '2026') { legacy.setName(name); return legacy; }
  if (!create) return null;
  sh = ss.insertSheet(name);
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold').setBackground('#12305a').setFontColor('#ffffff');
  sh.setFrozenRows(1); sh.setFrozenColumns(2);
  return sh;
}


/* ---------------- ID Kampus & draf dikongsi ----------------
 * Setiap kampus ada satu ID unik (helaian 'ID Kampus'). Draf disimpan dalam helaian 'Draf'
 * (satu baris bagi setiap kampus + tahun) supaya borang boleh disambung di komputer lain.
 * Simpanan dihantar sebagai perubahan sahaja (set / clear) dan digabung dengan draf sedia ada,
 * jadi isian pegawai lain pada medan berbeza tidak hilang.
 */
const SHEET_KOD = 'ID Kampus';
const SHEET_DRAF = 'Draf';
const KAMPUS_SENARAI = ["Ibu Pejabat JTM", "JMTI (Japan-Malaysia Technical Institute)", "PROTON Institute (Institut Teknologi Automotif Termaju PROTON)", "ADTEC JTM Kampus Batu Pahat", "ADTEC JTM Kampus Bintulu", "ADTEC JTM Kampus Bukit Katil", "ADTEC JTM Kampus Ipoh", "ADTEC JTM Kampus Jerantut", "ADTEC JTM Kampus Jitra", "ADTEC JTM Kampus Kangar", "ADTEC JTM Kampus Kemaman", "ADTEC JTM Kampus Kepala Batas", "ADTEC JTM Kampus Kota Bharu", "ADTEC JTM Kampus Kota Kinabalu", "ADTEC JTM Kampus Kota Samarahan", "ADTEC JTM Kampus Kuala Langat", "ADTEC JTM Kampus Kuala Lumpur", "ADTEC JTM Kampus Kuala Terengganu", "ADTEC JTM Kampus Kuantan", "ADTEC JTM Kampus Kulim", "ADTEC JTM Kampus Labuan", "ADTEC JTM Kampus Marang", "ADTEC JTM Kampus Mersing", "ADTEC JTM Kampus Miri", "ADTEC JTM Kampus Nibong Tebal", "ADTEC JTM Kampus Pasir Gudang", "ADTEC JTM Kampus Pedas", "ADTEC JTM Kampus Perai", "ADTEC JTM Kampus Sandakan", "ADTEC JTM Kampus Selandar", "ADTEC JTM Kampus Serian", "ADTEC JTM Kampus Shah Alam", "ADTEC JTM Kampus Taiping", "ADTEC JTM Kampus Tangkak"];
const ID_HURUF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function janaId() {
  let s = '';
  for (let i = 0; i < 8; i++) s += ID_HURUF.charAt(Math.floor(Math.random() * ID_HURUF.length));
  return s.slice(0, 4) + '-' + s.slice(4);
}

function kodSheet() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(SHEET_KOD);
  if (!sh) {
    sh = ss.insertSheet(SHEET_KOD);
    sh.getRange(1, 1, 1, 2).setValues([['Kampus', 'ID Kampus']]).setFontWeight('bold').setBackground('#12305a').setFontColor('#ffffff');
    sh.setFrozenRows(1); sh.setColumnWidth(1, 380); sh.setColumnWidth(2, 140);
  }
  // tambah ID bagi kampus yang belum ada
  const last = sh.getLastRow();
  const ada = last > 1 ? sh.getRange(2, 1, last - 1, 2).getDisplayValues() : [];
  const nama = ada.map(r => r[0]), guna = new Set(ada.map(r => r[1]));
  const baru = [];
  KAMPUS_SENARAI.forEach(k => {
    if (nama.indexOf(k) >= 0) return;
    let id; do { id = janaId(); } while (guna.has(id));
    guna.add(id); baru.push([k, id]);
  });
  if (baru.length) sh.getRange(sh.getLastRow() + 1, 1, baru.length, 2).setNumberFormat('@').setValues(baru);
  return sh;
}

function senaraiKod() {
  const sh = kodSheet();
  return sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues().map(r => ({ kampus: r[0], id: r[1] }));
}

function kampusDariId(id) {
  id = String(id || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (id.length !== 8) return '';
  const r = senaraiKod().find(x => x.id.replace('-', '') === id);
  return r ? r.kampus : '';
}

function drafSheet() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(SHEET_DRAF);
  if (!sh) {
    sh = ss.insertSheet(SHEET_DRAF);
    const h = ['Kampus', 'Tahun', 'Dikemas kini', 'Pegawai'].concat([1, 2, 3, 4].map(i => 'DATA_JSON_' + i));
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#12305a').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  return sh;
}

function drafCari(sh, kampus, tahun) {
  const last = sh.getLastRow();
  if (last < 2) return { row: -1, data: {}, time: '' };
  const v = sh.getRange(2, 1, last - 1, 4 + JSON_COLS).getDisplayValues();
  const i = v.findIndex(r => r[0] === kampus && Number(r[1]) === Number(tahun));
  if (i < 0) return { row: -1, data: {}, time: '' };
  let data = {};
  try { data = JSON.parse(v[i].slice(4, 4 + JSON_COLS).join('')); } catch (err) { }
  return { row: i + 2, data: data, time: v[i][2] };
}

function drafMuat(body) {
  const kampus = kampusDariId(body.id);
  if (!kampus) return out({ ok: false, error: 'ID Kampus tidak sah. Semak semula ID yang diberikan oleh urus setia.' });
  const tahun = Number(body.tahun);
  const d = drafCari(drafSheet(), kampus, tahun);
  return out({ ok: true, kampus: kampus, tahun: tahun, data: d.data, time: d.time });
}

function drafSimpan(body) {
  const kampus = kampusDariId(body.id);
  if (!kampus) return out({ ok: false, error: 'ID Kampus tidak sah.' });
  const tahun = Number(body.tahun);
  if (!tahun) return out({ ok: false, error: 'Tahun tidak sah.' });
  const sh = drafSheet();
  const cur = drafCari(sh, kampus, tahun);
  const data = cur.data || {};
  const set = body.set || {}, clear = body.clear || [];
  Object.keys(set).forEach(k => { data[k] = String(set[k]).slice(0, 20000); });
  clear.forEach(k => { delete data[k]; });
  data['asas.kampus'] = kampus; data['asas.tahun'] = String(tahun);
  const json = JSON.stringify(data);
  if (json.length > CHUNK * JSON_COLS) return out({ ok: false, error: 'Draf terlalu besar.' });
  const parts = []; for (let i = 0; i < JSON_COLS; i++) parts.push(json.substr(i * CHUNK, CHUNK));
  const now = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm:ss');
  const row = [kampus, tahun, now, safe(data['asas.penyedia'] || '')].concat(parts);
  const r = cur.row > 0 ? cur.row : sh.getLastRow() + 1;
  sh.getRange(r, 1, 1, row.length).setNumberFormat('@').setValues([row.map(String)]);
  return out({ ok: true, kampus: kampus, tahun: tahun, data: data, time: now });
}

/* ---------------- Perkara 6: Peluang Penambahbaikan (helaian berasingan) ---------------- */
const PB_KOSONG = /^\s*(tiada|-+|–|—|nil|n\/?a|tidak berkaitan|tb|none)?\s*\.?\s*$/i;

function pbBaris(ref, kampus, tahun, d, masa) {
  const rows = [];
  PB_PERKARA.forEach((perkara, i) => {
    const isu = String(d['peluang.' + i + '.isu'] || '').trim(), cad = String(d['peluang.' + i + '.cadangan'] || '').trim();
    if (PB_KOSONG.test(isu) && PB_KOSONG.test(cad)) return;
    rows.push([ref, kampus, tahun, i + 1, perkara, safeLong(isu), safeLong(cad), masa]);
  });
  return rows;
}

function pbSheet(tahun) {
  const ss = SpreadsheetApp.getActive(), name = SHEET_PB + ' ' + tahun;
  let sh = ss.getSheetByName(name);
  if (sh) return sh;
  sh = ss.insertSheet(name);
  sh.getRange(1, 1, 1, PB_HEADERS.length).setValues([PB_HEADERS]).setFontWeight('bold').setBackground('#12305a').setFontColor('#ffffff');
  sh.setFrozenRows(1); sh.setColumnWidth(2, 260); sh.setColumnWidth(5, 260); sh.setColumnWidth(6, 380); sh.setColumnWidth(7, 380);
  sh.getRange('F:G').setWrap(true);
  return sh;
}

// Ganti semua baris Perkara 6 bagi satu No Rujukan (hantaran baharu, kemas kini atau padam)
function pbTulis(tahun, ref, rows) {
  const sh = pbSheet(tahun);
  const last = sh.getLastRow();
  if (last > 1) {
    const k = sh.getRange(2, 1, last - 1, 1).getDisplayValues();
    for (let i = k.length - 1; i >= 0; i--) if (k[i][0] === ref) sh.deleteRow(i + 2);
  }
  if (rows.length) {
    const start = sh.getLastRow() + 1;
    sh.getRange(start, 1, rows.length, PB_HEADERS.length).setNumberFormat('@').setValues(rows.map(r => r.map(String)));
    sh.getRange(start, 1, rows.length, PB_HEADERS.length).setVerticalAlignment('top');
  }
}

// Bina semula helaian Perkara 6 daripada semua hantaran sedia ada bagi satu tahun
function binaPenambahbaikan(tahun) {
  tahun = tahun || Math.max(2026, new Date().getFullYear());
  const sh = dataSheet(tahun, false);
  const pb = pbSheet(tahun);
  if (pb.getLastRow() > 1) pb.getRange(2, 1, pb.getLastRow() - 1, PB_HEADERS.length).clearContent();
  if (!sh || sh.getLastRow() < 2) return 0;
  const vals = sh.getRange(2, 1, sh.getLastRow() - 1, HEADERS.length).getDisplayValues();
  const j0 = BASE.length + SUMMARY.length;
  let all = [];
  vals.forEach(r => {
    let d = {};
    try { d = JSON.parse(r.slice(j0, j0 + JSON_COLS).join('')); } catch (err) { return; }
    all = all.concat(pbBaris(r[0], r[1], r[2], d, r[7]));
  });
  if (all.length) {
    pb.getRange(2, 1, all.length, PB_HEADERS.length).setNumberFormat('@').setValues(all.map(x => x.map(String)));
    pb.getRange(2, 1, all.length, PB_HEADERS.length).setVerticalAlignment('top');
  }
  return all.length;
}

// Jalankan sekali secara manual jika perlu: bina semula Perkara 6 bagi semua tahun
function binaSemuaPenambahbaikan() {
  tahunAda().forEach(y => Logger.log('Penambahbaikan ' + y + ': ' + binaPenambahbaikan(y) + ' baris'));
}

function safeLong(v) {
  v = String(v === undefined || v === null ? '' : v).slice(0, 5000);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// Halang formula disuntik ke dalam sel (=, +, -, @)
function safe(v) {
  v = String(v === undefined || v === null ? '' : v).slice(0, 500);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}
