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
| 4. Összerakás (engine, szerver, kliens) | ✅ kész |
| 5. Csiszolás | ⏳ |

## Játék

Kell hozzá: Node.js 20+ (függőség nincs, `npm install` sem kell).

```bash
node server/server.mjs                 # szerver mód: http://localhost:8080 (a szerver dönt, ott az egyenleg)
node client/tools/build.mjs            # önálló demó: client/dist/index.html (dupla katt, szerver nélkül)
```

Vezérlés: koppintás / kattintás, Space vagy Enter = pörgetés és továbblépés. Demó kredittel megy, pénz nincs benne.

## Tesztek

```bash
node engine/test/validate.test.mjs     # 88 000 kör visszajátszása és ellenőrzése + RNG teszt (~10 mp)
node server/test/api.test.mjs          # szerver API: egyenleg, hibák, biztonság (1218 ellenőrzés)
node engine/test/crosscheck.mjs        # JS engine vs. C szimulátor statisztikai egyezés (~3 perc)
```

## Matek futtatása

Kell hozzá: Node.js 20+ és gcc.

```bash
node math/tools/report.mjs --scale 0.01   # gyors ellenőrzés (~10 mp)
node math/tools/report.mjs                # teljes riport, 1e9 pörgetés (~10 perc)
node math/tools/tune.mjs                  # újrahangolás a célokra (~20 perc)
```

## Dokumentumok és felépítés

- [`docs/GDD.md`](docs/GDD.md) – game design document: pontos szabályok, döntésnapló, roadmap
- [`math/REPORT.md`](math/REPORT.md) – matematikai riport (1 milliárd pörgetés)
- [`math/config.json`](math/config.json) – a játék összes száma (egyetlen forrás)
- `engine/` – a játék motorja (szabályok, kriptográfiai RNG, kör-ellenőrző), a szerver és a kliens is ezt használja
- `server/` – Node szerver, RGS-szerű API
- `client/` – a játék (`index.html`, `src/`), [`gallery.html`](client/gallery.html) – grafika, [`sound.html`](client/sound.html) – hangok;
  `node client/tools/build.mjs` → önálló fájlok a `client/dist/` mappában
