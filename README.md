# SPK SMART

Sistem Pendukung Keputusan berbasis web dengan metode **SMART** (Simple Multi-Attribute Rating Technique). Kasus utamanya adalah seleksi siswa penerima beasiswa di SMK PAB 12 Saentis, tetapi aplikasinya bisa dipakai untuk keputusan lain yang membandingkan beberapa pilihan dengan beberapa kriteria.

![Halaman hasil: peringkat siswa dan panel uji bobot](docs/screenshots/hasil.webp)

## Tentang proyek ini

| | |
|---|---|
| Redesign tampilan | **Mochamad One Sopyan**, Universitas Pamulang |
| Kode awal | **AhmadFauzi0**, dosen: [Aplikasi_SPK_SMART](https://github.com/AhmadFauzi0/Aplikasi_SPK_SMART) |
| Data kasus | Salmia dan Elida Tuti Siregar (2023), lihat [Referensi](#referensi) |

Proyek ini adalah tugas kuliah: mengambil aplikasi dari dosen, lalu merancang ulang tampilannya. Rumus perhitungan di `core/engine.py` tetap memakai kode awal.

## Fitur

- **Banyak studi kasus.** Setiap kasus punya kriteria, bobot, dan alternatif sendiri. Daftarnya langsung menampilkan siapa yang ada di peringkat 1.
- **Isi nilai seperti LJK.** Nilai 1 sampai 5 diisi dengan menghitamkan bulatan. Data dengan skala lain diisi dengan angka.
- **Empat cara memberi bobot.** Direct rating, swing weighting, ROC (Rank Order Centroid), dan bobot sama rata. Persentasenya terlihat saat mengetik.
- **Impor dan unduh.** Data bisa masuk dari CSV atau Excel, dan bisa diunduh sebagai Excel.
- **Uji bobot.** Geser bobot satu kriteria dan lihat peringkatnya berubah. Aplikasi juga menyebutkan sampai bobot berapa peringkat 1 bertahan.
- **Langkah perhitungan.** Matriks awal, normalisasi bobot, nilai utilitas, dan agregasi ditampilkan lengkap.
- **Materi.** Rumus dan contoh hitung metode SMART.
- **Bisa tanpa internet.** CSS, JavaScript, dan font ada di dalam proyek.

## Tampilan

Temanya Lembar Jawaban Komputer. Bagian formulir berwarna electric blue, dan bagian yang diisi berwarna hitam pensil.

### Studi kasus

![Daftar studi kasus](docs/screenshots/studi-kasus.webp)

### Buat kasus baru

![Dialog buat kasus baru](docs/screenshots/kasus-baru.webp)

### Isi nilai

![Matriks nilai dengan bulatan 1 sampai 5](docs/screenshots/isi-nilai.webp)

### Uji bobot

Bobot Prestasi Akademik dinaikkan dari 20% ke 60%, dan peringkat 1 berpindah ke Muhammad Albari.

![Peringkat setelah bobot diubah](docs/screenshots/uji-bobot.webp)

### Langkah perhitungan

![Tabel agregasi](docs/screenshots/langkah-perhitungan.webp)

### Materi

![Halaman materi SMART](docs/screenshots/materi.webp)

### Di HP

<p>
  <img src="docs/screenshots/hp-isi-nilai.webp" width="300" alt="Isi nilai di layar HP">
  <img src="docs/screenshots/hp-hasil.webp" width="300" alt="Hasil di layar HP">
</p>

## Menjalankan aplikasi

Butuh Python 3 dan pip.

```bash
git clone https://github.com/MochamadOneSopyan/Project_SPK.git
cd Project_SPK/Aplikasi_SPK_SMART

python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # macOS atau Linux

pip install -r smart_dss_app/requirements.txt
python smart_dss_app/app.py
```

Buka <http://127.0.0.1:5000>.

Jalankan perintahnya dari folder `Aplikasi_SPK_SMART`, karena database dibaca dari folder `data/` di tempat perintah dijalankan. Database di sana sudah berisi kasus beasiswa.

Aplikasi ini untuk dijalankan di komputer sendiri. Belum ada login, dan mode debug Flask masih menyala.

## Cara memakai

1. Klik **Buat kasus baru**. Kasus baru terisi contoh data beasiswa.
2. Ubah kriteria, tipe, dan bobotnya. Pilih **Benefit** kalau nilai besar lebih baik, atau **Cost** kalau nilai kecil lebih baik.
3. Isi nilai setiap alternatif, atau klik **Impor CSV atau Excel**.
4. Klik **Simpan dan hitung**.
5. Geser bobot di panel **Uji bobot** untuk melihat seberapa kokoh hasilnya.

### Format file impor

Baris pertama berisi nama kolom. Kolom pertama berisi nama alternatif, dan kolom berikutnya berisi nilai tiap kriteria. Contohnya ada di [`Data_Siswa_SMK12_SMART.csv`](Data_Siswa_SMK12_SMART.csv):

```csv
Nama Siswa,Prestasi Akademik (C1),Penghasilan Orang Tua (C2),Tanggungan Anak (C3)
Andika,4,5,5
Mhd Ade,3,5,4
```

Impor mengganti isi kasus. Semua kriteria menjadi Benefit dengan bobot sama, jadi periksa lagi tipe dan bobotnya sesudah impor.

## Metode SMART

1. **Normalisasi bobot.** Setiap bobot dibagi jumlah semua bobot.

   $$w_j = \frac{R_j}{\sum_{k=1}^{n} R_k}$$

2. **Nilai utilitas.** Nilai asli diubah ke skala 0 sampai 1.

   $$u_{ij}^{benefit} = \frac{x_{ij} - x_j^{min}}{x_j^{max} - x_j^{min}} \qquad u_{ij}^{cost} = \frac{x_j^{max} - x_{ij}}{x_j^{max} - x_j^{min}}$$

3. **Skor akhir.** Utilitas dikali bobot, lalu dijumlahkan. Skor tertinggi ada di peringkat 1.

   $$V(a_i) = \sum_{j=1}^{n} w_j \cdot u_{ij}$$

### Hasil kasus beasiswa

Bobot yang dipakai: Prestasi Akademik 20, Penghasilan Orang Tua 25 (Cost), Tanggungan Anak 20, Ekstrakurikuler 15, dan Ketidakkehadiran 20.

| Peringkat | Siswa | Skor |
|---:|---|---:|
| 1 | Mhd Ade | 0.5833 |
| 2 | Muhammad Albari | 0.5750 |
| 3 | Andika | 0.5625 |
| 4 | Ilham Hartanto | 0.4958 |
| 5 | Maya Sufiani | 0.4833 |
| 6 | Heru Gunawan | 0.4542 |
| 7 | Muhammad Rully | 0.4500 |
| 8 | Heryanto Sinaga | 0.3375 |
| 9 | Nanda Satrya | 0.3042 |
| 10 | Ivan Satrya | 0.2125 |

## Teknologi

| Bagian | Yang dipakai |
|---|---|
| Server | Python, Flask |
| Database | SQLite lewat SQLAlchemy |
| Perhitungan dan file | NumPy, pandas, openpyxl |
| Tampilan | Jinja, CSS, dan JavaScript tanpa framework |
| Grafik dan rumus | SVG dan MathML |
| Font | [Archivo](https://github.com/Omnibus-Type/Archivo), lisensi SIL OFL 1.1 |

## Struktur folder

```text
Project_SPK/
├── Aplikasi_SPK_SMART/
│   ├── data/smart_dss.db        # Database, sudah berisi kasus beasiswa
│   └── smart_dss_app/
│       ├── app.py               # Routing Flask
│       ├── core/engine.py       # Perhitungan SMART, ROC, dan OAT
│       ├── core/models.py       # Skema database
│       ├── templates/           # Halaman
│       └── static/              # CSS, JavaScript, dan font
├── docs/screenshots/            # Gambar untuk README ini
├── Data_Siswa_SMK12_SMART.csv   # Contoh data untuk impor
├── Fix 1.png sampai Fix 5.png   # Tampilan sebelum redesign
└── Aplikasi_SPK_SMART.rar       # Aplikasi sebelum redesign
```

## Referensi

Salmia dan Elida Tuti Siregar. "Seleksi Siswa Yang Memperoleh Beasiswa Pada SMK 12 Saentis menggunakan Metode SMART." *Prosiding Seminar Ilmiah Sistem Informasi dan Teknologi Informasi*, Vol. XII, No. 1, Februari 2023, hlm. 276–289. File PDF-nya ada di repo ini.
