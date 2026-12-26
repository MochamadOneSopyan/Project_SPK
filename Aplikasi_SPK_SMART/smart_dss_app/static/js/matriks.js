(() => {
    const form = document.getElementById('formMatriks');
    const tabel = document.getElementById('matriks');
    const kepala = tabel.tHead.rows[0];
    const badan = tabel.tBodies[0];
    const metode = document.getElementById('metode');
    const modeHint = document.getElementById('modeHint');
    const status = document.getElementById('statusSimpan');
    const radioMode = document.querySelectorAll('#mode input');

    const HINT = {
        direct: 'Beri angka bebas. Yang dihitung adalah perbandingannya.',
        swing: 'Beri 100 untuk kriteria yang paling berpengaruh, sisanya menyesuaikan.',
        roc: 'Isi urutan kepentingan, 1 untuk yang paling penting.',
        equal: 'Semua kriteria dianggap sama penting.',
    };

    const semuaBobot = () => [...form.querySelectorAll('[name="weights[]"]')];
    const semuaNilai = () => [...form.querySelectorAll('[name="perf[]"]')];
    const dariTemplate = (id) => document.getElementById(id).content.querySelector('tr').cloneNode(true);

    // ---------- status simpan ----------
    let berubah = false;
    function tandaiBerubah() {
        berubah = true;
        status.textContent = 'Ada perubahan yang belum disimpan.';
        status.classList.add('dirty');
    }
    form.addEventListener('input', tandaiBerubah);
    form.addEventListener('submit', () => { berubah = false; });
    window.addEventListener('beforeunload', (e) => { if (berubah) e.preventDefault(); });

    // Lewat langkah 2, perubahan ikut tersimpan supaya hasilnya tidak memakai data lama.
    document.querySelector('[data-ke-hasil]').addEventListener('click', (e) => {
        if (!berubah) return;
        e.preventDefault();
        form.requestSubmit(form.querySelector('[name="next"]'));
    });

    // ---------- bobot ----------
    // Rumus mengikuti SMARTEngine.compute_weights di core/engine.py.
    function bobotNormal(mentah, cara) {
        const n = mentah.length;
        if (cara === 'equal') return mentah.map(() => 1 / n);
        if (cara === 'roc') {
            const w = mentah.map((r) => {
                const k = Math.trunc(r);
                if (k < 1 || k > n) return 1 / n;
                let jumlah = 0;
                for (let j = k; j <= n; j++) jumlah += 1 / j;
                return jumlah / n;
            });
            const total = w.reduce((a, b) => a + b, 0);
            return w.map((x) => x / total);
        }
        const total = mentah.reduce((a, b) => a + b, 0);
        return total ? mentah.map((x) => x / total) : mentah.map(() => 1 / n);
    }

    function tampilkanBobot() {
        const input = semuaBobot();
        const w = bobotNormal(input.map((i) => parseFloat(i.value) || 0), metode.value);
        input.forEach((el, i) => {
            el.parentElement.querySelector('output').textContent = `${(w[i] * 100).toFixed(1)}%`;
        });
    }

    let bobotSkala = null; // nilai terakhir sebelum pindah ke ROC atau sama rata
    let metodeLama = metode.value;
    const pakaiSkala = (m) => m === 'direct' || m === 'swing';

    function terapkanMetode(ganti) {
        const m = metode.value;
        const input = semuaBobot();
        if (ganti) {
            if (pakaiSkala(metodeLama)) bobotSkala = input.map((i) => i.value);
            const asal = bobotSkala && bobotSkala.length === input.length ? bobotSkala : input.map((i) => i.value);
            if (m === 'roc') {
                const urut = asal.map((v, i) => [parseFloat(v) || 0, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
                urut.forEach(([, i], r) => { input[i].value = r + 1; });
            } else if (pakaiSkala(m) && bobotSkala && bobotSkala.length === input.length) {
                input.forEach((el, i) => { el.value = bobotSkala[i]; });
            }
        }
        input.forEach((el) => {
            el.readOnly = m === 'equal';
            el.min = m === 'roc' ? 1 : 0;
            el.step = m === 'roc' ? 1 : 'any';
            if (m === 'roc') el.max = input.length; else el.removeAttribute('max');
            if (m === 'equal') el.value = +(100 / input.length).toFixed(2);
        });
        metodeLama = m;
        document.getElementById('metodeHint').textContent = HINT[m];
        tampilkanBobot();
    }
    metode.addEventListener('change', () => terapkanMetode(true));

    // ---------- bulatan 1 sampai 5 ----------
    let mode = 'angka';
    let nomorSel = 0;
    const cocokBulatan = (v) => v === '' || /^[1-5](\.0+)?$/.test(v);
    const bisaBulatan = () => semuaNilai().every((i) => cocokBulatan(i.value));

    function pasangBulatan(sel) {
        const angka = sel.querySelector('input[type="number"]');
        const grup = document.createElement('div');
        const nama = `_sel${nomorSel++}`;
        grup.className = 'bulat';
        grup.setAttribute('role', 'radiogroup');
        for (let n = 1; n <= 5; n++) {
            const label = document.createElement('label');
            const radio = document.createElement('input');
            radio.type = 'radio';
            radio.name = nama;
            radio.setAttribute('form', ''); // jangan ikut terkirim
            radio.checked = parseFloat(angka.value) === n;
            radio.addEventListener('change', () => { angka.value = n; tandaiBerubah(); });
            const bub = document.createElement('i');
            bub.className = 'bub';
            bub.textContent = n;
            label.append(radio, bub);
            grup.append(label);
        }
        sel.append(grup);
        namaiBulatan(sel);
    }

    function namaiBulatan(sel) {
        const siapa = sel.parentElement.querySelector('[name="alternatives[]"]').value;
        const apa = kepala.cells[sel.cellIndex].querySelector('[name="criteria[]"]').value;
        const label = `${apa} untuk ${siapa}`;
        sel.querySelector('input[type="number"]').setAttribute('aria-label', label);
        sel.querySelector('.bulat')?.setAttribute('aria-label', label);
    }

    function setMode(m) {
        mode = m;
        tabel.classList.toggle('is-bulat', m === 'bulat');
        tabel.querySelectorAll('.bulat').forEach((b) => b.remove());
        if (m === 'bulat') tabel.querySelectorAll('.cell').forEach(pasangBulatan);
        else tabel.querySelectorAll('.cell').forEach(namaiBulatan);
        radioMode.forEach((r) => { r.checked = r.value === m; });
        periksaMode();
    }
    function periksaMode() {
        const bisa = bisaBulatan();
        radioMode[0].disabled = !bisa;
        modeHint.hidden = bisa;
    }
    radioMode.forEach((r) => r.addEventListener('change', () => setMode(r.value)));

    // ---------- tambah dan hapus ----------
    const isiSelBaru = (sel) => { sel.querySelector('input').value = mode === 'bulat' ? 1 : 0; };

    function tambahKriteria() {
        const th = dariTemplate('tplKolom').cells[0];
        th.querySelector('[name="weights[]"]').value = metode.value === 'roc' ? semuaBobot().length + 1 : 10;
        kepala.insertBefore(th, kepala.lastElementChild);
        for (const baris of badan.rows) {
            const sel = dariTemplate('tplSel').cells[0];
            isiSelBaru(sel);
            baris.insertBefore(sel, baris.lastElementChild);
            if (mode === 'bulat') pasangBulatan(sel);
        }
        bobotSkala = null;
        terapkanMetode(false);
        periksaMode();
        tandaiBerubah();
        th.querySelector('textarea').focus();
    }

    function tambahAlternatif() {
        const tr = dariTemplate('tplBaris');
        badan.append(tr);
        semuaBobot().forEach(() => {
            const sel = dariTemplate('tplSel').cells[0];
            isiSelBaru(sel);
            tr.insertBefore(sel, tr.lastElementChild);
            if (mode === 'bulat') pasangBulatan(sel);
        });
        periksaMode();
        tandaiBerubah();
        tr.querySelector('input').focus();
    }

    document.getElementById('tambahKriteria').addEventListener('click', tambahKriteria);
    document.getElementById('tambahKriteria2').addEventListener('click', tambahKriteria);
    document.getElementById('tambahAlternatif').addEventListener('click', tambahAlternatif);

    tabel.addEventListener('click', async (e) => {
        const tipe = e.target.closest('[data-tipe]');
        if (tipe) {
            const grup = tipe.parentElement;
            grup.querySelector('input').value = tipe.dataset.tipe;
            grup.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === tipe));
            tandaiBerubah();
            return;
        }

        const hapusK = e.target.closest('[data-hapus-kriteria]');
        if (hapusK) {
            const th = hapusK.closest('th');
            const nama = th.querySelector('textarea').value || 'tanpa nama';
            if (semuaBobot().length === 1) return tanyaMinimal('kriteria');
            if (!await tanya('Hapus kriteria ini?', `Kolom “${nama}” dan semua nilai di dalamnya akan dihapus.`, 'Hapus kriteria')) return;
            const i = th.cellIndex;
            th.remove();
            for (const baris of badan.rows) baris.cells[i].remove();
            bobotSkala = null;
            if (metode.value === 'roc') rapikanPeringkat();
            terapkanMetode(false);
            periksaMode();
            tandaiBerubah();
            return;
        }

        const hapusA = e.target.closest('[data-hapus-alternatif]');
        if (hapusA) {
            const tr = hapusA.closest('tr');
            const nama = tr.querySelector('input').value || 'tanpa nama';
            if (badan.rows.length === 1) return tanyaMinimal('alternatif');
            if (!await tanya('Hapus alternatif ini?', `“${nama}” dan semua nilainya akan dihapus dari lembar ini.`, 'Hapus alternatif')) return;
            tr.remove();
            periksaMode();
            tandaiBerubah();
        }
    });

    const tanyaMinimal = (apa) => tanya(`Sisakan satu ${apa}`, `Perhitungan SMART butuh paling sedikit satu ${apa}. Tambah yang baru dulu, lalu hapus yang ini.`, 'Mengerti');

    function rapikanPeringkat() {
        const input = semuaBobot();
        input.map((el) => [parseFloat(el.value) || 0, el]).sort((a, b) => a[0] - b[0])
            .forEach(([, el], i) => { el.value = i + 1; });
    }

    // Nama kriteria boleh melipat ke baris kedua, tapi tidak berisi baris baru
    tabel.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.name === 'criteria[]') e.preventDefault();
    });

    tabel.addEventListener('input', (e) => {
        if (e.target.name === 'weights[]') tampilkanBobot();
        if (e.target.name === 'perf[]') periksaMode();
        if (e.target.name === 'criteria[]' || e.target.name === 'alternatives[]') {
            tabel.querySelectorAll('.cell').forEach(namaiBulatan);
        }
    });

    // ---------- impor ----------
    const formImpor = document.getElementById('formImpor');
    formImpor.querySelector('input').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (await tanya('Ganti isi lembar ini?', `Kriteria, bobot, dan nilai sekarang akan diganti dengan isi ${file.name}.`, 'Impor file')) {
            berubah = false;
            formImpor.submit();
        } else {
            e.target.value = '';
        }
    });

    terapkanMetode(false);
    setMode(bisaBulatan() ? 'bulat' : 'angka');
})();
