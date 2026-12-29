# Catatan Anomali Data Tryout

Dicatat 2026-12-29. Belum diubah, untuk ditindaklanjuti. Format teks sudah dirapikan oleh [clean-format.ts](clean-format.ts) (jalankan `bun to-data/clean-format.ts` dari folder `to`).

## skillacademy-grand-tryout-skd-2026-12 (bimbel.casn)
File: `skillacademy-grand-tryout-skd-2026-12/normalized.json` (sumber mentah: `tiu.json`, `twk.json`, `tkp.json`)

- [ ] TIU 47, 48, 53, 59, 60, 65: teks dan gambar redundan. Urutan gambar sering tidak sesuai urutan soal. Soal 60 punya 10 gambar. Saran: teks sebagai sumber utama, gambar sebagai lampiran.
- [ ] TIU 46–50: opsi berupa gambar saja, tanpa teks.
- [ ] Pembahasan TIU dengan banyak potongan gambar (hasil scraping terpotong): 39 (6), 48 (5), 53 (6), 55 (8), 57 (13), 59 (5), 60 (11), 63 (5), 65 (8).
- [ ] TIU 62: persamaan menyatu karena baris baru hilang di sumber (`2x + y = 13x-2y = 1`, seharusnya dua persamaan). Perbaiki manual.
- [ ] TIU 65: pembahasan menyatu (`4s > 32s > 8`). Perbaiki manual.
- [ ] TIU 53, 54: tabel hanya ada sebagai gambar, teksnya cuma "Perhatikan tabel berikut".

## tryout-skd-cpns-2026-part-06 (jadiasn.id)
File: `tryout-skd-cpns-2026-part-06/normalized.json`

- [x] Tanda `$...$` (sisa LaTeX) sudah dihapus.
- [ ] TIU 58–65: teks digabung dengan gambar, opsi 58–65 berupa gambar saja. Bisa jadi ada tumpang tindih teks dan gambar.
- [ ] Format pembahasan berbeda dari paket lain (markdown `**Jawaban: E**`, `**Pembahasan:**`).

## to-skd-cpns-batch#47
File: `to-skd-cpns-batch#47/normalized.json`

- [ ] TIU 59–65: teks dan gambar bersamaan (kemungkinan redundan).

## road-to-cpns-2026
File: `road-to-cpns-2026/normalized.json`

- [ ] TWK 28: opsi kembar (A = E, C = D). Kunci B. Kemungkinan pengecoh yang disengaja, perlu dicek.

## Sudah diperbaiki (info saja)
- Spasi aneh (`\xa0`, spasi ganda), `$...$`, notasi `√(3)` / `(1)/(n)` / `^(2)`, spasi operator, titik ribuan di TIU, tabel tab menjadi markdown.
- Skillacademy nomor 14 (TWK): pernyataan diberi nomor 1–5.
- Aplikasi: `RichText.tsx` mendukung tabel dan daftar bernomor.
