# Beer Time – matematikai riport

Matek verzió: **1.0.0** · Generálva: 2026-12-13 22:34 UTC ·
Szimulátor: `math/sim/beer_sim.c` · Konfiguráció: `math/config.json`

Minden összeg az alaptét többszöröse (1x = egy pörgetés tétje). A 95%-os konfidencia-intervallum ±1,96 × standard hiba.

## Összefoglaló

| Mutató | Érték |
|---|---|
| **RTP (alapjáték, teljes szimuláció)** | **95,974%** ± 0,097% (1 000 000 000 kör) |
| RTP (felbontásból, pontosabb) | 95,981% |
| RTP – Double Draft (2x tét) | 96,090% ± 0,170% · felbontásból 95,985% |
| RTP – Buy Beer Time (100x) | 95,993% ± 0,095% |
| RTP – Buy Happy Hour (400x) | 96,078% ± 0,088% |
| Alapjáték / bónusz arány | 64,9% / 35,1% |
| Nyerési gyakoriság (hit rate) | 27,33% (1 : 3,7) |
| Szórás pörgetésenként (SD) | 15,7x → közepes–magas volatilitás |
| Max win | 10 000x · esélye 1 : 446 631 968 pörgetés (felbontásból) · 1 : 99 010 Happy Hour vásárlás · 1 : 1 818 182 Beer Time vásárlás |
| Beer Time (3 scatter) | 1 : 321 pörgetés · átlag 96,0x |
| Beer Time (4 scatter) | 1 : 6959 pörgetés · átlag 251,2x |
| Happy Hour (5+ scatter) | 1 : 284 576 pörgetés · átlag 384,3x |
| Bármely bónusz | 1 : 306 pörgetés · Double Draft módban 1 : 81 |
| This Round's On Me | 1 : 300 pörgetés · átlag 19,6x |

## RTP-felbontás

| Forrás | Alapjáték | Double Draft (2x tét) |
|---|---:|---:|
| Alap pörgetések (tumble + Foam Meter + Mini Mug) | 55,074% | 24,796% |
| This Round's On Me | 6,528% | 3,205% |
| Scatter-kifizetés | 0,703% | 1,401% |
| Beer Time (3 scatter) | 29,931% | 54,931% |
| Beer Time (4 scatter) | 3,610% | 10,955% |
| Happy Hour (5+ scatter) | 0,135% | 0,697% |
| **Összesen** | **95,981%** | **95,985%** |

A felbontás a bónuszok átlagát külön, nagy bónusz-szimulációkból veszi, ezért pontosabb, mint egyetlen kevert futás.
A teljes szimuláció (1 000 000 000 kör, a bónuszokkal együtt lejátszva) ugyanezt adja a konfidencia-intervallumon belül.

## Alapjáték

| Mutató | Érték |
|---|---|
| Nyerő pörgetés | 27,13% |
| Tumble lánc hossza (nyerő lépések) | 0: 72,9% · 1: 18,5% · 2: 5,6% · 3: 1,94% · 4+: 1,11% |
| Átlagos tumble / pörgetés | 0,406 |
| Leghosszabb lánc a szimulációban | 15+ lépés |

### Nyerési eloszlás (alapjáték, körönként, bónusszal együtt)

| Nyeremény | Esély | Gyakoriság | RTP-hozzájárulás |
|---|---:|---:|---:|
| 0 | 72,674% | 1 : 1,4 | 0,00% |
| 0 – 1x | 18,175% | 1 : 5,5 | 6,71% |
| 1 – 2x | 3,674% | 1 : 27 | 5,10% |
| 2 – 5x | 2,942% | 1 : 34 | 9,02% |
| 5 – 10x | 1,222% | 1 : 82 | 8,63% |
| 10 – 20x | 0,584% | 1 : 171 | 8,13% |
| 20 – 50x | 0,465% | 1 : 215 | 13,53% |
| 50 – 100x | 0,138% | 1 : 726 | 9,53% |
| 100 – 250x | 0,088% | 1 : 1138 | 13,36% |
| 250 – 500x | 0,025% | 1 : 4016 | 8,48% |
| 500 – 1 000x | 0,009% | 1 : 10 579 | 6,48% |
| 1 000 – 2 500x | 0,004% | 1 : 25 275 | 5,68% |
| 2 500 – 5 000x | 0,000% | 1 : 268 889 | 1,16% |
| 5 000 – 10 000x | 0,000% | 1 : 3 484 321 | 0,17% |
| 10 000x (max) | 0,000% | 1 : 166 666 667 | 0,01% |

## Bónuszok

| Mutató | Beer Time (3 sc / Buy 100x) | Beer Time (4 sc) | Happy Hour (5+ sc / Buy 400x) |
|---|---:|---:|---:|
| Free spinek / kezdő szorzó | 10 / x1 | 12 / x3 | 15 / x5 |
| Átlagos nyeremény | 96,0x | 251,2x | 384,3x |
| Szórás | 217x | 418x | 567x |
| Lejátszott pörgetés (retriggerrel) | 10,93 | 13,13 | 16,45 |
| Retrigger / bónusz | 0,30 | 0,36 | 0,46 |
| Golden Cap / bónusz | 1,28 | 1,57 | 1,00 |
| Last Call részesedése a nyereményből | 64,5% | 57,2% | 45,5% |
| Foam Meter a Last Callnál (átlag szint) | ~x12 | ~x40 | ~x50 |
| Foam Meter a végén (medián) | x20 | x60 | x75 |
| Eléri az x100-at | 9,2% | 31,1% | 40,0% |
| Eléri az x250-et | 2,61% | 11,64% | 15,89% |
| 20x alatti bónusz | 39,5% | 13,3% | 6,3% |
| 100x feletti bónusz | 23,5% | 52,9% | 68,6% |
| 1 000x feletti bónusz | 1,087% | 5,036% | 9,402% |
| Max win (10 000x) | 1 : 1 818 182 (11 db) | 1 : 294 118 (17 db) | 1 : 99 010 (101 db) |

A Last Call miatt nincs 0x-es bónusz: az utolsó pörgetés garantáltan nyer.

### Buy Beer Time eloszlás (20 000 000 vásárlás)

| Nyeremény | Esély | Gyakoriság | RTP-hozzájárulás |
|---|---:|---:|---:|
| 0 | 0,000% | – | 0,00% |
| 0 – 1x | 2,574% | 1 : 39 | 0,02% |
| 1 – 2x | 3,095% | 1 : 32 | 0,04% |
| 2 – 5x | 7,951% | 1 : 13 | 0,27% |
| 5 – 10x | 10,945% | 1 : 9,1 | 0,82% |
| 10 – 20x | 14,947% | 1 : 6,7 | 2,19% |
| 20 – 50x | 22,650% | 1 : 4,4 | 7,44% |
| 50 – 100x | 14,334% | 1 : 7,0 | 10,27% |
| 100 – 250x | 14,624% | 1 : 6,8 | 22,97% |
| 250 – 500x | 5,524% | 1 : 18 | 18,95% |
| 500 – 1 000x | 2,268% | 1 : 44 | 15,58% |
| 1 000 – 2 500x | 0,989% | 1 : 101 | 14,20% |
| 2 500 – 5 000x | 0,092% | 1 : 1090 | 2,85% |
| 5 000 – 10 000x | 0,007% | 1 : 14 815 | 0,39% |
| 10 000x (max) | 0,000% | 1 : 1 818 182 | 0,01% |

### Buy Happy Hour eloszlás (10 000 000 vásárlás)

| Nyeremény | Esély | Gyakoriság | RTP-hozzájárulás |
|---|---:|---:|---:|
| 0 | 0,000% | – | 0,00% |
| 0 – 1x | 0,035% | 1 : 2896 | 0,00% |
| 1 – 2x | 0,249% | 1 : 401 | 0,00% |
| 2 – 5x | 0,953% | 1 : 105 | 0,01% |
| 5 – 10x | 1,632% | 1 : 61 | 0,03% |
| 10 – 20x | 3,429% | 1 : 29 | 0,13% |
| 20 – 50x | 10,736% | 1 : 9,3 | 0,93% |
| 50 – 100x | 14,340% | 1 : 7,0 | 2,64% |
| 100 – 250x | 27,274% | 1 : 3,7 | 11,35% |
| 250 – 500x | 19,621% | 1 : 5,1 | 17,35% |
| 500 – 1 000x | 12,329% | 1 : 8,1 | 21,54% |
| 1 000 – 2 500x | 7,965% | 1 : 13 | 29,85% |
| 2 500 – 5 000x | 1,331% | 1 : 75 | 10,65% |
| 5 000 – 10 000x | 0,104% | 1 : 961 | 1,56% |
| 10 000x (max) | 0,001% | 1 : 99 010 | 0,03% |

## Paraméterek

### Kifizetési tábla (tét többszöröse, darabszám szerint)

| Szimbólum | 8–9 | 10–11 | 12–14 | 15+ |
|---|---:|---:|---:|---:|
| H1 Stein (Fedeles bajor kőkorsó) | 3 | 8 | 20 | 60 |
| H2 Keg (Hordó) | 1,5 | 4 | 10 | 35 |
| H3 Bottle (Sörösüveg) | 0,9 | 2,4 | 6 | 22 |
| H4 Tap (Csap) | 0,6 | 1,5 | 4,5 | 16 |
| L1 Pretzel (Perec) | 0,4 | 0,9 | 2,2 | 5,5 |
| L2 Hop (Komló) | 0,3 | 0,7 | 1,7 | 4,2 |
| L3 Barley (Árpa) | 0,2 | 0,45 | 1,1 | 2,8 |
| L4 Cap (Kupak) | 0,1 | 0,3 | 0,85 | 2,2 |

Scatter-kifizetés (kakukkos órák száma → x): 3 → 2x · 4 → 5x · 5 → 20x · 6 → 100x

Foam Meter: x1 → x2 → x3 → x5 → x8 → x12 → x20 → x30 → x40 → x50 → x60 → x75 → x100 → x150 → x200 → x250

### Szimbólum-valószínűségek cellánként (%)

| Mód | H1 | H2 | H3 | H4 | L1 | L2 | L3 | L4 | SC | MM | GC |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| base | 8,62 | 9,59 | 10,57 | 11,55 | 12,73 | 13,90 | 15,08 | 15,86 | 1,04 | 1,06 | 0,00 |
| hunt | 8,56 | 9,53 | 10,50 | 11,48 | 12,64 | 13,81 | 14,98 | 15,76 | 1,69 | 1,05 | 0,00 |
| fs | 14,56 | 12,30 | 11,42 | 10,82 | 12,10 | 12,99 | 13,97 | 10,33 | 0,89 | 0,21 | 0,39 |
| hh | 14,61 | 12,34 | 11,45 | 10,86 | 12,15 | 13,03 | 14,02 | 10,37 | 0,89 | 0,07 | 0,20 |

Oszloponként legfeljebb 1 scatter: ha egy oszlopban már van, oda nem kerülhet újabb (a többi szimbólum arányai változatlanok).

Mini Mug értékek (+1 / +2 / +3 / +5 szint) súlyai: base: 60/25/10/5 · hunt: 60/25/10/5 · fs: 75/17/6/2 · hh: 65/22/9/4

This Round's On Me: esély 1/300, lerakott korsók: 8 db (40), 9 db (25), 10 db (17), 11 db (11), 12 db (7)

## Módszer

- Független cellák, súlyozott húzás módonként (base / hunt / fs / hh), oszloponként max. 1 scatter.
- RNG: xoshiro256** szálanként, torzításmentes egész húzással (Lemire). Seedek a `math/results/final.json`-ban.
- A Last Call rácsa feltételes eloszlás: újrahúzás, amíg nincs nyerés (scatter és Golden Cap nélkül).
- A max win (10 000x) körönként érvényes; a bónusz azonnal véget ér, ha eléri.
- Futásméretek: alapjáték 1 000 000 000 kör, Double Draft 300 000 000 kör, Buy Beer Time 20 000 000, 4-scatter bónusz 5 000 000, Buy Happy Hour 10 000 000.
- Teljes futásidő: 7,9 perc, 2 szálon.
