/* =========================================================
   SKEMA BORANG LAPORAN KAJIAN SEMULA PENGURUSAN (KSP)
   Berdasarkan templat "Laporan_KSP_INDUK_JTM.xlsx"
   (helaian KAMPUS ADTEC JTM). Data disimpan sebagai
   peta rata { "blok.medan": nilai }.
   ========================================================= */
(function () {
  const CFG_Y = (window.KSP_CONFIG && window.KSP_CONFIG.TAHUN) || 2026;
  const cache = {};

  // Bina skema bagi tahun KSP tertentu (label tahun berbeza; struktur & ID medan sama)
  function build(Y) {
  if (cache[Y]) return cache[Y];
  const D = Y - 1;   // KSP tahun Y menilai data tahun Y-1
  const D1 = Y - 2;  // sesi/kohort setahun sebelum itu

  const KLUSTER = ["ICT", "Sivil", "Kimpalan", "Elektronik", "Pembuatan", "Percetakan",
    "Pengangkutan", "Automasi & Instrumen", "Pengeluaran Produk", "Pengajian Umum",
    "Perkhidmatan Kejuruteraan", "Penyelenggaraan Elektrik"];

  const RISIKO = [
    "Industri tidak berpuashati terhadap prestasi pelajar ADTEC JTM",
    "Kurikulum yang tidak menepati keperluan industri",
    "Pelajar gagal dipersijilkan",
    "Tadbir Urus yang tidak cekap",
    "Enrolmen pelajar tidak mencapai sasaran",
    "Tenaga pengajar yang tidak kompeten",
    "Peratus kebolehpasaran graduan tidak mencapai sasaran",
    "Imej / Reputasi JTM / ADTEC JTM yang terjejas",
    "Kegagalan Kursus Jangka Pendek (KJP) / Program kerjasama",
    "Kegagalan mendapat / mengekal pengiktirafan",
    "Prasarana / persekitaran / peralatan yang tidak menepati keperluan",
    "Amalan keselamatan dan kesihatan pekerjaan yang tidak dipatuhi",
    "Pelajar tidak berpuashati terhadap perkhidmatan JTM/ADTEC JTM",
    "Gangguan Operasi Latihan Akibat Cuaca Ekstrem",
    "Peningkatan Kos Operasi dan Utiliti",
    "Ketidakselarasan Kurikulum dengan Keperluan Kemahiran Hijau",
    "Risiko Reputasi dan Pematuhan ESG"
  ];

  const N = (id, label, extra) => Object.assign({ id, label, kind: "number" }, extra || {});
  const T = (id, label, extra) => Object.assign({ id, label, kind: "text" }, extra || {});
  const TA = (id, label, extra) => Object.assign({ id, label, kind: "textarea" }, extra || {});
  const pct = (a, b) => (isFinite(a) && isFinite(b) && b > 0 ? (a / b) * 100 : null);
  const TINDAKAN = TA("tindakan", "Tindakan (sekiranya tidak mencapai sasaran)");

  const SECTIONS = [
    {
      id: "asas", title: "Maklumat Asas", short: "Maklumat",
      blocks: [
        {
          type: "fields", id: "asas", title: "Maklumat Kampus & Pegawai Penyedia",
          fields: [
            { id: "kampus", label: "Nama Kampus", kind: "campus", required: true },
            { id: "tahun", label: "Tahun Laporan KSP", kind: "year", required: true, value: Y },
            T("penyedia", "Nama Pegawai Penyedia", { required: true }),
            T("jawatan", "Jawatan / Gred"),
            { id: "emel", label: "E-mel Rasmi", kind: "email", required: true },
            { id: "telefon", label: "No. Telefon", kind: "tel" }
          ]
        }
      ]
    },
    {
      id: "a1s", title: "", short: "1. Tindakan KSP lepas",
      group: "Bahagian A", groupTitle: "Bahagian A — Perkara Berbangkit & Isu (Perkara 1 – 2)",
      blocks: [
        {
          type: "fields", id: "a1", title: "1. Status tindakan daripada KSP sebelumnya (Klausa 9.3.2a)",
          note: "Perkara berbangkit. Sekiranya Mesyuarat KSP pertama kali – nyatakan 'Tiada perkara berbangkit'.",
          fields: [TA("status", "Status tindakan", { rows: 5 })]
        }
      ]
    },
    {
      id: "a2s", title: "", short: "2. Isu luaran & dalaman",
      blocks: [
        {
          type: "fields", id: "a2", title: "2. Perubahan dan isu luaran & dalaman yang relevan terhadap SPK termasuk hala tuju Pelan Strategik (Klausa 9.3.2b)",
          note: "Rujuk Buku Pelan Strategik JTM 2021 – 2026. Nyatakan isu tambahan khusus kampus jika ada.",
          fields: [TA("isu", "Isu luaran / dalaman", { rows: 5 })]
        }
      ]
    },
    {
      id: "b31", title: "3.1 Kepuasan & Maklum Balas Pelanggan", short: "3.1 Pelanggan",
      group: "Bahagian B", groupTitle: "Bahagian B — Perkara 3 hingga 7",
      blocks: [
        {
          type: "grid", id: "aduan_ringkas", title: `3.1.1 (i) Ringkasan aduan ${D} mengikut kategori & tempoh selesai`,
          note: "Data melalui SISPAA, SPePL, e-mel, borang aduan dan saluran lain.",
          rowHead: "Kategori Aduan",
          rows: ["Biasa ≤ 7 Hari", "Biasa ≤ 15 Hari", "Kompleks > 15 Hari"],
          cols: [N("selesai", "Bil. Aduan Selesai"), N("tidak", "Bil. Aduan Tidak Selesai")],
          sum: ["selesai", "tidak"]
        },
        { type: "fields", id: "aduan_pic", fields: [T("pic", "PIC (Pegawai Aduan Pelanggan / Pegawai Khidmat Pengurusan)")] },
        {
          type: "grid", id: "aduan_kategori", title: "3.1.1 (ii) Pecahan aduan mengikut kategori",
          rowHead: "Kategori Aduan",
          rows: ["Layanan Perkhidmatan (Service Delivery)", "Tempoh Masa", "Kualiti Kerja / Hasil Kerja",
            "Tatakelakuan / Salah Laku Penjawat Awam", "Kemudahan Infrastruktur / Fizikal", "Keselamatan & Risiko",
            "Teknikal / ICT", "Kewangan / Bayaran", "Alam Sekitar / Gangguan Awam",
            "Pertanyaan / Pandangan / Cadangan", "Pujian"],
          numbered: true,
          info: {
            cols: ["Penerangan", "Contoh Aduan"],
            rows: [
              ["Isu berkaitan penyampaian perkhidmatan kepada pelanggan.", "Layanan tidak mesra, perkhidmatan lambat, janji temu tidak dipatuhi."],
              ["Tempoh penyelesaian melebihi masa ditetapkan.", "Proses kerja lewat disiapkan."],
              ["Hasil kerja tidak mengikut standard atau spesifikasi.", "Pembinaan rosak, laporan tidak tepat, tugas tidak lengkap."],
              ["Ketidakpatuhan terhadap etika, integriti atau disiplin.", "Bersikap kasar, tidak beretika, tidak hadir bertugas, salah guna kuasa, meminta imbuhan."],
              ["Isu melibatkan kerosakan atau penyelenggaraan fizikal.", "Jalan berlubang, lampu jalan rosak, bangunan tidak diselenggara, masalah kemudahan dan fasiliti."],
              ["Keadaan yang menimbulkan bahaya.", "Struktur berisiko, kawasan gelap, risiko yang mendatangkan kemalangan, buli."],
              ["Masalah melibatkan sistem, teknologi atau capaian.", "Sistem tidak stabil, tidak boleh login, ralat aplikasi."],
              ["Berkaitan caj, bil, kompaun atau rekod pembayaran.", "Bil tidak tepat, caj berganda, bayaran tak dikemaskini, isu tuntutan kewangan."],
              ["Pencemaran atau gangguan kepada komuniti.", "Bunyi bising, sampah haram, bau busuk, premis tak ikut peraturan, gangguan haiwan."],
              ["Tidak semestinya aduan, boleh jadi cadangan atau permintaan maklumat.", "Minta status permohonan, cadangan penambahbaikan, pertanyaan SOP."],
              ["Maklum balas positif yang diberikan oleh pelanggan.", "\u201cPegawai kaunter sangat membantu dan mesra.\u201d, \u201cPermohonan saya diproses dengan sangat cepat.\u201d, \u201cSistem dalam talian mudah digunakan.\u201d"]
            ]
          },
          cols: [N("s_sispaa", "Selesai – SISPAA"), N("s_lain", "Selesai – Lain-lain"),
            N("t_sispaa", "Tidak Selesai – SISPAA"), N("t_lain", "Tidak Selesai – Lain-lain")],
          sum: ["s_sispaa", "s_lain", "t_sispaa", "t_lain"]
        },
        {
          type: "fields", id: "mb", title: `3.1.2 Maklum balas pelanggan ${D}`,
          fields: [N("bil", "Bilangan maklum balas yang diterima"), T("pic", "PIC")]
        },
        {
          type: "grid", id: "mb_kriteria", rowHead: "Kriteria Penilaian",
          rows: ["a) Mesra, sopan dan memberi layanan yang adil", "b) Cepat dan responsif",
            "c) Staf membantu & memberi maklumat dengan tepat", "d) Kondusif"],
          cols: [N("memuaskan", "Memuaskan (%)", { max: 100 }), N("tidak", "Tidak Memuaskan (%)", { max: 100 })]
        }
      ]
    },
    {
      id: "b32a", title: "3.2.1 Piagam Pelanggan", short: "3.2.1 Piagam",
      blocks: [
        {
          type: "fields", id: "pp1", label: "Piagam: Tawaran ≥3 mgg", target: 100, main: "pct", pic: "BPL/BPPL",
          title: "1. Mengeluarkan tawaran kemasukan Kursus Sepenuh Masa selewat-lewatnya 3 minggu sebelum kursus bermula",
          note: "Petunjuk: ≥ 3 minggu = 100%; < 3 minggu = 0%",
          fields: [N("pct", "Status Pencapaian", { unit: "%", max: 100 }), TINDAKAN]
        },
        {
          type: "fields", id: "pp2", label: "Piagam: Pengesahan ≤8 mgg", target: 100, main: "pct", pic: "BKT/BKKL",
          title: "2. Pelajar disahkan layak dianugerahkan sijil/diploma oleh jawatankuasa dalam tempoh 8 minggu",
          note: "Petunjuk: ≤ 8 minggu = 100%; > 8 minggu = 0%",
          fields: [N("pct", "Status Pencapaian", { unit: "%", max: 100 }), TINDAKAN]
        },
        {
          type: "ratio", id: "pp3", label: "Piagam: Surat KJP", target: 100, pic: "UJI/CESS",
          title: "3. Surat tawaran KJP dikeluarkan selewat-lewatnya 3 hari sebelum kursus bermula",
          parts: [{ k: "a", x: "Bilangan kursus KJP (x)", y: "Bil. surat tawaran dikeluarkan ≥ 3 hari sebelum kursus (y)" }],
          extras: [TINDAKAN]
        },
        {
          type: "ratio", id: "pp4", label: "Piagam: Sijil KJP", target: 100, pic: "UJI/CESS",
          title: "4. Peserta KJP dengan kehadiran > 80% mendapat sijil dalam tempoh 7 hari selepas tamat kursus",
          parts: [{ k: "a", x: "Bil. peserta mencapai 80% kehadiran (x)", y: "Bil. yang mendapat sijil dalam 7 hari (y)" }],
          extras: [TINDAKAN]
        },
        {
          type: "ratio", id: "pp5", label: "Piagam: Aduan 15 hari", target: 100, pic: "Pegawai Aduan Pelanggan",
          title: "5. Semua aduan diuruskan dalam tempoh yang ditetapkan",
          parts: [
            { k: "a", label: "i) 15 hari bekerja dari tarikh aduan diterima", x: "Bilangan aduan (x)", y: "Bil. diuruskan dalam 15 hari bekerja (y)" },
            { k: "b", label: "ii) 7 hari bekerja dari menerima maklumat pihak ketiga", x: "Bilangan aduan (x)", y: "Bil. diuruskan dalam 7 hari bekerja (y)" }
          ],
          mainPart: "a",
          extras: [TINDAKAN]
        }
      ]
    },
    {
      id: "b32b", title: "3.2.2 Petunjuk Prestasi Utama (KPI)", short: "3.2.2 KPI",
      blocks: [
        {
          type: "ratio", id: "kpi1", target: 92, pic: "BPL/BPPL", total: true, kpi: true, label: "Pengambilan",
          title: "1. Pengambilan pelajar sepenuh masa mencapai 92% daripada sasaran",
          parts: [
            { k: "s1", label: `Sesi 1/${D}`, x: "Bil. Sasaran Pengambilan (X)", y: "Bil. Pengambilan Pelajar (Y)" },
            { k: "s2", label: `Sesi 2/${D}`, x: "Bil. Sasaran Pengambilan (X)", y: "Bil. Pengambilan Pelajar (Y)" }
          ],
          formula: "(Jumlah Y ÷ Jumlah X) × 100%",
          extras: [TA("tindakan", "Program yang tidak capai 92% & tindakan yang diambil")]
        },
        {
          // Pencapaian Tahunan = Enrolmen Sesi 1 + Intake Sesi 2 (semua tahun; data format lama masih dikira)
          type: "fields", id: "kpi2", cls: "kpi2-grid", target: 93, pic: "BPL/BPPL", kpi: true, label: "Enrolmen", main: "pct",
          title: "2. Enrolmen pelajar mencapai 93% berbanding kapasiti latihan",
          note: `Nota:\nPencapaian Tahunan = Enrolmen Sesi 1 + Intake Sesi 2\n% Pencapaian Tahunan = (Pencapaian Tahunan ÷ Kapasiti Latihan) × 100%`,
          fields: [
            N("kapasiti", "Kapasiti Latihan"),
            N("enrol1", `Enrolmen Sesi 1/${D}`),
            N("intake2", `Intake Sesi 2/${D}`),
            { id: "tahunan", label: "Pencapaian Tahunan", kind: "calc",
              calc: g => (g("enrol1") === null && g("intake2") === null) ? null : (g("enrol1") || 0) + (g("intake2") || 0) },
            { id: "pct", label: "% Pencapaian Tahunan", kind: "calc", unit: "%",
              calc: g => (g("enrol1") === null && g("intake2") === null)
                // hantaran yang diisi dengan format lama (Sesi 1 & 2: X, Y) sebelum 24/12/2026
                ? (g("s1_x") !== null || g("s2_x") !== null ? pct((g("s1_y") || 0) + (g("s2_y") || 0), (g("s1_x") || 0) + (g("s2_x") || 0)) : null)
                : pct((g("enrol1") || 0) + (g("intake2") || 0), g("kapasiti")) },
            // Dipaparkan hanya bagi laporan yang diisi dengan format lama (Sesi 1 & Sesi 2: X dan Y)
            { id: "lama_x", label: "Kapasiti Latihan Sesi 1 + Sesi 2 (format lama)", kind: "calc", hideEmpty: true,
              calc: g => (g("s1_x") === null && g("s2_x") === null) ? null : (g("s1_x") || 0) + (g("s2_x") || 0) },
            { id: "lama_y", label: "Enrolmen Pelajar Sesi 1 + Sesi 2 (format lama)", kind: "calc", hideEmpty: true,
              calc: g => (g("s1_y") === null && g("s2_y") === null) ? null : (g("s1_y") || 0) + (g("s2_y") || 0) },
            TINDAKAN
          ]
        },
        {
          type: "ratio", id: "kpi3", target: 100, pic: "UJI/CESS", kpi: true, label: "Peserta KJP",
          title: "3. Jumlah peserta Kursus Jangka Pendek (KJP) mengikut sasaran kampus setahun",
          parts: [{ k: "a", label: `Januari – Disember ${D}`, x: "Sasaran peserta KJP (bilangan)", y: "Jumlah peserta KJP (bilangan)" }],
          extras: [TINDAKAN]
        },
        {
          type: "ratio", id: "kpi4", target: 85, pic: "BKT/BKKL", total: true, kpi: true, label: "Kelulusan Sijil",
          title: "4. Kelulusan pelajar layak dianugerahkan Sijil/Diploma sekurang-kurangnya 85% (JTM & JPK)",
          parts: [
            { k: "s1", label: `Sesi keluaran 2/${D1}`, x: "Bil. Pelajar (X1)", y: "Bil. lulus & layak dianugerahkan (Y1)" },
            { k: "s2", label: `Sesi keluaran 1/${D}`, x: "Bil. Pelajar (X2)", y: "Bil. lulus & layak dianugerahkan (Y2)" }
          ],
          extras: [TINDAKAN]
        },
        {
          type: "ratio", id: "kpi5", target: 55, pic: "BKT/BKKL", total: true, kpi: true, label: "Persijilan Prof.",
          title: "5. Kelulusan pelajar peperiksaan persijilan profesional mencapai 55%",
          parts: [
            // KSP 2026 ikut Excel induk (Sesi 1/2025 & 2/2025); mulai KSP 2027: Sesi 2/(N-2) & 1/(N-1)
            { k: "s1", label: Y <= 2026 ? `Sesi 1/${D}` : `Sesi 2/${D1}`, list: "Senaraikan persijilan profesional", x: "Bil. pelajar menduduki peperiksaan (X1)", y: "Bil. pelajar lulus (Y1)" },
            { k: "s2", label: Y <= 2026 ? `Sesi 2/${D}` : `Sesi 1/${D}`, list: "Senaraikan persijilan profesional", x: "Bil. pelajar menduduki peperiksaan (X2)", y: "Bil. pelajar lulus (Y2)" }
          ],
          extras: [TINDAKAN]
        },
        {
          type: "fields", id: "kpi6", target: 90, main: "pct", pic: "BPP/CESS", kpi: true, label: "Kebolehpasaran",
          title: "6. Kebolehpasaran graduan mencapai 90% selepas 6 bulan tamat pengajian",
          fields: [
            N("pct", "Peratus kebolehpasaran graduan selepas 6 bulan", { unit: "%", max: 100 }),
            N("awal", "Peratus pelajar dapat pekerjaan sebelum tamat pengajian (rujuk SKPG)", { unit: "%", max: 100 }),
            N("ge", "Kadar Bekerja Graduan (GE)", { unit: "%", max: 100 }),
            N("gm", "Kadar Kebolehpasaran Graduan (GM)", { unit: "%", max: 100 }),
            TINDAKAN
          ]
        }
      ]
    },
    {
      id: "b33", title: "3.3 Prestasi Proses & Keakuran Produk/Perkhidmatan", short: "3.3 Kajian",
      blocks: [
        {
          type: "ratio", id: "k1", direct: true, label: "Kajian SPePL", target: 100, pic: "BPP/BPPL", total: true,
          title: "1. Kajian Sistem Pengurusan e-Penilaian Latihan (SPePL)",
          parts: [
            { k: "s1", label: `Sesi 1/${D}`, x: "Jumlah pelajar", y: "Bil. pelajar membuat penilaian" },
            { k: "s2", label: `Sesi 2/${D}`, x: "Jumlah pelajar", y: "Bil. pelajar membuat penilaian" }
          ],
          extras: [TA("kesimpulan", "Kesimpulan kajian")]
        },
        {
          type: "ratio", id: "k2", direct: true, label: "Kajian SKPG", target: 100, pic: "BPP/CESS", total: true,
          title: "2. Kajian Pengesanan Graduan (SKPG-TVET)",
          parts: [
            { k: "s1", label: `Sesi 1/${D1}`, x: "Jumlah graduan", y: "Bil. graduan menjawab" },
            { k: "s2", label: `Sesi 2/${D1}`, x: "Jumlah graduan", y: "Bil. graduan menjawab" }
          ],
          extras: [TA("kesimpulan", "Kesimpulan kajian")]
        },
        {
          type: "fields", id: "k3", label: "Kajian KeLI", target: 100, main: "pct", pic: "UJI/CESS",
          title: "3. Kajian e-Latihan Industri (KeLI)",
          fields: [N("pct", "Peratus pelajar dinilai Cemerlang, Baik & Memuaskan oleh majikan", { unit: "%", max: 100 }), TA("kesimpulan", "Kesimpulan kajian")]
        },
        {
          type: "fields", id: "k4", cls: "kpi2-grid", label: "Kajian IKON", target: 20, main: "pct", pic: "BPP/Pengarah ADTEC JTM",
          title: "4. Kajian Indikasi Kompetensi Online (IKON)",
          note: "Nota:\nPeratus pengajar dicerap = (Bilangan pengajar dicerap ÷ Jumlah pengajar) × 100%\nSasaran: 20% pengajar dicerap setahun",
          fields: [N("jumlah", "Jumlah pengajar"),
            N("dicerap", "Bilangan pengajar dicerap"),
            { id: "pct", label: "Pencapaian (%)", kind: "calc", unit: "%", calc: g => g("jumlah") ? pct(g("dicerap") || 0, g("jumlah")) : null },
            // hanya dipaparkan bagi laporan yang diisi dengan format lama (peratus terus)
            { id: "lama_pctd", label: "Peratus pencapaian (format lama)", kind: "calc", unit: "%", hideEmpty: true, calc: g => g("jumlah") ? null : g("pctd") },
            TA("kesimpulan", "Kesimpulan kajian")]
        },
        {
          type: "ratio", id: "k5", direct: true, label: "Penilaian KJP", target: 100, pic: "CESS",
          title: "5. Penilaian Kursus Jangka Pendek ADTEC JTM",
          parts: [{ k: "a", x: "Jumlah peserta KJP", y: "Bil. peserta membuat penilaian" }],
          extras: [N("kepuasan", "Peratus tahap kepuasan peserta KJP", { unit: "%", max: 100 }), TA("kesimpulan", "Kesimpulan kajian")]
        },
        {
          type: "ratio", id: "k6", direct: true, label: "Pengesanan KJP", target: 100, pic: "CESS",
          title: "6. Kajian Pengesanan Kursus Jangka Pendek ADTEC JTM",
          parts: [{ k: "a", x: "Jumlah peserta KJP", y: "Bil. peserta menjawab pengesanan" }],
          extras: [N("naik", "Peratus peserta KJP (Profesional) mendapat kenaikan pendapatan selepas 6 bulan", { unit: "%", max: 100 }), TA("kesimpulan", "Kesimpulan kajian")]
        }
      ]
    },
    {
      id: "b34", title: "3.4 – 3.6 Ketidakakuran, Pemantauan & Audit", short: "3.4–3.6 Audit", pic: "KAD JTM / ADTEC JTM",
      blocks: [
        {
          type: "dyn", id: "audit_dalam", title: `(i) Laporan Keputusan Audit Dalam ${D}`,
          note: "Contoh: Klausa 9.2 Audit Dalaman — juruaudit perlu menghadiri kursus audit dalaman ISO 9001:2015.",
          cols: [T("klausa", "Klausa ISO"), { id: "butiran", label: "Butiran Penemuan", kind: "textarea" },
            N("ofi", "OFI"), N("ncr", "NCR"),
            { id: "jumlah", label: "Jumlah", kind: "calc", calc: g => (g("ofi") || 0) + (g("ncr") || 0) },
            { id: "status", label: "Tindakan", kind: "select", options: ["", "Selesai", "Belum Selesai"] }],
          sum: ["ofi", "ncr", "jumlah"], minRows: 3
        },
        {
          type: "dyn", id: "audit_luar", title: `(ii) Laporan Keputusan Audit Luar ${D} (jika ada)`,
          note: "Contoh: Klausa 8.5.1b — RPP tidak disediakan mengikut GP.",
          cols: [T("klausa", "Klausa ISO"), { id: "butiran", label: "Butiran Penemuan", kind: "textarea" },
            N("ofi", "OFI"), N("ncr", "NCR"),
            { id: "jumlah", label: "Jumlah", kind: "calc", calc: g => (g("ofi") || 0) + (g("ncr") || 0) },
            { id: "status", label: "Tindakan", kind: "select", options: ["", "Selesai", "Belum Selesai"] }],
          sum: ["ofi", "ncr", "jumlah"], minRows: 1
        },
        {
          type: "dyn", id: "nc_belum", title: "(iii) Status ketidakpatuhan & tindakan pembetulan yang belum selesai",
          cols: [{ id: "jenis", label: "Jenis Audit", kind: "select", options: ["", "Dalam", "Luar"] },
            T("klausa", "Klausa"), { id: "justifikasi", label: "Justifikasi", kind: "textarea" }],
          minRows: 1
        }
      ]
    },
    {
      id: "b37", title: "3.7 Prestasi Pembekal Luaran", short: "3.7 Pembekal", pic: "BKP",
      blocks: [
        {
          type: "grid", id: "pembekal", title: `Markah pencapaian pembekal (${D}) — Skala 1–5`,
          rowHead: "Jenis Perolehan",
          rows: ["Membekal Aset", "Membekal Bahan Guna Habis (BGH) / Peralatan Pejabat",
            "Perkhidmatan Penyelenggaraan Peralatan / Kemudahan", "Perkhidmatan yang lain"],
          cols: [N("bil", "Bil. Pembekal"), N("ok", "Memuaskan (3–5)"), N("tak", "Tidak Memuaskan (1–2)"), T("catatan", "Catatan / Nyatakan")],
          sum: ["bil", "ok", "tak"]
        },
        {
          type: "grid", id: "pembekal2", title: `Markah pencapaian pembekal perkhidmatan (${D}) — Skala %`,
          rowHead: "Perkhidmatan",
          rows: ["Makanan Bermasak", "Kawalan Keselamatan", "Perkhidmatan Pembersihan"],
          cols: [N("bil", "Bil. Pembekal"), T("ok", "Memuaskan (70%–100%)"), T("tak", "Tidak Memuaskan (0%–69%)")],
          sum: ["bil"]
        }
      ]
    },
    {
      id: "c4", title: "4. Kecukupan Sumber (5M)", short: "4. Sumber 5M",
      blocks: [
        {
          type: "fields", id: "jawatan", pic: "BKP JTM / ADTEC JTM", title: "4.1 (i) Sumber Manusia — Peratus pengisian jawatan", main: "pct", label: "Pengisian Jawatan",
          fields: [N("lulus", "Kelulusan bilangan penjawatan"), N("isi", "Pengisian jawatan sedia ada"),
            { id: "pct", label: "Peratus pengisian jawatan", kind: "calc", unit: "%", calc: g => pct(g("isi"), g("lulus")) },
            TA("tindakan", "Tindakan")]
        },
        {
          type: "fields", id: "dv", pic: "BKP JTM / ADTEC JTM", title: "4.1 (ii) Bilangan Pegawai Gred DV mengikut kelayakan tertinggi Sijil Kompeten",
          fields: [N("jumlah", "Bilangan Pegawai Gred DV")]
        },
        {
          type: "grid", id: "dv_sijil", rowHead: "Kategori Sijil Kompeten",
          rows: ["DLKM", "DKM", "SKM", "Sijil Profesional (jika ada)", "VTO/VTE/VTM/TVET-i", "Tiada Sijil Kompeten"],
          cols: [N("dalam", "Dalam Bidang"), N("bukan", "Bukan Bidang"),
            { id: "jumlah", label: "Jumlah", kind: "calc", calc: g => (g("dalam") || 0) + (g("bukan") || 0) },
            T("catatan", "Catatan")],
          sum: ["dalam", "bukan", "jumlah"]
        },
        {
          type: "fields", id: "kursus", pic: "BKP JTM / ADTEC JTM", title: `4.1 (iii) Statistik kehadiran kursus setahun (${D})`,
          fields: [N("a", "Bil. pegawai hadir ≥ 40 jam"), N("b", "Bil. pegawai hadir < 40 jam"), N("c", "Bil. pegawai tidak pernah hadir kursus"),
            { id: "pa", label: "% ≥ 40 jam", kind: "calc", unit: "%", calc: g => pct(g("a"), (g("a") || 0) + (g("b") || 0) + (g("c") || 0)) },
            { id: "pb", label: "% < 40 jam", kind: "calc", unit: "%", calc: g => pct(g("b"), (g("a") || 0) + (g("b") || 0) + (g("c") || 0)) },
            { id: "pc", label: "% tidak pernah hadir", kind: "calc", unit: "%", calc: g => pct(g("c"), (g("a") || 0) + (g("b") || 0) + (g("c") || 0)) }]
        },
        {
          type: "fields", id: "kewangan_p46", pic: "BKP JTM / ADTEC JTM", title: "4.2 (i) Peruntukan Kewangan P46 (Belanja Pembangunan)", main: "pct", label: "Perbelanjaan P46",
          fields: [N("asal", "Peruntukan asal (RM)", { step: "0.01" }), N("belanja", "Perbelanjaan (RM)", { step: "0.01" }),
            { id: "pct", label: "Peratus perbelanjaan", kind: "calc", unit: "%", calc: g => pct(g("belanja"), g("asal")) },
            TA("tindakan", "Tindakan (sekiranya ada)")]
        },
        {
          // ID "kewangan" dikekalkan supaya data sedia ada dipaparkan sebagai B46
          type: "fields", id: "kewangan", pic: "BKP JTM / ADTEC JTM", title: "4.2 (ii) Peruntukan Kewangan B46 (Belanja Mengurus)", main: "pct", label: "Perbelanjaan B46",
          fields: [N("asal", "Peruntukan asal (RM)", { step: "0.01" }), N("belanja", "Perbelanjaan (RM)", { step: "0.01" }),
            { id: "pct", label: "Peratus perbelanjaan", kind: "calc", unit: "%", calc: g => pct(g("belanja"), g("asal")) },
            TA("tindakan", "Tindakan (sekiranya ada)")]
        },
        {
          type: "grid", id: "mesin", pic: "ADTEC JTM", title: "4.3 Infrastruktur Latihan (Machine) — Peratus lengkap (%)",
          note: "Isi peratus (0–100) atau 'TB' jika tidak berkaitan.",
          rowHead: "Kluster", rows: KLUSTER,
          cols: [T("program", "Program"), T("mesin", "Mesin (%)", { short: true }), T("peralatan", "Peralatan (%)", { short: true }),
            T("perisian", "Perisian (%)", { short: true }), T("ulasan", "Ulasan jika < 100%")]
        },
        {
          type: "grid", id: "bahan", pic: "BKT / ADTEC JTM", title: "4.4 Bahan (Material) — Peratus lengkap (%)",
          note: "WIM, Silibus dan PA diisi oleh BKT JTM — kampus boleh tulis 'TB'. PKK: Penilaian Kerja Kursus; MO: Module Outline.",
          rowHead: "Kluster", rows: KLUSTER,
          cols: [T("wim", "WIM", { short: true, value: "TB" }), T("silibus", "Silibus", { short: true, value: "TB" }),
            T("pa", "Penilaian Akhir (PA) COPTPA", { short: true }), T("bgh", "Bahan Latihan / BGH (%)", { short: true }),
            T("pkk", "Pembangunan PKK rujuk MO (%)", { short: true }), T("ulasan", "Ulasan jika < 100%")]
        },
        {
          type: "grid", id: "kaedah", pic: "BKKL/CESS", title: "4.5 Kaedah (Method)", rowHead: "Perkara",
          rows: ["Pelaksanaan SLaPB – Persijilan Program Penuh", "Persijilan Program Modular / Micro-Credential",
            "Pelaksanaan ADI – Persijilan Program Penuh", "Pelaksanaan Pusat Penilaian Amali – PPT"],
          cols: [N("bil", "Bil. Program"), T("ulasan", "Ulasan")], sum: ["bil"]
        }
      ]
    },
    {
      id: "c5", title: "5. Keberkesanan Tindakan Pengurusan Risiko & Peluang", short: "5. Risiko", pic: "Pegawai Daftar Risiko (JTM/ADTEC JTM)",
      blocks: [
        {
          type: "grid", id: "risiko", wide: true,
          note: "Rujuk Daftar Risiko JTM/ADTEC JTM: https://tinyurl.com/rekod-daftar-risiko",
          rowHead: "Senarai Risiko", rows: RISIKO,
          groups: [{ label: "", span: 2 }, { label: "Level Risiko (Bilangan)", span: 5 }, { label: "Status Pemantauan (Bilangan)", span: 5 }, { label: "", span: 1 }],
          cols: [N("punca", "Bil. Punca"), N("kesan", "Bil. Kesan"),
            N("low", "Low"), N("mod", "Moderate"), N("sig", "Significant"), N("high", "High"), N("ext", "Extreme"),
            N("buka", "Buka"), N("dalam", "Dalam Tindakan"), N("pantau", "Pemantauan"), N("selesai", "Selesai"), N("tutup", "Tutup"),
            T("tindakan", "Tindakan / PIC")],
          sum: ["punca", "kesan", "low", "mod", "sig", "high", "ext", "buka", "dalam", "pantau", "selesai", "tutup"]
        }
      ]
    },
    {
      id: "c6", title: "6. Peluang Penambahbaikan", short: "6. Penambahbaikan",
      blocks: [
        {
          type: "grid", id: "peluang", rowHead: "Perkara",
          rows: ["Aduan Pelanggan", "Maklum balas Pelanggan", "Objektif Kualiti", "Petunjuk Prestasi Utama (KPI)",
            "Prestasi proses dan keakuran produk dan perkhidmatan", "Audit dalaman", "Prestasi pembekal",
            "Kecukupan sumber", "Pengurusan risiko dan peluang", "Lain-lain (nyatakan)"],
          cols: [{ id: "isu", label: "Isu (nyatakan jika ada)", kind: "textarea" }, { id: "cadangan", label: "Cadangan Penambahbaikan", kind: "textarea" }]
        }
      ]
    },
    {
      id: "c7", title: "7. Kesimpulan", short: "7. Kesimpulan",
      blocks: [
        {
          type: "radio", id: "rumusan", title: "7.1 Rumusan keberkesanan SPK di kampus",
          options: ["Mencukupi Keperluan", "Mencukupi Keperluan tapi perlu ditambahbaik", "Lemah"]
        },
        { type: "fields", id: "rumusan_x", fields: [TA("catatan", "Catatan"), TA("tindakan", "Tindakan")] }
      ]
    }
  ];

  /* ---------- Pengiraan bersama (borang, dashboard, laporan) ---------- */
  const num = v => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(String(v).replace(/,/g, ""));
    return isFinite(n) ? n : null;
  };

  function allBlocks() { return SECTIONS.flatMap(s => s.blocks); }
  function getBlock(id) { return allBlocks().find(b => b.id === id); }

  // Kira semua medan terbitan → { path: nilai }
  function computeAll(data) {
    const out = {};
    const G = p => (p in out ? out[p] : num(data[p]));
    allBlocks().forEach(b => {
      if (b.type === "fields") {
        b.fields.filter(f => f.kind === "calc").forEach(f => {
          out[`${b.id}.${f.id}`] = f.calc(id => G(`${b.id}.${id}`));
        });
      } else if (b.type === "ratio") {
        let sx = 0, sy = 0, any = false;
        b.parts.forEach(p => {
          const x = G(`${b.id}.${p.k}_x`), y = G(`${b.id}.${p.k}_y`);
          let v = pct(y, x);
          if (v === null && b.direct) v = G(`${b.id}.${p.k}_pd`);
          out[`${b.id}.${p.k}_pct`] = v;
          if (x !== null && y !== null) { sx += x; sy += y; any = true; }
        });
        if (b.total) {
          let t = any ? pct(sy, sx) : null;
          if (t === null && b.direct) {
            t = G(`${b.id}.total_pd`);
            if (t === null) { const ps = b.parts.map(p => out[`${b.id}.${p.k}_pct`]).filter(v => v !== null); t = ps.length ? ps.reduce((a, c) => a + c, 0) / ps.length : null; }
          }
          out[`${b.id}.total_pct`] = t;
        }
      } else if (b.type === "grid" || b.type === "dyn") {
        const n = b.type === "grid" ? b.rows.length : Math.max(Number(data[`${b.id}.__n`]) || 0, 0);
        const calcCols = b.cols.filter(c => c.kind === "calc");
        for (let r = 0; r < n; r++) calcCols.forEach(c => {
          out[`${b.id}.${r}.${c.id}`] = c.calc(id => G(`${b.id}.${r}.${id}`));
        });
        (b.sum || []).forEach(cid => {
          let s = 0, any = false;
          for (let r = 0; r < n; r++) { const v = G(`${b.id}.${r}.${cid}`); if (v !== null) { s += v; any = true; } }
          out[`${b.id}.sum.${cid}`] = any ? s : null;
        });
      }
    });
    return out;
  }

  // Nilai pencapaian utama sesuatu blok (untuk dashboard)
  function achievement(b, data, computed) {
    computed = computed || computeAll(data);
    const v = p => (p in computed ? computed[p] : num(data[p]));
    if (b.type === "ratio") {
      if (b.total) return v(`${b.id}.total_pct`);
      return v(`${b.id}.${b.mainPart || b.parts[0].k}_pct`);
    }
    if (b.type === "fields" && b.main) return v(`${b.id}.${b.main}`);
    return null;
  }

  // Penunjuk yang dipaparkan di dashboard
  function indicators() {
    return allBlocks().filter(b => b.target !== undefined || b.label).filter(b => b.main || b.type === "ratio")
      .map(b => ({ id: b.id, block: b, label: b.label || b.title.replace(/^\d+\.\s*/, "").slice(0, 42), target: b.target, kpi: !!b.kpi }));
  }

  return (cache[Y] = { SECTIONS, allBlocks, getBlock, computeAll, achievement, indicators, num, TAHUN: Y, TAHUN_DATA: D });
  }

  window.KSP = Object.assign({}, build(CFG_Y), { forYear: y => Object.assign({}, build(Number(y) || CFG_Y), { forYear: window.KSP.forYear }) });
})();
