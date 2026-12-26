# Aplikasi_SPK_SMART
Implementasi SPK menggunakan Metode SMART dengan Python

**Langkah 1: Struktur Direktori Proyek Web Modern**

Susunan folder aplikasinya:

```text
smart_dss_app/
├── core/
│   ├── engine.py          # Perhitungan SMART, ROC, dan sensitivitas OAT
│   └── models.py          # Skema database SQLite
├── templates/
│   ├── base.html          # Kerangka halaman
│   ├── index.html         # Daftar studi kasus
│   ├── project.html       # Isi nilai, bobot, impor dan unduh data
│   ├── results.html       # Peringkat, uji bobot, langkah perhitungan
│   ├── materi.html        # Rumus dan contoh metode SMART
│   └── _langkah.html      # Judul kasus dan langkah 1-2
├── static/                # CSS, JavaScript, dan font (tanpa CDN)
├── app.py                 # Routing Flask
└── requirements.txt
```

**Langkah 2: Mengonfigurasi Library (requirements.txt)**

Instal melalui terminal VSCode dengan mengetik `pip install -r smart_dss_app/requirements.txt`

**Langkah 3: Logika Perhitungan SMART & ROC (core/engine.py)**

Sesuai dengan materi perkuliahan Anda, modul ini menangani fungsi utilitas linear , pembobotan berbasis peringkat Rank Order Centroid (ROC) , serta redistribusi proporsional untuk analisis sensitivitas One-At-a-Time (OAT).

**Langkah 4: Skema Database & Manajemen Proyek (core/models.py)**

Menggunakan SQLAlchemy ORM agar mahasiswa terbiasa dengan manipulasi database modern tanpa menulis kueri SQL manual yang rentan kesalahan.

**Langkah 5: Controller & Routing Web Utama (app.py)**

File ini berfungsi sebagai jembatan utama (controller) yang mengontrol aliran data, proses unggah file Excel/CSV menggunakan pandas, ekspor data, serta kalkulasi sistem.

**Langkah 6: Tampilan web**

Tampilannya bertema Lembar Jawaban Komputer (LJK): bagian formulir berwarna electric blue, bagian yang diisi berwarna hitam pensil. CSS dan JavaScript ditulis sendiri di `static/`, dan font ikut disimpan di sana, jadi aplikasi bisa dibuka tanpa internet.

**Cara Menjalankan Aplikasi Web oleh Mahasiswa:**

Dari folder `Aplikasi_SPK_SMART`, jalankan `python smart_dss_app/app.py`. Database dibaca dari folder `data/` di tempat perintah ini dijalankan.

Server lokal akan aktif pada alamat: http://127.0.0.1:5000/.

Buka alamat tersebut di Google Chrome atau browser web modern lainnya.
