/* =========================================================
   IoT Akvárium – práca s DOM a vykresľovanie
   Logiku berie z logic.js (window.AquariumLogic).
   ========================================================= */
(function () {
  'use strict';

  var L = window.AquariumLogic;

  // Odkazy na prvky stránky (hľadáme ich len raz)
  var el = {
    connStatus: document.getElementById('conn-status'),
    lastUpdate: document.getElementById('last-update'),
    targetSlider: document.getElementById('target-temp'),
    targetValue: document.getElementById('target-value'),
    alerts: document.getElementById('alerts'),
    json: document.getElementById('state-json')
  };

  // Aktuálny stav zariadenia (jediný zdroj pravdy pre UI)
  var state = L.createInitialState();
  state.updatedAt = Date.now();

  // Formátovanie čísla na pevný počet desatinných miest
  function fmt(value, digits) {
    return typeof value === 'number' && isFinite(value) ? value.toFixed(digits) : '--';
  }

  // Počet desatinných miest pre zobrazenie jednotlivých senzorov
  var DIGITS = { temperature: 1, ph: 2, waterLevel: 1, turbidity: 1 };

  // Vykreslenie kariet senzorov + farba podľa rozsahu
  function renderSensors() {
    Object.keys(L.SENSORS).forEach(function (name) {
      var value = state.sensors[name];
      document.getElementById('s-' + name).textContent = fmt(value, DIGITS[name]);
      var card = document.querySelector('[data-sensor="' + name + '"]');
      var status = L.sensorStatus(name, value);
      card.classList.toggle('warn', status === 'warn');
      card.classList.toggle('danger', status === 'danger');
    });
  }

  // Vykreslenie prepínačov a textu ZAP/VYP
  function renderDevices() {
    L.DEVICES.forEach(function (name) {
      var on = state.devices[name];
      var input = document.getElementById('dev-' + name);
      var label = document.getElementById('st-' + name);
      input.checked = on;
      input.disabled = !state.online;
      label.textContent = on ? 'ZAP' : 'VYP';
      label.classList.toggle('on', on);
    });
  }

  // Vykreslenie cieľovej teploty
  function renderTarget() {
    el.targetSlider.value = state.targetTemp;
    el.targetSlider.disabled = !state.online;
    el.targetValue.textContent = fmt(state.targetTemp, 1);
  }

  // Vykreslenie zoznamu varovaní
  function renderAlerts() {
    var alerts = L.getAlerts(state);
    el.alerts.innerHTML = '';
    if (alerts.length === 0) {
      addAlert('alert-ok', 'Všetky hodnoty sú v bezpečnom rozsahu.');
      return;
    }
    alerts.forEach(function (a) {
      addAlert(a.level === 'danger' ? 'alert-danger' : 'alert-warn', a.message);
    });
  }

  function addAlert(cls, text) {
    var li = document.createElement('li');
    li.className = cls;
    li.textContent = text;   // textContent = bezpečné voči HTML injekcii
    el.alerts.appendChild(li);
  }

  // Stav spojenia a čas aktualizácie
  function renderConnection() {
    el.connStatus.textContent = state.online ? 'Online' : 'Offline';
    el.connStatus.classList.toggle('online', state.online);
    el.connStatus.classList.toggle('offline', !state.online);
    if (state.updatedAt) {
      el.lastUpdate.textContent = new Date(state.updatedAt).toLocaleTimeString('sk-SK');
    }
  }

  // Prekreslenie celej stránky podľa stavu
  function render() {
    renderConnection();
    renderSensors();
    renderDevices();
    renderTarget();
    renderAlerts();
    el.json.textContent = L.toJSON(state);
  }

  /* ---------- Periodická aktualizácia ---------- */

  var TICK_MS = 1000;   // interval aktualizácie (1 s)

  // Jeden krok: simulácia senzorov a prekreslenie bez načítania stránky
  function tick() {
    state = L.simulateStep(state, TICK_MS / 1000);
    state.updatedAt = Date.now();
    render();
  }

  render();
  setInterval(tick, TICK_MS);
})();
