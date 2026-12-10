/* =========================================================
   IoT Akvárium – čistá logika (bez DOM)
   Funguje v prehliadači (window.AquariumLogic) aj v Node.js
   (require('./logic.js')), aby sa dala testovať bez dosky.
   Funkcie stav nemenia – vždy vracajú nový objekt.
   ========================================================= */
(function (root) {
  'use strict';

  /* ---------- Konštanty ---------- */

  // Zariadenia, ktoré sa dajú nezávisle zapínať a vypínať
  var DEVICES = ['heater', 'filter', 'light'];

  // Povolený rozsah posuvníka cieľovej teploty (°C)
  var TARGET_TEMP = { min: 22, max: 30, step: 0.5 };

  // Bezpečné rozsahy (mimo nich = varovanie) a kritické hranice
  // (mimo nich = nebezpečenstvo) pre každý senzor
  var SENSORS = {
    temperature: { label: 'Teplota vody', unit: '°C',  safe: [24, 28],   critical: [22, 30] },
    ph:          { label: 'pH',           unit: '',    safe: [6.5, 7.5], critical: [6, 8] },
    waterLevel:  { label: 'Hladina vody', unit: '%',   safe: [80, 100],  critical: [70, 100] },
    turbidity:   { label: 'Zákal',        unit: 'NTU', safe: [0, 5],     critical: [0, 10] }
  };

  /* ---------- Stav zariadenia ---------- */

  // Počiatočný stav akvária – rovnaký tvar bude mať odpoveď
  // budúceho REST API GET /api/state na ESP8266
  function createInitialState() {
    return {
      online: true,
      sensors: { temperature: 24.5, ph: 7.0, waterLevel: 95, turbidity: 2.0 },
      devices: { heater: false, filter: true, light: false },
      targetTemp: 25,
      heating: false,      // či ohrievač práve reálne hreje
      updatedAt: null      // čas poslednej aktualizácie (ms)
    };
  }

  // Hlboká kópia stavu (stav obsahuje len JSON-kompatibilné dáta)
  function cloneState(state) {
    return JSON.parse(JSON.stringify(state));
  }

  // Zapne alebo vypne jedno zariadenie
  function setDevice(state, name, on) {
    var next = cloneState(state);
    next.devices[name] = on;
    return next;
  }

  // Nastaví cieľovú teplotu vody
  function setTargetTemp(state, value) {
    var next = cloneState(state);
    next.targetTemp = value;
    return next;
  }

  // Doplnenie vody do plnej hladiny (čerstvá voda mierne zriedi zákal)
  function refillWater(state) {
    var next = cloneState(state);
    next.sensors.waterLevel = 100;
    next.sensors.turbidity = Math.max(0, next.sensors.turbidity * 0.8);
    return next;
  }

  // Spracovanie príkazu z UI – rovnaký tvar bude mať telo
  // budúceho REST API POST /api/control na ESP8266:
  //   { type: 'device', name: 'heater', value: true }
  //   { type: 'target', value: 26.5 }
  //   { type: 'refill' }
  // Vracia { ok: true, state } alebo { ok: false, error }.
  function applyCommand(state, cmd) {
    switch (cmd.type) {
      case 'device': return { ok: true, state: setDevice(state, cmd.name, cmd.value) };
      case 'target': return { ok: true, state: setTargetTemp(state, cmd.value) };
      case 'refill': return { ok: true, state: refillWater(state) };
      default: return { ok: false, error: 'Neznámy príkaz.' };
    }
  }

  /* ---------- Simulácia senzorov ---------- */

  // Parametre fyzikálneho modelu (zrýchlené, aby bolo zmeny vidno hneď)
  var SIM = {
    roomTemp: 21,          // izbová teplota, ku ktorej voda chladne
    coolingRate: 0.005,    // rýchlosť chladnutia (podiel rozdielu za sekundu)
    heaterPower: 0.06,     // ohrev v °C za sekundu
    lightHeat: 0.005,      // osvetlenie mierne ohrieva vodu
    phNeutral: 7.0,        // pH, ku ktorému vodu vracia filter
    phFilterRate: 0.02,    // ako rýchlo filter stabilizuje pH
    phDropNoFilter: 0.004, // bez filtra sa voda okysľuje
    phLightRise: 0.002,    // rastliny pri svetle zvyšujú pH (fotosyntéza)
    evaporation: 0.01,     // základný výpar v % za sekundu
    evapHeating: 0.01,     // ohrev zvyšuje výpar
    evapLight: 0.005,      // svetlo zvyšuje výpar
    turbFilterRate: 0.03,  // filter čistí vodu (podiel za sekundu)
    turbRise: 0.02,        // bez filtra voda kalnie
    turbAlgae: 0.004,      // svetlo podporuje rast rias
    turbMin: 0.5           // filter nedokáže vodu vyčistiť úplne
  };

  // Obmedzenie hodnoty do intervalu <min, max>
  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  // Zaokrúhlenie na daný počet desatinných miest
  function round(value, digits) {
    var f = Math.pow(10, digits);
    return Math.round(value * f) / f;
  }

  // Jeden krok simulácie o dĺžke dt sekúnd.
  // random je voliteľná funkcia (0..1) – v testoch sa dá nahradiť,
  // aby bol výsledok predvídateľný (0.5 = žiadny šum).
  function simulateStep(state, dt, random) {
    var rnd = random || Math.random;
    var noise = function (amp) { return (rnd() - 0.5) * 2 * amp; };
    var next = cloneState(state);
    var s = next.sensors;
    var d = next.devices;

    // Ohrievač hreje, len keď je zapnutý a voda je pod cieľovou teplotou
    next.heating = d.heater && s.temperature < next.targetTemp;

    // Teplota: chladnutie k izbovej + ohrev + svetlo + šum
    s.temperature += (SIM.roomTemp - s.temperature) * SIM.coolingRate * dt;
    if (next.heating) s.temperature += SIM.heaterPower * dt;
    if (d.light) s.temperature += SIM.lightHeat * dt;
    s.temperature += noise(0.02);

    // pH: filter stabilizuje, bez filtra klesá, svetlo ho zvyšuje
    if (d.filter) s.ph += (SIM.phNeutral - s.ph) * SIM.phFilterRate * dt;
    else s.ph -= SIM.phDropNoFilter * dt;
    if (d.light) s.ph += SIM.phLightRise * dt;
    s.ph += noise(0.003);

    // Hladina: výpar, rýchlejší pri ohreve a svetle
    var evap = SIM.evaporation;
    if (next.heating) evap += SIM.evapHeating;
    if (d.light) evap += SIM.evapLight;
    s.waterLevel -= evap * dt;

    // Zákal: filter čistí, bez filtra a pri svetle rastie
    if (d.filter) s.turbidity -= (s.turbidity - SIM.turbMin) * SIM.turbFilterRate * dt;
    else s.turbidity += SIM.turbRise * dt;
    if (d.light) s.turbidity += SIM.turbAlgae * dt;

    // Fyzikálne hranice a zaokrúhlenie
    s.temperature = round(clamp(s.temperature, 0, 45), 3);
    s.ph = round(clamp(s.ph, 0, 14), 3);
    s.waterLevel = round(clamp(s.waterLevel, 0, 100), 3);
    s.turbidity = round(clamp(s.turbidity, 0, 50), 3);
    return next;
  }

  /* ---------- JSON ---------- */

  // Prevod stavu na JSON text (napr. na odoslanie cez API)
  function toJSON(state) {
    return JSON.stringify(state, null, 2);
  }

  // Načítanie stavu z JSON textu
  function fromJSON(text) {
    return JSON.parse(text);
  }

  /* ---------- Vyhodnotenie hodnôt ---------- */

  // Vráti 'ok', 'warn' alebo 'danger' podľa rozsahov senzora
  function sensorStatus(name, value) {
    var s = SENSORS[name];
    if (!s || typeof value !== 'number' || !isFinite(value)) return 'danger';
    if (value < s.critical[0] || value > s.critical[1]) return 'danger';
    if (value < s.safe[0] || value > s.safe[1]) return 'warn';
    return 'ok';
  }

  // Zoznam varovaní pre všetky senzory mimo bezpečného rozsahu
  function getAlerts(state) {
    var alerts = [];
    Object.keys(SENSORS).forEach(function (name) {
      var value = state.sensors[name];
      var level = sensorStatus(name, value);
      if (level === 'ok') return;
      var s = SENSORS[name];
      var dir = value < s.safe[0] ? 'nízka' : 'vysoká';
      alerts.push({
        sensor: name,
        level: level,
        message: s.label + ': ' + dir + ' hodnota ' + value + (s.unit ? ' ' + s.unit : '') +
          ' (bezpečne ' + s.safe[0] + '–' + s.safe[1] + ')'
      });
    });
    return alerts;
  }

  /* ---------- Export (prehliadač aj Node.js) ---------- */
  var api = {
    DEVICES: DEVICES,
    TARGET_TEMP: TARGET_TEMP,
    SENSORS: SENSORS,
    SIM: SIM,
    clamp: clamp,
    simulateStep: simulateStep,
    createInitialState: createInitialState,
    cloneState: cloneState,
    setDevice: setDevice,
    setTargetTemp: setTargetTemp,
    refillWater: refillWater,
    applyCommand: applyCommand,
    toJSON: toJSON,
    fromJSON: fromJSON,
    sensorStatus: sensorStatus,
    getAlerts: getAlerts
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;          // Node.js (testy)
  } else {
    root.AquariumLogic = api;      // prehliadač
  }
})(typeof window !== 'undefined' ? window : this);
