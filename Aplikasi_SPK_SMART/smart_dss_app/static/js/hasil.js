(() => {
    // ---------- tab langkah perhitungan ----------
    const tabs = [...document.querySelectorAll('[role="tab"]')];
    function bukaTab(tab) {
        tabs.forEach((t) => {
            const aktif = t === tab;
            t.setAttribute('aria-selected', aktif);
            t.tabIndex = aktif ? 0 : -1;
            document.getElementById(t.getAttribute('aria-controls')).hidden = !aktif;
        });
    }
    tabs.forEach((t, i) => {
        t.addEventListener('click', () => bukaTab(t));
        t.addEventListener('keydown', (e) => {
            const arah = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
            if (!arah) return;
            const tujuan = tabs[(i + arah + tabs.length) % tabs.length];
            bukaTab(tujuan);
            tujuan.focus();
        });
    });

    // ---------- uji bobot ----------
    const D = JSON.parse(document.getElementById('dataHasil').textContent);
    const geser = document.getElementById('geser');
    if (!geser) return;

    const svg = document.getElementById('graf');
    const tip = document.getElementById('tip');
    const daftar = document.getElementById('ranks');
    const baris = new Map([...daftar.children].map((li) => [+li.dataset.i, li]));
    const posisiAsli = new Map(D.urutan.map((idx, pos) => [idx, pos]));
    const juaraAsli = D.urutan[0];
    const EPS = 1e-9;
    const tenang = matchMedia('(prefers-reduced-motion: reduce)');
    const persen = (w) => `${(w * 100).toFixed(1)}%`;

    let k = 0;              // kriteria yang diuji
    let w = D.bobot[0];     // bobotnya sekarang
    let sorot = null;       // alternatif yang sedang ditunjuk

    const skor = (i, bobot) => {
        const [awal, akhir] = D.sensitivitas[k];
        return awal[i] + (akhir[i] - awal[i]) * bobot;
    };
    // Sama dengan redistribusi di SMARTEngine.run_oat_sensitivity
    function bobotBaru() {
        const sisa = 1 - D.bobot[k];
        return D.bobot.map((b, j) => {
            if (j === k) return w;
            return sisa > EPS ? b * (1 - w) / sisa : (1 - w) / (D.bobot.length - 1);
        });
    }
    const urutkan = (bobot) => D.alternatif.map((_, i) => i).sort((a, b) => {
        const beda = skor(b, bobot) - skor(a, bobot);
        return Math.abs(beda) > EPS ? beda : posisiAsli.get(a) - posisiAsli.get(b);
    });

    // ---------- grafik ----------
    const NS = 'http://www.w3.org/2000/svg';
    const el = (nama, attr, teks) => {
        const n = document.createElementNS(NS, nama);
        for (const a in attr) n.setAttribute(a, attr[a]);
        if (teks !== undefined) n.textContent = teks;
        return n;
    };
    const M = { t: 10, r: 11, b: 22, l: 30 }; // kiri dan kanan disamakan dengan penggeser di app.css
    let L = 0, T = 0;
    const X = (v) => M.l + v * (L - M.l - M.r);
    const Y = (v) => M.t + (1 - v) * (T - M.t - M.b);
    let garisBobot, titik;
    const garis = new Map();

    function gambar() {
        L = svg.clientWidth;
        T = svg.clientHeight;
        svg.setAttribute('viewBox', `0 0 ${L} ${T}`);
        svg.replaceChildren();
        for (const v of [0, 0.25, 0.5, 0.75, 1]) {
            svg.append(el('line', { x1: X(0), x2: X(1), y1: Y(v), y2: Y(v), class: 'grid' }));
            if (v % 0.5 === 0) svg.append(el('text', { x: M.l - 8, y: Y(v) + 4, class: 'ax', 'text-anchor': 'end' }, v.toFixed(1)));
            svg.append(el('text', { x: X(v), y: T - 4, class: 'ax', 'text-anchor': v === 1 ? 'end' : v === 0 ? 'start' : 'middle' }, `${v * 100}%`));
        }
        const asli = D.bobot[k];
        svg.append(el('line', { x1: X(asli), x2: X(asli), y1: Y(1), y2: Y(0), class: 'asli' }));
        garis.clear();
        D.alternatif.forEach((_, i) => {
            const l = el('line', { x1: X(0), x2: X(1), y1: Y(skor(i, 0)), y2: Y(skor(i, 1)), class: 'alt-line' });
            garis.set(i, l);
            svg.append(l);
        });
        garisBobot = el('line', { y1: Y(1), y2: Y(0), class: 'kini' });
        titik = el('circle', { r: 5, class: 'titik' });
        svg.append(garisBobot, titik);
    }

    // ---------- perbarui tampilan ----------
    function perbarui() {
        const urut = urutkan(w);
        const bobot = bobotBaru();
        const juara = urut[0];
        const simulasi = Math.abs(w - D.bobot[k]) > 0.0025;

        // peringkat, dengan perpindahan yang terlihat
        const lama = new Map([...baris].map(([i, li]) => [i, li.offsetTop]));
        const berubah = [...daftar.children].some((li, p) => +li.dataset.i !== urut[p]);
        if (berubah) urut.forEach((i) => daftar.append(baris.get(i)));
        urut.forEach((i, pos) => {
            const li = baris.get(i);
            li.classList.toggle('satu', pos === 0);
            li.querySelector('.pos').textContent = pos + 1;
            li.querySelector('.score').textContent = skor(i, w).toFixed(4);
            const naik = posisiAsli.get(i) - pos;
            li.querySelector('.move').textContent = naik ? (naik > 0 ? `naik ${naik}` : `turun ${-naik}`) : '';
            li.querySelectorAll('.bar i').forEach((seg, j) => {
                seg.style.width = `${bobot[j] * D.utilitas[i][j] * 100}%`;
                seg.classList.toggle('uji-seg', j === k);
            });
            if (berubah && !tenang.matches) {
                const geserY = lama.get(i) - li.offsetTop;
                if (geserY) li.animate([{ transform: `translateY(${geserY}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
            }
        });

        document.getElementById('juara').textContent = D.alternatif[juara];
        if (urut.length > 1) {
            const beda = skor(juara, w) - skor(urut[1], w);
            document.getElementById('selisih').textContent = beda > 5e-5
                ? `Skornya ${skor(juara, w).toFixed(4)}, unggul ${beda.toFixed(4)} dari ${D.alternatif[urut[1]]}.`
                : `Skornya ${skor(juara, w).toFixed(4)}, seri dengan ${D.alternatif[urut[1]]}.`;
        }

        garis.forEach((l, i) => {
            l.classList.toggle('juara', i === juara);
            l.classList.toggle('sorot', i === sorot);
        });
        garisBobot.setAttribute('x1', X(w));
        garisBobot.setAttribute('x2', X(w));
        titik.setAttribute('cx', X(w));
        titik.setAttribute('cy', Y(skor(juara, w)));

        geser.value = w;
        geser.setAttribute('aria-valuetext', persen(w));
        document.getElementById('bobotKini').textContent = persen(w);
        document.getElementById('bobotAsli').textContent = simulasi ? `(aslinya ${persen(D.bobot[k])})` : '(bobot asli)';
        document.getElementById('kembalikan').disabled = !simulasi;
    }

    // Rentang bobot yang membuat juara asli tetap di peringkat 1
    function tulisKestabilan() {
        const asli = D.bobot[k];
        let bawah = 0, atas = 1, lawanBawah = null, lawanAtas = null, seri = null;
        D.alternatif.forEach((_, i) => {
            if (i === juaraAsli) return;
            const d0 = skor(juaraAsli, 0) - skor(i, 0);
            const d1 = skor(juaraAsli, 1) - skor(i, 1);
            if (Math.abs(d0 + (d1 - d0) * asli) < EPS) { seri = i; return; }
            if (d0 * d1 >= 0) return;
            const potong = d0 / (d0 - d1);
            if (potong < asli && potong > bawah) { bawah = potong; lawanBawah = i; }
            if (potong > asli && potong < atas) { atas = potong; lawanAtas = i; }
        });
        const nama = D.alternatif[juaraAsli];
        const apa = D.kriteria[k];
        let teks;
        if (seri !== null) teks = `${nama} seri dengan ${D.alternatif[seri]} di bobot asli, jadi perubahan kecil pada bobot ${apa} bisa menentukan siapa yang unggul.`;
        else if (lawanBawah === null && lawanAtas === null) teks = `${nama} tetap di peringkat 1 berapa pun bobot ${apa}.`;
        else {
            const batas = lawanBawah === null ? `tidak lebih dari ${persen(atas)}`
                : lawanAtas === null ? `paling sedikit ${persen(bawah)}` : `antara ${persen(bawah)} dan ${persen(atas)}`;
            const ganti = [];
            if (lawanBawah !== null) ganti.push(`di bawah itu ${D.alternatif[lawanBawah]} yang unggul`);
            if (lawanAtas !== null) ganti.push(`di atas itu ${D.alternatif[lawanAtas]} yang unggul`);
            const lanjut = ganti.join(', ');
            teks = `${nama} tetap di peringkat 1 selama bobot ${apa} ${batas}. ${lanjut[0].toUpperCase()}${lanjut.slice(1)}.`;
        }
        document.getElementById('stabil').textContent = teks;
    }

    function pilihKriteria(j) {
        k = j;
        w = D.bobot[k];
        gambar();
        tulisKestabilan();
        perbarui();
    }

    document.querySelectorAll('[name="uji"]').forEach((r) => r.addEventListener('change', () => pilihKriteria(+r.value)));
    geser.addEventListener('input', () => { w = +geser.value; perbarui(); });
    document.getElementById('kembalikan').addEventListener('click', () => { w = D.bobot[k]; perbarui(); });

    // Grafik: tunjuk garis untuk melihat nama, tekan atau tarik untuk mengubah bobot
    function dariPointer(e) {
        const kotak = svg.getBoundingClientRect();
        const v = Math.min(1, Math.max(0, (e.clientX - kotak.left - M.l) / (L - M.l - M.r)));
        return { v, y: e.clientY - kotak.top };
    }
    svg.addEventListener('pointerdown', (e) => {
        svg.setPointerCapture(e.pointerId);
        w = dariPointer(e).v;
        perbarui();
    });
    svg.addEventListener('pointermove', (e) => {
        const { v, y } = dariPointer(e);
        if (e.buttons) { w = v; tunjuk(null); perbarui(); return; }
        const jarak = D.alternatif.map((_, i) => [Math.abs(Y(skor(i, v)) - y), i]);
        const dekat = Math.min(...jarak.map((j) => j[0]));
        if (dekat > 14) return tunjuk(null);
        const kena = jarak.filter((j) => j[0] < dekat + 1.5).map((j) => j[1]);
        tunjuk(kena[0], `${kena.map((i) => D.alternatif[i]).join(', ')}: ${skor(kena[0], v).toFixed(4)} di bobot ${persen(v)}`, X(v), Y(skor(kena[0], v)));
    });
    svg.addEventListener('pointerleave', () => tunjuk(null));

    function tunjuk(i, teks, x, y) {
        sorot = i;
        garis.forEach((l, a) => l.classList.toggle('sorot', a === i));
        baris.forEach((li, a) => li.classList.toggle('sorot', a === i));
        tip.hidden = i === null || !teks;
        if (tip.hidden) return;
        tip.textContent = teks;
        const setengah = tip.offsetWidth / 2;
        tip.style.left = `${Math.min(L - setengah, Math.max(setengah, x))}px`;
        tip.style.top = `${y < 60 ? y + 14 : y - tip.offsetHeight - 12}px`;
    }
    baris.forEach((li, i) => {
        li.addEventListener('pointerenter', () => tunjuk(i));
        li.addEventListener('pointerleave', () => tunjuk(null));
        li.querySelectorAll('.bar i').forEach((seg, j) => {
            seg.addEventListener('pointerenter', () => {
                seg.title = `${D.kriteria[j]}: ${(bobotBaru()[j] * D.utilitas[i][j]).toFixed(4)}`;
            });
        });
    });

    new ResizeObserver(() => { if (svg.clientWidth !== L) { gambar(); perbarui(); } }).observe(svg);
    pilihKriteria(0);
})();
