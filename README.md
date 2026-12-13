# 🍺 Beer Time

Saját fejlesztésű online slot: 6×5 rács, scatter pays, felszálló buborékos tumble, bajor sörcsarnok téma.
Petra, a pincérnő korsójában gyűlik a hab: minden tumble és minden Mini Mug feljebb viszi a szorzót (x1 → x250),
a free spinekben pedig a hab megmarad egészen a Last Callig.

| RTP | Volatilitás | Max win | Bónusz |
|---|---|---|---|
| 96,0% | közepes–magas | 10 000x | Beer Time (10–12 FS), Happy Hour (15 FS), Buy 100x / 400x, Double Draft (2x tét) |

## Állapot

| Lépés | |
|---|---|
| 1. Matek (GDD, szimulátor, hangolás, riport) | ✅ kész |
| 2. Grafika | ✅ kész |
| 3. Hang | ✅ kész |
| 4. Összerakás (engine, szerver, kliens) | ⏳ |
| 5. Csiszolás | ⏳ |

## Dokumentumok

- [`docs/GDD.md`](docs/GDD.md) – game design document: pontos szabályok, döntésnapló, roadmap
- [`math/REPORT.md`](math/REPORT.md) – matematikai riport (1 milliárd pörgetés)
- [`math/config.json`](math/config.json) – a játék összes száma (egyetlen forrás)
- [`client/gallery.html`](client/gallery.html) – grafika és animációk, [`client/sound.html`](client/sound.html) – zenék és effektek
  (önálló build: `node client/tools/build.mjs gallery.html sound.html` → `client/dist/`)

## Matek futtatása

Kell hozzá: Node.js 18+ és gcc.

```bash
node math/tools/report.mjs --scale 0.01   # gyors ellenőrzés (~10 mp)
node math/tools/report.mjs                # teljes riport, 1e9 pörgetés (~10 perc)
node math/tools/tune.mjs                  # újrahangolás a célokra (~20 perc)
```
