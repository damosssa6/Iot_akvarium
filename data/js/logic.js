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
    createInitialState: createInitialState,
    cloneState: cloneState,
    setDevice: setDevice,
    setTargetTemp: setTargetTemp,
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
