# Beer Time – Game Design Document

> Státusz: **1–3. lépés kész (matek, grafika, hang)** · Matek verzió: 1.0.0 · A számok forrása: `math/config.json`, ellenőrzés: `math/REPORT.md`

## 1. Áttekintés

| | |
|---|---|
| Név | **Beer Time** |
| Típus | Online videó slot, 6×5 rács, scatter pays (8+ azonos bárhol), tumble |
| RTP | **96,0%** (Double Draft és bonus buy is 96,0%) |
| Volatilitás | közepes–magas |
| Max win | **10 000x** a tétre, körönként |
| Platform | mobil portré elsősorban, desktop is · böngésző |
| Nyelv | angol |
| Pénz | demó kredit (10 000-ről indul) |
| Autoplay / turbo | nincs |

Egy mondatban: *egy bajor sörcsarnokban Petra, a pincérnő korsójában gyűlik a hab – minden tumble és minden mini korsó feljebb tolja a szorzót, a free spinekben pedig a hab megmarad, egészen a Last Callig.*

## 2. Téma és arculat

- **Stílus (v2):** letisztult, képregényes – lapos kétszínű (cel) árnyékolás, a fény mindig balról felülről, egyetlen vastag tuskontúr (#17110d), gradiens és fényes „üveg” hatás nélkül. Inspiráció: a Hacksaw-játékok grafikai fegyelme (merész színek, képregényes rajz, minimalista UI) – elemeket nem másolunk.
- **Helyszín:** éjszakai bajor sörcsarnok – boltívek, oszlopok, kék-fehér rombuszos zászlók, égősor. Sötét, visszafogott háttér, hogy a szimbólumok kiugorjanak.
- **Színvilág:** szűk paletta – borostyán sör, krém hab, bajor kék, piros akcent, zöld csak a komlónál; a háttér meleg majdnem-fekete.
- **Betűk:** saját „BLOCK” betűtípus (vastag, keskeny, levágott sarkú nagybetűk), extrudált tuskontúrral; a logó betűiben sör és lecsorgó hab. A UI szövegei rendszer-sans (system-ui).
- **UI:** minimalista alsó sáv (egyenleg / tét / nyeremény, fehér kerek pörgetés gomb), lapos ikonok, borostyán BONUS BUY gomb, Double Draft kapcsoló.
- **Hangulat:** humoros, laza, ünneplős.
- **Karakter:** **Petra** – szőke, koszorúba font hajú pincérnő fehér blúzban és piros dirndlben, mézeskalács-szívvel a nyakában. A kezében lévő nagy üvegkorsó a **Foam Meter**: ahogy nő a szorzó, telik sörrel és habbal. Pózok: alap, kacsintás (nyerés), koccintás (big win / Beer Time), harangozás (Last Call). Ő „fizeti a kört” (This Round's On Me).
- **Logó:** „BEER TIME” a saját BLOCK betűkkel, a betűk felső harmada hab, lecsorgó habcseppekkel.

## 3. Szimbólumok

| ID | Név (játékban) | Magyarul | Szerep |
|---|---|---|---|
| H1 | Stein | fedeles bajor kőkorsó (ónfedéllel) | legértékesebb |
| H2 | Keg | hordó | magas |
| H3 | Bottle | sörösüveg | magas |
| H4 | Tap | csap | magas |
| L1 | Pretzel | perec | alacsony |
| L2 | Hop | komló | alacsony |
| L3 | Barley | árpa | alacsony |
| L4 | Cap | kupak | legalacsonyabb |
| SC | Beer Clock | kakukkos óra, a mutatók a „sörórán” | scatter, free spint indít |
| MM | Mini Mug | kis üvegkorsó, a habon szám: +1 / +2 / +3 / +5 | habot önt Petra korsójába (Foam Meter szintek) |
| GC | Golden Cap | csillogó arany kupak | csak free spinben; a Last Callnál +1 szint |

Vizuális megkülönböztetés: a H1 szürkéskék **kőkorsó ónfedéllel**, a Mini Mug **kicsi átlátszó üvegkorsó** nagy habbal és számmal. A Golden Cap fényes arany, csillaggal – a sima L4 kupak színes, matt.

## 4. Pontos szabályok

Ezek a szabályok kötelezőek a szimulátorra, a JS engine-re és a kliensre egyaránt.

### 4.1 Rács és szimbólumgenerálás
1. 6 oszlop × 5 sor. Minden cella egymástól függetlenül, a **mód súlytáblája** szerint húzódik (`weights.base / hunt / fs / hh`).
2. **Oszloponként legfeljebb 1 kakukkos óra.** Ha az oszlopban már van, az oda kerülő új cellák a scatter nélküli táblából húzódnak (a többi arány változatlan).

### 4.2 Nyerés
3. Bármely fizető szimbólumból 8 vagy több a rácson bárhol → kifizetés a darabszám szerinti sávból: **8–9, 10–11, 12–14, 15+**. Egyszerre több szimbólum is nyerhet, ezek összeadódnak.
4. Egy lépés nyereménye = (az összes nyerő szimbólum kifizetése) × a Foam Meter aktuális szorzója.

### 4.3 Tumble (felszálló buborékok)
5. Nyerés után a nyerő szimbólumok – és a rácson lévő, már kiöntött Mini Mugok és begyűjtött Golden Capek – buborékként felszállnak és kipukkadnak.
6. A megmaradt szimbólumok felfelé úsznak, az üres helyekre alulról buborékolnak fel az újak (4.1 szerint).
7. A kakukkos órák nem pukkadnak ki, a pörgetés végéig a helyükön maradnak.
8. Amíg van nyerés, a folyamat ismétlődik.

### 4.4 Foam Meter (Petra korsója)
9. Szintek: **x1 → x2 → x3 → x5 → x8 → x12 → x20 → x30 → x40 → x50 → x60 → x75 → x100 → x150 → x200 → x250** (plafon).
10. **Minden nyerő tumble-lépés után +1 szint** (a lépés kifizetése még az emelés előtti szorzóval számol).
11. Alapjátékban minden pörgetés **x1-ről indul**. Free spinben a szint **megmarad** pörgetésről pörgetésre.

### 4.5 Mini Mug
12. Amikor leérkezik (kezdő rács vagy feltöltés), **azonnal kiönti** az értékét: +1 / +2 / +3 / +5 szint, még a nyerés kiértékelése előtt. Utána üres korsóként a rácson marad, és a következő nyeréssel kipukkad.
13. Alapjátékban, ha nincs nyerés, a kiöntött hab elvész (a mérő a pörgetés végén nullázódik).

### 4.6 This Round's On Me (alapjáték és Double Draft)
14. Minden pörgetésnél **1/300** eséllyel Petra „fizet egy kört”: a kezdő rács kiértékelése előtt **8–12 Steint** tesz véletlen, nem scatter cellákra (8: 40%, 9: 25%, 10: 17%, 11: 11%, 12: 7%). → garantált nyerés. A letakart Mini Mug nem önt.

### 4.7 Beer Time free spinek
15. A pörgetés (a teljes tumble-lánc) végén számoljuk a kakukkos órákat:

| Órák | Kifizetés | Bónusz | Pörgetés | Kezdő szorzó |
|---|---|---|---|---|
| 3 | 2x | Beer Time | 10 | x1 |
| 4 | 5x | Beer Time | 12 | x3 |
| 5 | 20x | **Happy Hour** | 15 | x5 |
| 6 | 100x | **Happy Hour** | 15 | x5 |

16. **Retrigger** a free spinben: 2 óra → +3 pörgetés, 3 vagy több → +5 pörgetés. Free spinben az órák nem fizetnek, csak retriggerelnek.
17. **Golden Cap**: csak free spinben eshet. Leérkezéskor begyűjtjük (számláló Petra tálcáján), a következő nyeréssel kipukkad.
18. **Last Call** = a bónusz utolsó pörgetése:
    - először minden begyűjtött Golden Cap kiöntődik: **darabonként +1 szint**;
    - ezen a pörgetésen nem eshet kakukkos óra és Golden Cap;
    - **garantált nyerés** (a rácsot addig húzzuk újra, amíg nyerő nem lesz).
19. A Happy Hour ugyanígy működik, saját súlytáblával (`weights.hh`).

### 4.8 Double Draft (2x tét)
20. Kapcsolható mód: a tét duplája, cserébe a kakukkos órák gyakoribbak (`weights.hunt`). Bónuszt ~3,8× gyakrabban hoz (1 : 306 helyett 1 : 81); RTP 96,0%. Bonus buy ilyenkor nem elérhető.

### 4.9 Bonus buy
21. **Buy Beer Time – 100x**: azonnal 10 free spin x1-ről. **Buy Happy Hour – 400x**: azonnal 15 free spin x5-ről. Mindkettő RTP-je 96,0%.

### 4.10 Max win
22. Egy kör (pörgetés + az általa indított bónusz) nyereménye legfeljebb **10 000x**. Ha eléri, a kör azonnal véget ér.

## 5. Matek – célok és eredmény

| | Cél | Eredmény (1 milliárd pörgetés, matek 1.0.0) |
|---|---|---|
| RTP – alapjáték | 96,0% | 95,97% ± 0,10% |
| RTP – Double Draft / Buy Beer Time / Buy Happy Hour | 96,0% | 96,09% / 95,99% / 96,08% (mind ±0,1–0,2%) |
| Alapjáték / bónusz | 65 / 35 | 64,9 / 35,1 |
| Hit rate | 25–30% | 27,3% (1 : 3,7) |
| Szórás pörgetésenként | közepes–magas | 15,7x |
| Bónusz | – | 1 : 306 pörgetés (Double Draftban 1 : 81) |
| Átlagos bónusz | 96x / 384x | Beer Time 96,0x · 4 órás Beer Time 251x · Happy Hour 384x |
| Max win 10 000x | elérhető legyen | 1 : 447 millió pörgetés · 1 : 1,8 millió Beer Time buy · 1 : 99 ezer Happy Hour buy |

A pontos számok (kifizetési tábla, súlyok, gyakoriságok, eloszlások) a `math/REPORT.md`-ben vannak; azt a szimulátor generálja. A generálás és a nyereménykiértékelés helyességét a `math/tools/exactcheck.mjs` egzakt számítással ellenőrzi (alapjáték hit rate: 27,1308% egzakt vs. 27,1280% szimulált 400 millió pörgetésből, z = −1,3).

## 6. Hang

Minden hang élőben szintetizálva (`client/src/audio.js`, Web Audio), hangfájl nélkül. Előnézet: `client/sound.html`.

- **Zene – két saját polka (oompah):** tuba a főütemen, „musette” harmonika-akkord és cin az utóütemen, lábdob, pergő.
  - *Alapjáték:* B-dúr, 116 BPM, klarinét dallam, második körben harangjáték duplázással (16 ütem, végtelenítve).
  - *Bónusz:* F-dúr, 150 BPM, trombita dallam, pergő-felvezetés a kör végén.
- **Effektek:** fa koppanás (pörgetés), landolás, buborékpukkanás (tumble), koccintás (nyerés), sörtöltés gurgulázással (Mini Mug), hab sistergés, kupaknyitás, fémes „ting” (Golden Cap), emelkedő arpeggio (Foam Meter szint), kakukk (óra landol), kézi harang (Last Call), fanfár, tömeg-éljenzés, számláló-ketyegés, UI kattintás.
- **Játékpillanatok:** nyerés = pukkanások + koccintás; Beer Time = 3 kakukk + fanfár + éljenzés, utána bónusz zene; Last Call = harang + kupak-tingek; big win = fanfár + sörtöltés + tömeg + számláló.
- Buszok: zene / effekt külön hangerővel, közös kompresszor és kis „sörcsarnok” zengetés. Karakterhang nincs.

## 7. Animáció és élmény

- **Nagyon „juicy”:** rázkódás, részecskék, hab-fröccs, pattogó szimbólumok, buborékok.
- **Tumble:** a nyerők buborékként felszállnak és kipukkadnak, az újak alulról buborékolnak fel.
- **Foam Meter:** Petra korsója telik; szintugrásnál habhullám, a szám felpattan.
- **Big win:** a hab elönti a képernyőt, a nyeremény felirata felúszik (Big ≥ 20x, Mega ≥ 50x, Epic ≥ 100x – ugyanaz a stílus, egyre több hab).
- **Beer Time indul:** a kakukkos órák kakukkolnak, a képernyőn „IT'S BEER TIME!”.
- **Last Call:** Petra harangot ráz, a Golden Capek egyenként a korsóba repülnek.

## 8. Felület (UI)

- Mobil portré: felül logó + Petra a Foam Meterrel, középen a rács, alul egyenleg / tét / nyeremény és a pörgetés gomb.
- Tét: demó kredit, lépcsők 0,20 – 100. Gombok: Double Draft kapcsoló, Buy Feature menü, paytable / súgó, hang.
- **Kötelező:** paytable és szabályok oldal, RTP és max win kijelzése, **session idő és nettó eredmény** kijelzése (felelős játék).

## 9. Technika

- **Kliens:** Canvas 2D, külső függőség nélkül; minden grafika kódból rajzolva.
- **Engine:** közös JS modul a `math/config.json`-ból, kriptográfiai RNG-vel.
- **Szerver:** Node.js (beépített modulokkal), RGS-szerű API: `/spin`, `/buy`, `/state`. A kimenetelt a szerver dönti el.
- **Demó:** az online linken a kliens ugyanazt az engine-t futtatja helyben.
- **Repó:** `github.com/ssigmike/beer-time`.

## 10. Roadmap

1. ✅ **Matek** – GDD, konfiguráció, C szimulátor, hangolás, 1 milliárd pörgetéses riport.
2. ✅ **Grafika** – v2 letisztult képregényes stílus, saját betűtípus, Petra (`client/gallery.html`).
3. ✅ **Hang** – két saját polka és 16 effekt, szintetizálva (`client/sound.html`).
4. ⏳ **Összerakás** – JS engine (C-vel keresztellenőrizve), Node szerver, kliens, paytable/súgó, felelős játék, publikálás.
5. ⏳ **Csiszolás** – review, mobil tesztek, finomhangolás.

## 11. Döntésnapló

| # | Döntés | Ki | Miért |
|---|---|---|---|
| 1 | Téma: bajor sörcsarnok, vidám cartoon, meleg borostyán, humoros | Mike | kérdőív |
| 2 | 6×5, scatter pays 8+, felszálló buborékos tumble | Mike | kérdőív |
| 3 | RTP 96,0%, 65/35, közepes–magas volatilitás, max win 10 000x | Mike | kérdőív |
| 4 | Foam Meter plafon **x250** (x100 helyett), a felső kifizetések erősebbek | Mike (javaslatomra) | x100-nál a 10 000x gyakorlatilag elérhetetlen volt |
| 5 | Scatter = **kakukkos óra** (az „arany csap” helyett) | Claude – javaslat | a csap már magas szimbólum; az óra illik a „Beer Time” névhez |
| 6 | A Mini Mug (szorzó szimbólum) szinteket önt a Foam Meterbe, nem külön szorzó | Claude – javaslat | egyetlen, átlátható szorzórendszer |
| 7 | Golden Cap külön gyűjthető szimbólum (csak free spinben) | Claude – javaslat | a „kupak” már alacsony szimbólum |
| 8 | Last Callon nem eshet óra és Golden Cap | Claude – javaslat | egyszerű, nincs „Last Call utáni” pörgetés |
| 9 | Bonus hunt neve: **Double Draft** | Claude – javaslat | a „BonusHunt” a Hacksaw elnevezése |
| 10 | Double Draft: 2x tét, ~3,8× bónuszesély (számolt) | Mike / számolás | 96% RTP-hez ennyi jön ki |
| 11 | Retrigger: 2 óra +3, 3+ óra +5 | Mike | az új 3/4/5-ös lépcsőkhöz igazítva |
| 12 | Bónusz ~1/306 pörgetésenként (nem ~1/200) | számolás | 100x buy-ár + 35% bónusz-RTP ezt adja |
| 13 | Sávok: 8–9, 10–11, 12–14, 15+ | Claude | saját, a piacon elterjedt 3 sávtól eltér |
| 14 | Pincérnő neve: **Petra** | Mike | |
| 16 | Hang: élő szintézis (Web Audio), saját polka-dallamok, fájlok nélkül | Claude | nincs függőség, minden kódból |
| 15 | Grafika v2: letisztult, képregényes cel-stílus, saját betűtípus, minimalista UI (Hacksaw-ihletésű, nem másolt) | Mike | a v1 túl „gagyi” volt |
