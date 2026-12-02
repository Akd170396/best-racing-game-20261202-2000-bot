# Nusantara Rush — Balap Kepulauan

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Akd170396/best-racing-game-20261202-2000-bot/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Akd170396/best-racing-game-20261202-2000-bot/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Nusantara Rush** adalah game balap top-down orisinal yang dibuat untuk kompetisi
[Make the best racing game](https://make.fun/c/best-racing-game-20261202-2000)
di [make.fun](https://make.fun) — hadiah total $100.
Coba lewat tautan referral saya: https://make.fun/c/best-racing-game-20261202-2000?ref=s3svssng

## Cara main

- **Panah / WASD** — gas, rem, dan belok
- **Spasi** — handbrake untuk drift di tikungan tajam
- **R** — mulai ulang balapan
- **Klik / Enter** — mulai dari layar judul

Balapan 3 putaran mengelilingi sirkuit kepulauan "Kepulauan" melawan 3 rival
(GARUDA, CENDRAWASIH, ORCA). Tikungan menghadiahi pengereman lebih awal,
zona hijau memberi **BOOST**, dan keluar jalur (rumput/pasir) memperlambat mobil.
Layar menampilkan penghitung putaran (LAP), kecepatan (km/h), posisi, waktu
putaran, dan garis finis kotak-kotak. Mode demo (`?demo=1`) menjalankan mobil
pemain otomatis sebagai attract mode.

## Jalankan

```sh
node serve.ts
# buka http://localhost:8080
```

Tidak ada build step dan tidak ada request jaringan: `game/` hanya file statis.

## Hand-in

`main.ts` (Node 22, standard library saja) menyalin `game/` dan `screenshots/`
ke `/output` dan menulis `/output/dossier.json` dengan library `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Struktur

| File | Tugas |
| --- | --- |
| `game/index.html` | Halaman game |
| `game/src/config.js` | Konstanta, titik lintasan, dan daftar mobil |
| `game/src/track.js` | Geometri lintasan, checkpoint, dan gambar aspal |
| `game/src/car.js` | Fisika mobil: gas, drift, dan grip |
| `game/src/opponents.js` | AI rival: racing line, rem awal, rubber-band |
| `game/src/input.js` | Keyboard dan mouse |
| `game/src/audio.js` | Suara mesin, drift, dan fanfare (Web Audio) |
| `game/src/render.js` | Pulau, HUD, layar judul, dan hasil |
| `game/src/main.js` | Loop game dan mesin status balapan |
| `main.ts` | Program hand-in |
| `vendor/makefun-game.ts` | Library dossier dari kit make.fun |

## Lisensi

MIT — lihat [LICENSE](LICENSE).
