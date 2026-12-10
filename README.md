# IoT Akvárium – webový dashboard

**Autor:** Damián Zacharský
**Repozitár:** https://github.com/damosssa6/Iot_akvarium

Školský projekt „IoT Web Dashboard“ pre mikrokontrolér **ESP8266**.
Webová stránka slúži na sledovanie a ovládanie inteligentného akvária.
Senzory aj zariadenia sú zatiaľ **softvérovo simulované**, takže projekt
beží bez fyzickej dosky. Súbory sú však pripravené tak, aby sa neskôr
dali nahrať priamo do ESP8266.

![Screenshot dashboardu](docs/screenshot.png)

## Téma a účel

Akvárium potrebuje stálu teplotu, správne pH a dostatok čistej vody.
Dashboard ukazuje aktuálne hodnoty senzorov, umožňuje zapínať ohrievač,
filter a osvetlenie, nastaviť cieľovú teplotu vody a upozorní, keď je
nejaká hodnota mimo bezpečného rozsahu.

## Funkcie

| Oblasť | Čo dashboard robí |
|---|---|
| Merané veličiny | teplota vody (°C), pH, hladina vody (%), zákal (NTU) |
| Ovládanie | nezávislé zapínanie a vypínanie ohrievača, filtra a osvetlenia, tlačidlo **Doplniť vodu** |
| Cieľová teplota | posuvník 22–30 °C s krokom 0,5 °C; ohrievač hreje, len keď je zapnutý **a** voda je pod cieľovou teplotou |
| Simulácia | každú sekundu sa prepočíta stav: voda chladne k izbovej teplote (21 °C), ohrievač a svetlo ju ohrievajú, bez filtra klesá pH a rastie zákal, voda sa vyparuje (rýchlejšie pri ohreve a svetle), svetlo podporuje fotosyntézu (pH ↑) aj riasy (zákal ↑) |
| Aktualizácia | bez načítania stránky cez `setInterval` (každú 1 s) |
| Stav ako JSON | celý stav zariadenia sa zobrazuje a prenáša ako JSON (pozri nižšie) |
| Varovania | karta senzora zmení farbu (oranžová = mimo bezpečného rozsahu, červená = kritické) a v sekcii Varovania sa vypíše dôvod |
| Kontrola vstupov | odmietne hodnotu mimo rozsahu, `NaN`, `Infinity`, nesprávny typ (napr. text namiesto čísla), neznáme zariadenie a neplatný JSON, a zobrazí hlásenie |
| Výpadok zariadenia | tlačidlo **Simulovať výpadok**: odznak sa prepne na **Offline**, zobrazí sa banner, ovládanie sa vypne, zostanú posledné známe hodnoty a dashboard sa každú sekundu skúša znova spojiť |
| Dizajn | responzívny (mobil, tablet, počítač), tmavá téma, jednotné farby cez CSS premenné, prístupné ovládanie klávesnicou |

### Formát stavu (JSON)

```json
{
  "online": true,
  "sensors": { "temperature": 24.68, "ph": 7.01, "waterLevel": 94.9, "turbidity": 1.84 },
  "devices": { "heater": true, "filter": true, "light": false },
  "targetTemp": 26.5,
  "heating": true,
  "updatedAt": 1796898175196
}
```

Príkazy na ovládanie majú tvar:

```json
{ "type": "device", "name": "heater", "value": true }
{ "type": "target", "value": 26.5 }
{ "type": "refill" }
```

## Technológie

- **HTML5, CSS3, JavaScript (ES5/ES2015)** – bez externých knižníc a bez CDN
- **Node.js LTS** – lokálny server, kontroly, build a testy (len vstavané moduly)
- **node:test** – vstavaný testovací framework Node.js
- **GNU make** – jednotné príkazy pre Windows aj Linux
- **GitHub Actions** – automatická kontrola (CI)

## Štruktúra projektu

```
Iot_akvarium/
├── data/                  # web súbory (neskôr LittleFS na ESP8266)
│   ├── index.html         # štruktúra stránky
│   ├── css/style.css      # responzívne štýly
│   └── js/
│       ├── logic.js       # čistá logika bez DOM (stav, simulácia, validácia)
│       └── app.js         # práca s DOM, vykresľovanie, ovládacie prvky
├── scripts/               # Node.js skripty volané z Makefile
│   ├── serve.js           # lokálny web server (make run)
│   ├── check.js           # kontrola syntaxe a HTML (make check)
│   ├── build.js           # kópia data/ do dist/ (make build)
│   ├── clean.js           # zmazanie dist/ (make clean)
│   └── help.js            # zoznam príkazov (make help)
├── tests/logic.test.js    # testy logiky
├── docs/screenshot.png    # screenshot pre README
├── .github/workflows/ci.yml  # GitHub Actions
├── Makefile
├── .gitignore
└── README.md
```

Logika (`logic.js`) je oddelená od zobrazenia (`app.js`). Vďaka tomu sa
dá tá istá logika použiť v prehliadači aj v Node.js testoch: na konci
súboru je podmienený `module.exports`.

## Inštalácia nástrojov

Potrebné sú **Git**, **Node.js LTS** (verzia 20 alebo novšia) a **GNU make**.

**Windows**
1. Git: https://git-scm.com/download/win
2. Node.js LTS: https://nodejs.org (inštalátor `.msi`)
3. GNU make (ezwinports): stiahni `make-*-without-guile-w32-bin.zip`
   zo https://sourceforge.net/projects/ezwinports/files/, rozbaľ ho
   napr. do `C:\Program Files\make` a pridaj jeho priečinok `bin`
   do premennej `PATH`.

**Ubuntu / Debian**

```bash
sudo apt update
```
```bash
sudo apt install -y git make nodejs npm
```

Kontrola inštalácie:

```bash
node -v
```
```bash
git --version
```
```bash
make --version
```

## Lokálne spustenie

```bash
git clone https://github.com/damosssa6/Iot_akvarium.git
```
```bash
cd Iot_akvarium
```
```bash
make run
```

Otvor v prehliadači **http://localhost:8080**. Server ukončíš klávesmi **Ctrl+C**.
Iný port: `make run PORT=3000`.

Projekt nepotrebuje `npm install`, nemá žiadne závislosti.

**Čo vyskúšať:**
1. Zapni **Ohrievač** a posuň cieľovú teplotu na 28 °C: teplota vody začne stúpať a pri cieli sa ustáli.
2. Vypni **Filter**: pH začne klesať a zákal rásť, po chvíli sa objavia varovania.
3. Klikni na **Doplniť vodu**: hladina sa vráti na 100 %.
4. Klikni na **Simulovať výpadok**: odznak sa zmení na Offline a ovládanie sa vypne. Tlačidlom **Obnoviť spojenie** sa vráti späť.
5. Zmenši okno alebo zapni v prehliadači mobilné zobrazenie (F12 → Ctrl+Shift+M).

## Príkazy Makefile

| Príkaz | Čo robí |
|---|---|
| `make` alebo `make help` | vypíše zoznam príkazov |
| `make run` | spustí lokálny web server pre priečinok `data/` (Node `http`, bez knižníc) |
| `make check` | overí povinné súbory, syntax všetkých JS súborov (`node --check`) a základy HTML (DOCTYPE, `lang`, viewport, párové značky, duplicitné `id`, existencia odkazovaných súborov, zákaz CDN) |
| `make test` | spustí testy cez `node --test` |
| `make build` | skopíruje web súbory z `data/` do `dist/` a vypíše ich veľkosť |
| `make clean` | zmaže priečinok `dist/` |

Všetky ciele sú `.PHONY` a volajú Node.js skripty, preto fungujú rovnako
na Windows aj Linuxe (bez `rm`, `cp`, `mkdir`). Ak niektorý krok zlyhá,
skript skončí nenulovým kódom a `make` aj CI hlásia chybu.

## Testy a CI

```bash
make test
```

V súbore `tests/logic.test.js` je 16 testov, ktoré bežia bez dosky aj
bez prehliadača. Overujú:
- platnosť počiatočného stavu a prevod stavu na JSON a späť,
- odmietnutie neplatného JSON a zlej štruktúry,
- zapnutie a vypnutie zariadenia (mení sa len zvolené zariadenie),
- odmietnutie neznámeho zariadenia, nesprávneho typu a neznámeho príkazu,
- rozsah cieľovej teploty (hranice 22 a 30 °C, mimo rozsahu, `NaN`, text, zaokrúhlenie na 0,5),
- krok simulácie (chladnutie, ohrev len pod cieľom, vplyv filtra, výpar, doplnenie vody, neplatný časový krok),
- varovania pri hodnotách mimo rozsahu.

Šum v simulácii sa v testoch vypína (funkcia `random` vracia 0,5), takže
výsledky sú vždy rovnaké.

**CI:** súbor `.github/workflows/ci.yml` spustí GitHub Actions pri každom
`push` a `pull_request`. Kroky: stiahnutie kódu (`actions/checkout`),
nastavenie Node.js LTS (`actions/setup-node`), `make check`, `make test`,
`make build`. Výsledok je na GitHube v záložke **Actions**.

## Budúce prepojenie s ESP8266

Aplikácia je pripravená tak, aby sa simulácia dala nahradiť skutočným hardvérom:

1. **LittleFS:** obsah priečinka `data/` (alebo `dist/` po `make build`)
   sa v PlatformIO nahrá príkazom `pio run -t uploadfs`. Súbory sú malé
   (spolu asi 32 kB) a rozdelené, aby sa zmestili do flash pamäte.
2. **ESPAsyncWebServer:** ESP8266 bude servírovať statické súbory
   z LittleFS a poskytne REST API:
   - `GET /api/state` vráti aktuálny stav vo formáte JSON uvedenom vyššie,
   - `POST /api/control` prijme príkaz (`device`, `target`, `refill`),
     overí ho rovnakými pravidlami ako `logic.js` a vráti nový stav
     alebo chybu `400 Bad Request`.
3. **Nahradenie simulácie:** v `app.js` má objekt `device` rovnaké
   rozhranie ako budúce API (`getState()` ≈ `GET /api/state`,
   `control(cmd)` ≈ `POST /api/control`) a obe funkcie vracajú `Promise`.
   Stačí ich prepísať na `fetch()`:

   ```js
   getState: () => fetch('/api/state').then(r => r.ok ? r.text() : Promise.reject(r)),
   control: (cmd) => fetch('/api/control', {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify(cmd)
   }).then(r => r.text())
   ```

   Zvyšok aplikácie sa nemení. Chyba siete (`fetch` zlyhá) sa
   automaticky zobrazí ako stav **Offline**.
4. **Senzory na doske:** funkciu `simulateStep` nahradí čítanie
   skutočných senzorov, napríklad DS18B20 (teplota), analógová pH sonda,
   ultrazvukový alebo plavákový senzor hladiny a senzor zákalu.
   Ohrievač, filter a svetlo budú spínať relé na GPIO pinoch.
