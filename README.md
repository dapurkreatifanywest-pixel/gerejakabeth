# Gereja Kabeth Suli

Website dengan palet putih, krem muda, dan emas. Paket ini menyediakan frontend statis untuk GitHub Pages serta Supabase Auth, Postgres, dan Storage untuk panel admin.

## Tinjau sebelum deploy

Buka **Pratinjau-Gereja-Kabeth-Suli.html** dari unduhan terpisah. File ini dapat dibuka langsung di browser dan tidak memerlukan GitHub, Supabase, atau koneksi internet untuk melihat tampilan. Pilih **Admin Konten** di footer untuk mencoba editor. Perubahan teks demo tersimpan di browser jika penyimpanan lokal diizinkan. File yang diunggah dalam demo tersedia selama tab masih terbuka.

Untuk menjalankan paket dari folder hasil ekstrak:

```sh
npm ci
npm run preview
```

Buka [http://localhost:4173](http://localhost:4173). Folder `docs/` sudah berisi hasil build. Jalankan `npm run build` setelah mengubah sumber di `src/`. Konfigurasi yang sudah kamu isi di `docs/config.js` dipertahankan saat build.

## 1. Siapkan Supabase

1. Buat proyek Supabase. Buka **SQL Editor**, lalu jalankan isi `supabase/migrations/20261206000000_church_cms.sql` satu kali pada proyek baru. Migrasi membuat tabel, fungsi, kebijakan akses, dan dua bucket privat, `cms-media` dan `cms-videos`.
2. Buka **Authentication → Users**. Buat akun dengan email dan kata sandi. Pastikan email pengguna sudah terkonfirmasi untuk login.
3. Tambahkan UUID pengguna itu ke daftar admin lewat **SQL Editor**. Ganti nilai contoh dengan UUID pengguna yang tampil di **Authentication → Users**.

```sql
insert into public.cms_admins (user_id)
values ('GANTI-DENGAN-UUID-ADMIN'::uuid)
on conflict do nothing;
```

4. Masukkan **Project URL** dan **publishable key** ke `docs/config.js`. Key `anon` lama juga didukung. Simpan secret key, service role key, serta kata sandi di luar repositori. Login admin memakai Supabase, sehingga akun pemilik website ChatGPT sebelumnya perlu dibuat sebagai pengguna Supabase jika ingin memakai email yang sama.
5. Atur **Authentication → URL Configuration → Site URL** sesuai alamat GitHub Pages milikmu. Jika hanya pengurus yang perlu punya akun, nonaktifkan pendaftaran pengguna baru dan tambahkan akun lewat Dashboard Supabase.

[Supabase Auth dan login kata sandi](https://supabase.com/docs/guides/auth/passwords)

## 2. Terbitkan di GitHub Pages

1. Buat repositori GitHub dan unggah isi folder proyek. File `package.json`, folder `docs/`, dan folder `supabase/` berada di root repo. Jangan unggah `node_modules/`.
2. Di repositori, buka **Settings → Pages**. Pilih **Deploy from a branch**, pilih branch `main` dan folder **/docs**, lalu simpan.
3. Buka alamat yang ditampilkan GitHub setelah deploy. Contoh formatnya `https://USERNAME.github.io/NAMA-REPO/`. Panel admin berada di bagian `#/admin` atau melalui tautan **Admin Konten** di footer.
4. Masuk dengan akun Supabase yang terdaftar sebagai admin. Pilih halaman dan klik **Simpan dan Terbitkan**, lalu buka halaman terkait untuk melihat hasilnya.

[Konfigurasi publishing GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Fitur

- Admin mengelola judul, label navigasi, teks, gambar, tautan, dan bagian tambahan di semua halaman bawaan.
- Galeri Ibadah Sektor menampilkan slider foto terpisah untuk Talitakumi, Imanuel, Siloam, dan Getsemani. Pengunjung dapat menggeser foto di HP, memakai tombol navigasi, atau memutar tayangan otomatis. Urutan slide mengikuti urutan foto di Admin Konten.
- Galeri foto, jadwal ibadah, liturgi, sakramen, dan arsip warta dapat ditambah, diatur ulang, atau dikeluarkan dari daftar.
- Media menerima JPG, PNG, WebP, dan PDF hingga 8 MB. Admin mengunggah MP4 dan WebM hingga 25 MB melalui **Admin Konten → Video Gereja → Unggah Video**. Pengunjung dapat langsung memutar video terbaru dari beranda atau memilih video yang terbit dari Galeri. Unggahan di atas 6 MB memakai TUS.
- Video dapat diganti judulnya, disembunyikan, atau ditampilkan kembali. Tautan pemutaran yang sudah dibuat dapat berlaku sampai 10 menit.
- Pengunjung GitHub Pages dapat melihat konten yang diterbitkan. Supabase membatasi perubahan konten dan unggahan kepada akun yang terdaftar sebagai admin. Media menggunakan URL bertanda tangan dengan waktu kedaluwarsa.

Paket berisi konten bawaan template dan skema untuk proyek Supabase baru. Website ChatGPT tetap berada di alamat semula. Tidak ada pengaturan repositori atau akun Supabase yang perlu dibagikan untuk meninjau demo lokal.

## Saran perubahan

| Prioritas | Saran | Manfaat |
|---|---|---|
| Tinggi | Tampilkan **Ibadah Terdekat** di beranda, dengan tanggal, waktu WIT, lokasi, dan tautan jadwal. | Jemaat dapat menemukan informasi minggu berjalan tanpa menelusuri arsip. |
| Tinggi | Tambahkan **Draf, Pratinjau, dan Riwayat Perubahan** sebelum dashboard dipakai beberapa pengurus. | Pengurus dapat meninjau isi sebelum terbit dan memulihkan versi sebelumnya. |
| Menengah | Pisahkan kategori video menjadi **Ibadah**, **Khotbah**, dan **Kegiatan**. Tambahkan tautan YouTube untuk rekaman panjang yang memang ditujukan bagi publik. | Arsip lebih mudah dicari, dan rekaman panjang tidak perlu dipadatkan ke batas unggah 25 MB. |
| Menengah | Tambahkan filter **bulan dan tahun** pada Warta Jemaat. | Edisi lama tetap mudah ditemukan ketika arsip bertambah. |
