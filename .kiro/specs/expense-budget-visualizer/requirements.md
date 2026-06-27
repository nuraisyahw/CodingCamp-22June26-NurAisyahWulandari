# Requirements Document

## Introduction

**Expense & Budget Visualizer** adalah aplikasi web pencatat pengeluaran harian berbasis browser yang memungkinkan pengguna mencatat transaksi, memantau total pengeluaran, menetapkan batas anggaran, serta memvisualisasikan pengeluaran per kategori melalui pie chart. Aplikasi dibangun menggunakan HTML5, CSS3, dan Vanilla JavaScript (ES6) dengan Chart.js sebagai satu-satunya library eksternal. Seluruh data persisten disimpan di Local Storage — tidak ada backend maupun database.

---

## Glossary

- **App**: Aplikasi web Expense & Budget Visualizer secara keseluruhan.
- **Transaction**: Satu catatan pengeluaran yang terdiri dari nama item, nominal, dan kategori.
- **Transaction_List**: Komponen UI yang menampilkan seluruh transaksi yang tersimpan.
- **Transaction_Form**: Formulir input untuk menambahkan transaksi baru.
- **Amount**: Nilai nominal transaksi dalam mata uang Rupiah Indonesia (bilangan bulat positif, maksimum 999.999.999).
- **Category**: Klasifikasi transaksi; nilai yang diizinkan adalah `Food`, `Transport`, atau `Fun`.
- **Total_Card**: Komponen UI yang menampilkan akumulasi total pengeluaran.
- **Spending_Limit**: Nilai batas maksimum pengeluaran yang ditetapkan oleh pengguna (bilangan bulat positif).
- **Spending_Limit_Card**: Komponen UI untuk mengatur dan menampilkan Spending_Limit.
- **Pie_Chart**: Komponen visualisasi berbasis Chart.js yang menggambarkan persentase pengeluaran per Category.
- **Sort_Dropdown**: Komponen UI untuk mengatur urutan tampilan Transaction_List.
- **Theme_Toggle**: Tombol untuk beralih antara Light Mode dan Dark Mode.
- **Local_Storage**: Mekanisme penyimpanan data persisten di sisi browser menggunakan `window.localStorage`.
- **Rupiah_Format**: Format penulisan mata uang Indonesia tanpa desimal menggunakan titik sebagai pemisah ribuan, contoh: `Rp1.500.000`.
- **Validator**: Modul logika yang memvalidasi input dari Transaction_Form sebelum diproses.
- **ISO 8601**: Format timestamp standar internasional, contoh: `2024-01-15T10:30:00.000Z`.

---

## Requirements

### Requirement 1: Menambah Transaksi Baru

**User Story:** Sebagai pengguna, saya ingin mengisi formulir untuk menambahkan transaksi pengeluaran baru, sehingga saya dapat mencatat setiap pengeluaran harian saya.

#### Acceptance Criteria

1. THE Transaction_Form SHALL menampilkan tiga field input: Item Name (teks, maks. 100 karakter), Amount (angka bulat positif, maks. 999.999.999), dan Category (dropdown dengan pilihan Food, Transport, Fun).
2. THE Transaction_Form SHALL menampilkan elemen `<label>` yang dihubungkan via atribut `for` dan `id` untuk setiap field input agar dapat dibaca oleh screen reader.
3. WHEN pengguna menekan tombol submit, THE Validator SHALL memeriksa bahwa seluruh field terisi dan tidak kosong setelah whitespace di awal dan akhir dihapus.
4. WHEN pengguna menekan tombol submit dan field Item Name kosong setelah trimming, THE Validator SHALL menampilkan pesan kesalahan "Item Name wajib diisi."
5. WHEN pengguna menekan tombol submit dan field Amount kosong, bukan bilangan bulat, atau bernilai kurang dari atau sama dengan nol atau lebih dari 999.999.999, THE Validator SHALL menampilkan pesan kesalahan "Amount harus berupa angka lebih dari 0."
6. WHEN pengguna menekan tombol submit dan field Category tidak dipilih atau masih pada nilai placeholder, THE Validator SHALL menampilkan pesan kesalahan "Category wajib dipilih."
7. WHEN semua field valid, THE App SHALL menyimpan Transaction baru ke Local_Storage dengan atribut: `id` (string unik berbasis timestamp atau UUID), `itemName` (string hasil trim, maks. 100 karakter), `amount` (bilangan bulat positif), `category` (string: "Food", "Transport", atau "Fun"), dan `timestamp` (string ISO 8601).
8. WHEN Transaction berhasil disimpan ke Local_Storage, THE Transaction_Form SHALL dikosongkan kembali ke kondisi awal: semua field teks kosong dan Category kembali ke nilai placeholder.

---

### Requirement 2: Menampilkan Daftar Transaksi

**User Story:** Sebagai pengguna, saya ingin melihat daftar semua transaksi yang telah dicatat, sehingga saya dapat memantau riwayat pengeluaran saya.

#### Acceptance Criteria

1. THE Transaction_List SHALL menampilkan setiap Transaction dengan informasi: nama item (maks. 100 karakter), Amount dalam Rupiah_Format, Category, dan tombol hapus.
2. WHEN Transaction_List dimuat pertama kali atau setelah transaksi ditambahkan tanpa pengurutan aktif, THE Transaction_List SHALL menampilkan transaksi dengan timestamp terbaru di posisi teratas; jika dua transaksi memiliki timestamp yang sama, urutan tampilan mengikuti urutan penyisipan terbaru.
3. WHILE tinggi total konten Transaction_List melebihi tinggi area viewport yang dialokasikan untuk daftar transaksi, THE Transaction_List SHALL dapat di-scroll secara vertikal tanpa memperluas layout halaman.
4. IF Local_Storage tidak memuat satu pun Transaction, THEN THE Transaction_List SHALL menampilkan pesan "Belum ada transaksi."
5. IF Local_Storage tidak dapat diakses atau data tersimpan tidak dapat di-parse sebagai JSON yang valid, THEN THE Transaction_List SHALL menampilkan pesan "Belum ada transaksi." dan App SHALL melanjutkan dengan array transaksi kosong sebagai fallback.

---

### Requirement 3: Menghapus Transaksi

**User Story:** Sebagai pengguna, saya ingin menghapus transaksi tertentu, sehingga saya dapat memperbaiki kesalahan pencatatan.

#### Acceptance Criteria

1. WHEN pengguna menekan tombol hapus pada suatu Transaction, THE App SHALL menghapus Transaction dengan `id` yang sesuai dari array transaksi di Local_Storage dan menyimpan array yang telah diperbarui kembali ke Local_Storage.
2. WHEN sebuah Transaction dihapus, THE Transaction_List SHALL dirender ulang sehingga Transaction yang dihapus tidak lagi muncul dalam daftar.
3. WHEN sebuah Transaction dihapus, THE Total_Card SHALL diperbarui untuk menampilkan total pengeluaran baru yang tidak menyertakan Amount dari Transaction yang dihapus.
4. WHEN sebuah Transaction dihapus, THE Pie_Chart SHALL diperbarui untuk mencerminkan distribusi persentase pengeluaran per Category berdasarkan transaksi yang tersisa.
5. WHEN sebuah Transaction dihapus dan Transaction_List menjadi kosong, THE Transaction_List SHALL menampilkan pesan "Belum ada transaksi." dan THE Pie_Chart SHALL menampilkan pesan placeholder "Belum ada data transaksi."

---

### Requirement 4: Menampilkan Total Pengeluaran

**User Story:** Sebagai pengguna, saya ingin melihat total seluruh pengeluaran saya dalam satu tampilan, sehingga saya dapat mengetahui berapa banyak yang telah saya keluarkan.

#### Acceptance Criteria

1. THE Total_Card SHALL menampilkan jumlah akumulatif seluruh Amount dari semua Transaction yang tersimpan dalam Rupiah_Format (bilangan bulat, titik sebagai pemisah ribuan, tanpa desimal, contoh: `Rp1.500.000`).
2. WHEN tidak ada Transaction tersimpan, THE Total_Card SHALL menampilkan nilai `Rp0`.
3. WHEN Transaction baru berhasil disimpan atau dihapus, THE Total_Card SHALL diperbarui dalam siklus render yang sama, tanpa memuat ulang halaman.
4. WHERE Spending_Limit telah ditetapkan dan bernilai lebih dari nol, THE Total_Card SHALL menampilkan nilai dalam format `Rp[total] / Rp[limit]`.
5. WHEN total pengeluaran melebihi Spending_Limit yang telah ditetapkan, THE Total_Card SHALL menampilkan indikator visual peringatan berupa perubahan warna latar menjadi merah, ikon peringatan, dan pesan "⚠ Pengeluaran Anda telah melebihi batas yang ditentukan."

---

### Requirement 5: Visualisasi Pie Chart

**User Story:** Sebagai pengguna, saya ingin melihat persentase pengeluaran per kategori dalam bentuk pie chart, sehingga saya dapat memahami pola pengeluaran saya secara visual.

#### Acceptance Criteria

1. THE Pie_Chart SHALL menampilkan persentase pengeluaran untuk setiap Category (Food, Transport, Fun) menggunakan library Chart.js, di mana persentase dihitung sebagai jumlah Amount per Category dibagi total Amount semua transaksi dikali 100, dibulatkan ke satu angka desimal.
2. WHEN Transaction baru berhasil disimpan atau dihapus, THE Pie_Chart SHALL diperbarui secara otomatis dalam siklus render yang sama tanpa memuat ulang halaman.
3. IF tidak ada Transaction tersimpan, THEN THE Pie_Chart SHALL menampilkan pesan placeholder "Belum ada data transaksi." dan menyembunyikan elemen canvas chart.
4. IF data Transaction tersedia, THEN THE Pie_Chart SHALL menggunakan warna tetap dan unik untuk setiap Category: satu warna untuk Food, satu warna berbeda untuk Transport, dan satu warna berbeda lainnya untuk Fun; warna yang sama digunakan secara konsisten di seluruh sesi.

---

### Requirement 6: Pengaturan Spending Limit

**User Story:** Sebagai pengguna, saya ingin menetapkan batas pengeluaran maksimum, sehingga saya dapat mendapat peringatan ketika pengeluaran melebihi anggaran yang ditentukan.

#### Acceptance Criteria

1. THE Spending_Limit_Card SHALL menyediakan field input bertipe angka untuk memasukkan nilai Spending_Limit dalam Rupiah dan tombol simpan untuk mengonfirmasi nilai tersebut.
2. WHEN pengguna menekan tombol simpan dengan nilai Spending_Limit yang valid (bilangan bulat positif lebih dari nol), THE App SHALL menyimpan nilai tersebut sebagai bilangan bulat ke Local_Storage.
3. WHEN pengguna menekan tombol simpan dengan nilai Spending_Limit yang tidak valid (kosong, nol, negatif, atau bukan angka), THE App SHALL menampilkan pesan kesalahan dan tidak memperbarui Local_Storage.
4. WHEN halaman dimuat ulang, THE App SHALL memuat kembali nilai Spending_Limit dari Local_Storage dan menampilkannya di field input Spending_Limit_Card.
5. WHEN total pengeluaran melebihi Spending_Limit, THE Total_Card SHALL berubah menjadi warna merah dan menampilkan ikon peringatan beserta pesan "⚠ Pengeluaran Anda telah melebihi batas yang ditentukan."
6. WHEN total pengeluaran sama dengan atau di bawah Spending_Limit, THE Total_Card SHALL ditampilkan dalam kondisi normal tanpa indikator peringatan merah.
7. IF pengguna mengosongkan field input Spending_Limit dan menyimpan, THEN THE App SHALL menghapus kunci Spending_Limit dari Local_Storage, menonaktifkan fitur indikator batas, dan mengembalikan Total_Card ke tampilan normal tanpa format `Rp[total] / Rp[limit]`.

---

### Requirement 7: Mengurutkan Daftar Transaksi

**User Story:** Sebagai pengguna, saya ingin mengurutkan daftar transaksi berdasarkan kriteria tertentu, sehingga saya dapat menemukan atau menganalisis transaksi dengan lebih mudah.

#### Acceptance Criteria

1. THE Sort_Dropdown SHALL menyediakan empat opsi pengurutan: "Transaksi Terbaru", "Nominal Terbesar", "Nominal Terkecil", dan "Kategori".
2. WHEN halaman pertama kali dimuat, THE Sort_Dropdown SHALL menampilkan opsi "Transaksi Terbaru" sebagai pilihan default aktif.
3. WHEN pengguna memilih opsi pada Sort_Dropdown, THE Transaction_List SHALL menampilkan ulang daftar sesuai urutan yang dipilih tanpa memuat ulang halaman.
4. THE App SHALL menghasilkan salinan array transaksi untuk keperluan sorting tampilan; data asli di Local_Storage SHALL tetap tidak berubah urutan penyimpanannya.
5. WHEN opsi "Transaksi Terbaru" dipilih, THE Transaction_List SHALL menampilkan Transaction berdasarkan nilai `timestamp` terbaru di posisi teratas; jika dua transaksi memiliki timestamp yang sama, urutan tampilan mengikuti urutan penyisipan terbaru.
6. WHEN opsi "Nominal Terbesar" dipilih, THE Transaction_List SHALL menampilkan Transaction dengan Amount terbesar di posisi teratas; jika dua transaksi memiliki Amount yang sama, urutan sekunder mengikuti timestamp terbaru.
7. WHEN opsi "Nominal Terkecil" dipilih, THE Transaction_List SHALL menampilkan Transaction dengan Amount terkecil di posisi teratas; jika dua transaksi memiliki Amount yang sama, urutan sekunder mengikuti timestamp terbaru.
8. WHEN opsi "Kategori" dipilih, THE Transaction_List SHALL menampilkan Transaction diurutkan berdasarkan nama Category secara alfabet menaik (A–Z); dalam satu Category yang sama, urutan sekunder mengikuti timestamp terbaru.

---

### Requirement 8: Dark Mode dan Light Mode

**User Story:** Sebagai pengguna, saya ingin beralih antara tampilan terang dan gelap, sehingga saya dapat menggunakan aplikasi dengan nyaman di berbagai kondisi pencahayaan.

#### Acceptance Criteria

1. THE Theme_Toggle SHALL tersedia sebagai elemen `<button>` yang dapat diklik dan difokus di area header halaman, dengan label atau ikon yang mengindikasikan tema aktif saat ini.
2. WHEN pengguna mengklik Theme_Toggle, THE App SHALL beralih antara Light Mode dan Dark Mode; transisi warna latar belakang, teks, dan card SHALL berlangsung halus menggunakan CSS `transition` dengan durasi tidak melebihi 300ms.
3. WHEN tema berubah, THE App SHALL menyimpan preferensi tema sebagai string ("light" atau "dark") ke Local_Storage.
4. WHEN halaman dimuat pertama kali, THE App SHALL membaca preferensi tema dari Local_Storage dan menerapkan kelas CSS tema yang sesuai pada elemen `<body>` atau `<html>` sebelum browser melakukan rendering konten yang terlihat, untuk mencegah flash of unstyled content (FOUC).
5. IF tidak ada preferensi tema tersimpan di Local_Storage, THEN THE App SHALL menerapkan Light Mode sebagai tema default.
6. WHEN Dark Mode aktif, THE App SHALL menggunakan palet warna gelap di mana seluruh teks memiliki kontras yang cukup terhadap latar belakang gelap sehingga dapat dibaca dengan nyaman.

---

### Requirement 9: Persistensi Data dengan Local Storage

**User Story:** Sebagai pengguna, saya ingin data pengeluaran saya tetap tersimpan meskipun browser ditutup dan dibuka kembali, sehingga saya tidak kehilangan catatan yang sudah dimasukkan.

#### Acceptance Criteria

1. WHEN halaman dimuat, THE App SHALL membaca dan menampilkan seluruh Transaction, Spending_Limit, dan preferensi tema dari Local_Storage sebelum interaksi pengguna pertama.
2. WHEN Transaction baru berhasil ditambahkan, THE App SHALL menyimpan Transaction tersebut ke Local_Storage sebelum memperbarui tampilan pada siklus render yang sama.
3. WHEN sebuah Transaction dihapus, THE App SHALL memperbarui data di Local_Storage sebelum memperbarui tampilan pada siklus render yang sama.
4. THE App SHALL menyimpan data ke Local_Storage menggunakan kunci yang telah ditetapkan: array Transaction sebagai JSON di bawah kunci `"ebv_transactions"`, Spending_Limit sebagai string angka di bawah kunci `"ebv_spending_limit"`, dan preferensi tema sebagai string di bawah kunci `"ebv_theme"`.
5. WHEN pengguna menyimpan atau memperbarui nilai Spending_Limit, THE App SHALL segera menyimpan nilai terbaru ke Local_Storage sebelum memperbarui tampilan.
6. WHEN pengguna mengubah tema melalui Theme_Toggle, THE App SHALL segera menyimpan preferensi tema terbaru ke Local_Storage.
7. IF data di Local_Storage tidak dapat di-parse sebagai JSON yang valid saat halaman dimuat, THEN THE App SHALL menggunakan nilai default (array transaksi kosong, tidak ada Spending_Limit, tema Light Mode) dan melanjutkan tanpa menampilkan error kepada pengguna.

---

### Requirement 10: Tampilan Responsif dan Aksesibel

**User Story:** Sebagai pengguna, saya ingin aplikasi dapat diakses dan digunakan dengan baik di berbagai ukuran layar dan perangkat, sehingga saya dapat mencatat pengeluaran dari mana saja.

#### Acceptance Criteria

1. THE App SHALL menampilkan layout di mana semua konten utama (header, card, form, daftar, chart) dapat dilihat dan digunakan tanpa scroll horizontal pada lebar layar desktop (≥1024px), tablet (≥768px), dan smartphone (<768px).
2. WHEN lebar layar kurang dari 768px, THE App SHALL menampilkan card dan komponen utama dalam susunan vertikal satu kolom sehingga tidak ada dua komponen utama yang berjajar secara horizontal.
3. THE App SHALL menggunakan elemen HTML semantik yang sesuai: `<header>` untuk area judul, `<main>` untuk konten utama, `<form>` untuk Transaction_Form, `<ul>` atau `<ol>` dengan `<li>` untuk Transaction_List, dan `<button>` untuk semua tombol aksi.
4. THE App SHALL memastikan rasio kontras warna teks terhadap latar belakangnya memenuhi standar WCAG AA: minimal 4,5:1 untuk teks normal dan 3:1 untuk teks besar, baik pada Light Mode maupun Dark Mode.
5. THE Transaction_Form SHALL menghubungkan setiap elemen `<input>` dan `<select>` dengan elemen `<label>` yang sesuai menggunakan atribut `for` yang bernilai sama dengan `id` elemen input yang bersangkutan.
6. THE App SHALL menerapkan efek visual yang jelas dan dapat diamati pada seluruh elemen interaktif: outline atau border yang berbeda dari kondisi default SHALL muncul pada state `:hover` dan `:focus`.

---

### Requirement 11: Layout Halaman Berurutan

**User Story:** Sebagai pengguna, saya ingin antarmuka aplikasi tersusun dalam urutan yang logis dan konsisten, sehingga saya dapat menavigasi dan menggunakan aplikasi dengan intuitif.

#### Acceptance Criteria

1. THE App SHALL menampilkan komponen halaman dalam urutan vertikal satu kolom dari atas ke bawah: Header (memuat teks "Expense & Budget Visualizer"), Theme_Toggle, Total_Card, Spending_Limit_Card, Transaction_Form, Sort_Dropdown, Transaction_List, Pie_Chart; tidak ada dua komponen dari urutan ini yang ditampilkan berjajar secara horizontal pada resolusi apapun.
2. IF satu atau lebih komponen tidak dirender (misalnya Pie_Chart tersembunyi saat tidak ada data), THEN komponen yang dirender SHALL tetap mempertahankan urutan relatif yang sama seperti didefinisikan pada kriteria 1.

---

### Requirement 12: Kualitas dan Struktur Kode

**User Story:** Sebagai pengembang, saya ingin kode aplikasi terstruktur dengan baik dan mudah dipahami, sehingga proyek mudah dipelajari, dirawat, dan dikembangkan lebih lanjut.

#### Acceptance Criteria

1. THE App SHALL mengorganisasi kode JavaScript dalam fungsi-fungsi terpisah di mana setiap fungsi menjalankan satu tanggung jawab yang dapat diidentifikasi; fungsi yang panjangnya melebihi 40 baris kode (tidak termasuk komentar dan baris kosong) SHALL dievaluasi untuk dipecah menjadi fungsi yang lebih kecil.
2. THE App SHALL menggunakan konvensi penamaan camelCase untuk seluruh variabel dan nama fungsi JavaScript, serta menggunakan nama yang mendeskripsikan tujuan atau isi dari variabel/fungsi tersebut (contoh: `calculateTotal`, `renderTransactionList`).
3. THE App SHALL menyertakan komentar kode pada: (a) setiap fungsi yang menerima tiga parameter atau lebih, (b) blok logika yang tidak langsung jelas tujuannya, dan (c) loop atau kondisi yang menangani kasus khusus (edge case).
4. IF logika yang sama muncul di dua lokasi atau lebih dalam kode, THEN logika tersebut SHALL direfaktor menjadi satu fungsi yang dapat dipanggil ulang dari seluruh lokasi yang membutuhkannya.
5. THE App SHALL memisahkan kode ke dalam tiga file sesuai struktur folder yang ditetapkan: `index.html` untuk struktur, `css/style.css` untuk seluruh styling, dan `js/script.js` untuk seluruh logika JavaScript.
