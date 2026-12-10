/* =========================================================
   Testy čistej logiky (data/js/logic.js)
   Spustenie: make test   alebo   node --test tests/logic.test.js
   Nepotrebujú dosku ESP8266 ani prehliadač.
   ========================================================= */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../data/js/logic.js');

// Náhodný šum vypneme: random() = 0.5 znamená nulový šum,
// takže výsledky simulácie sú vždy rovnaké
const noNoise = () => 0.5;

// Pomocná funkcia: n krokov simulácie po 1 s
function run(state, seconds) {
  let s = state;
  for (let i = 0; i < seconds; i++) s = L.simulateStep(s, 1, noNoise);
  return s;
}

/* ---------- Stav a JSON ---------- */

test('počiatočný stav je platný a obsahuje senzory aj zariadenia', () => {
  const s = L.createInitialState();
  assert.equal(L.validateState(s).ok, true);
  assert.deepEqual(Object.keys(s.devices), ['heater', 'filter', 'light']);
  assert.ok(Object.keys(s.sensors).length >= 3);
});

test('stav sa dá previesť na JSON a späť bez zmeny', () => {
  const s = L.setDevice(L.createInitialState(), 'light', true);
  const text = L.toJSON(s);
  assert.equal(typeof text, 'string');
  const parsed = L.parseState(text);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.value, s);
});

test('parseState odmietne neplatný JSON a zlú štruktúru', () => {
  assert.equal(L.parseState('{toto nie je json').ok, false);
  assert.equal(L.parseState('{"sensors":{}}').ok, false);
  assert.equal(L.parseState(42).ok, false);
  const bad = L.createInitialState();
  bad.sensors.ph = 'sedem';
  assert.equal(L.parseState(JSON.stringify(bad)).ok, false);
});

/* ---------- Zariadenia ---------- */

test('zapnutie zariadenia zmení len jeho stav a nemení pôvodný objekt', () => {
  const s = L.createInitialState();
  const next = L.setDevice(s, 'heater', true);
  assert.equal(next.devices.heater, true);
  assert.equal(next.devices.filter, s.devices.filter);
  assert.equal(next.devices.light, s.devices.light);
  assert.equal(s.devices.heater, false, 'pôvodný stav musí zostať nezmenený');
});

test('neznáme zariadenie alebo nesprávny typ hodnoty sa odmietne', () => {
  const s = L.createInitialState();
  assert.throws(() => L.setDevice(s, 'pumpa', true), TypeError);
  assert.throws(() => L.setDevice(s, 'heater', 'on'), TypeError);
  assert.throws(() => L.setDevice(s, 'heater', 1), TypeError);
  const r = L.applyCommand(s, { type: 'device', name: 'pumpa', value: true });
  assert.equal(r.ok, false);
  assert.match(r.error, /Neznáme zariadenie/);
});

test('neplatný alebo neznámy príkaz vráti chybu namiesto pádu', () => {
  const s = L.createInitialState();
  assert.equal(L.applyCommand(s, null).ok, false);
  assert.equal(L.applyCommand(s, 'heater').ok, false);
  assert.equal(L.applyCommand(s, { type: 'reboot' }).ok, false);
});

/* ---------- Cieľová teplota ---------- */

test('cieľová teplota prijme hranice rozsahu 22 a 30 °C', () => {
  const s = L.createInitialState();
  assert.equal(L.setTargetTemp(s, 22).targetTemp, 22);
  assert.equal(L.setTargetTemp(s, 30).targetTemp, 30);
});

test('cieľová teplota mimo rozsahu sa odmietne', () => {
  const s = L.createInitialState();
  assert.throws(() => L.setTargetTemp(s, 21.5), RangeError);
  assert.throws(() => L.setTargetTemp(s, 30.5), RangeError);
  assert.equal(L.applyCommand(s, { type: 'target', value: 100 }).ok, false);
});

test('cieľová teplota odmietne NaN, Infinity, text a null', () => {
  for (const bad of [NaN, Infinity, '26', null, undefined, {}]) {
    assert.equal(L.validateTargetTemp(bad).ok, false, 'hodnota: ' + String(bad));
  }
});

test('cieľová teplota sa zaokrúhli na krok 0,5 °C', () => {
  assert.equal(L.validateTargetTemp(26.3).value, 26.5);
  assert.equal(L.validateTargetTemp(26.2).value, 26);
});

/* ---------- Simulácia ---------- */

test('bez ohrievača voda chladne smerom k izbovej teplote', () => {
  const s = L.createInitialState();
  const later = run(s, 60);
  assert.ok(later.sensors.temperature < s.sensors.temperature);
  assert.ok(later.sensors.temperature > L.SIM.roomTemp);
  assert.equal(later.heating, false);
});

test('ohrievač hreje len pod cieľovou teplotou', () => {
  let s = L.setDevice(L.createInitialState(), 'heater', true);
  s = L.setTargetTemp(s, 28);
  const warmer = L.simulateStep(s, 1, noNoise);
  assert.equal(warmer.heating, true);
  assert.ok(warmer.sensors.temperature > s.sensors.temperature);

  // Teplota sa ustáli okolo cieľa a neprekročí ho výrazne
  const later = run(s, 600);
  assert.ok(Math.abs(later.sensors.temperature - 28) < 0.2);

  // Nad cieľom ohrievač nehreje, aj keď je zapnutý
  const hot = L.setTargetTemp(later, 22);
  assert.equal(L.simulateStep(hot, 1, noNoise).heating, false);
});

test('bez filtra klesá pH a rastie zákal, s filtrom sa voda čistí', () => {
  const s = L.createInitialState();
  const noFilter = run(L.setDevice(s, 'filter', false), 60);
  assert.ok(noFilter.sensors.ph < s.sensors.ph);
  assert.ok(noFilter.sensors.turbidity > s.sensors.turbidity);

  const filtered = run(L.setDevice(noFilter, 'filter', true), 60);
  assert.ok(filtered.sensors.turbidity < noFilter.sensors.turbidity);
  assert.ok(filtered.sensors.ph > noFilter.sensors.ph);
});

test('voda sa vyparuje, svetlo výpar zrýchli a doplnenie vráti 100 %', () => {
  const s = L.createInitialState();
  const dark = run(s, 100);
  const lit = run(L.setDevice(s, 'light', true), 100);
  assert.ok(dark.sensors.waterLevel < s.sensors.waterLevel);
  assert.ok(lit.sensors.waterLevel < dark.sensors.waterLevel);
  assert.equal(L.refillWater(dark).sensors.waterLevel, 100);
});

test('neplatný časový krok simulácie stav nezmení', () => {
  const s = L.createInitialState();
  for (const dt of [0, -5, NaN, '1']) {
    assert.deepEqual(L.simulateStep(s, dt, noNoise), s);
  }
});

/* ---------- Varovania ---------- */

test('hodnoty mimo rozsahu vytvoria varovanie správnej úrovne', () => {
  assert.equal(L.sensorStatus('temperature', 25), 'ok');
  assert.equal(L.sensorStatus('temperature', 23), 'warn');
  assert.equal(L.sensorStatus('temperature', 31), 'danger');
  assert.equal(L.sensorStatus('ph', NaN), 'danger');

  const s = L.createInitialState();
  assert.equal(L.getAlerts(s).length, 0);
  s.sensors.waterLevel = 60;
  const alerts = L.getAlerts(s);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].sensor, 'waterLevel');
  assert.equal(alerts[0].level, 'danger');
});
