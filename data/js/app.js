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
    json: document.getElementById('state-json'),
    banner: document.getElementById('offline-banner'),
    refill: document.getElementById('refill'),
    offlineBtn: document.getElementById('toggle-offline'),
    controlError: document.getElementById('control-error'),
    targetError: document.getElementById('target-error')
  };

  // Chyba so stručným kódom: OFFLINE = zariadenie neodpovedá,
  // INVALID = zariadenie odmietlo neplatný príkaz
  function deviceError(code, message) {
    var err = new Error(message);
    err.code = code;
    return err;
  }

  /* ---------- Simulované zariadenie ESP8266 ----------
     Má rovnaké rozhranie ako budúce REST API:
       getState()   ~ GET  /api/state
       control(cmd) ~ POST /api/control
     Obe funkcie vracajú Promise, takže neskôr ich stačí
     nahradiť volaním fetch() a zvyšok aplikácie sa nezmení. */
  var device = {
    available: true,                 // false = simulovaný výpadok
    state: L.createInitialState(),   // "fyzický" stav akvária

    // Fyzika beží stále, aj keď sa so zariadením nedá spojiť
    step: function (dt) {
      this.state = L.simulateStep(this.state, dt);
    },

    // Zariadenie posiela stav ako JSON text, rovnako ako to bude cez HTTP
    getState: function () {
      if (!this.available) return Promise.reject(deviceError('OFFLINE', 'Zariadenie neodpovedá.'));
      return Promise.resolve(L.toJSON(this.state));
    },

    control: function (cmd) {
      if (!this.available) {
        return Promise.reject(deviceError('OFFLINE', 'Zariadenie je offline, príkaz sa neodoslal.'));
      }
      var result = L.applyCommand(this.state, cmd);
      if (!result.ok) return Promise.reject(deviceError('INVALID', result.error));
      this.state = result.state;
      return Promise.resolve(L.toJSON(this.state));
    }
  };

  // Posledný známy stav zariadenia, podľa ktorého sa kreslí UI
  var state = L.cloneState(device.state);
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
    el.banner.hidden = state.online;
    document.body.classList.toggle('is-offline', !state.online);
    el.refill.disabled = !state.online;
    el.offlineBtn.textContent = device.available ? 'Simulovať výpadok' : 'Obnoviť spojenie';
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

  var errorTimer = null;

  // Krátke zobrazenie chybového hlásenia (zmizne po 4 s)
  function showError(message) {
    el.controlError.textContent = message;
    el.controlError.hidden = false;
    clearTimeout(errorTimer);
    errorTimer = setTimeout(function () { el.controlError.hidden = true; }, 4000);
  }

  // Prijatie nového stavu zo zariadenia (JSON text) s kontrolou formátu
  function onState(json) {
    var parsed = L.parseState(json);
    if (!parsed.ok) {
      showError('Zariadenie poslalo neplatné dáta: ' + parsed.error);
      return;   // ponecháme posledný platný stav
    }
    state = parsed.value;
    state.online = true;
    state.updatedAt = Date.now();
    render();
  }

  // Chyba komunikácie: pri výpadku prepneme na offline a ponecháme
  // posledné hodnoty. Prekreslenie zároveň vráti prepínače a posuvník
  // na posledný známy stav, ak príkaz neprešiel.
  function onError(err) {
    if (!err || err.code !== 'INVALID') state.online = false;
    render();
  }

  // Jeden krok: fyzika akvária + načítanie stavu bez načítania stránky.
  // Pri výpadku sa stav skúša načítať znova pri každom ďalšom kroku.
  function tick() {
    device.step(TICK_MS / 1000);
    device.getState().then(onState, onError);
  }

  // Odoslanie príkazu na zariadenie; pri chybe sa zobrazí hlásenie
  function send(cmd) {
    return device.control(cmd).then(onState, function (err) {
      showError(err.code === 'INVALID' ? 'Príkaz odmietnutý: ' + err.message : err.message);
      onError(err);
    });
  }

  /* ---------- Ovládacie prvky ---------- */

  // Prepínače zariadení
  L.DEVICES.forEach(function (name) {
    document.getElementById('dev-' + name).addEventListener('change', function (e) {
      send({ type: 'device', name: name, value: e.target.checked });
    });
  });

  // Posuvník: počas ťahania len ukazuje hodnotu, po pustení ju odošle
  // Hodnota z HTML je vždy text, preto ju prevedieme na číslo a overíme
  el.targetSlider.addEventListener('input', function () {
    el.targetValue.textContent = Number(el.targetSlider.value).toFixed(1);
  });
  el.targetSlider.addEventListener('change', function () {
    var check = L.validateTargetTemp(Number(el.targetSlider.value));
    el.targetError.hidden = check.ok;
    if (!check.ok) {
      el.targetError.textContent = check.error;
      renderTarget();   // vrátime posuvník na platnú hodnotu
      return;
    }
    send({ type: 'target', value: check.value });
  });

  // Doplnenie vody
  el.refill.addEventListener('click', function () {
    send({ type: 'refill' });
  });

  // Testovacie tlačidlo: simulovaný výpadok / obnovenie spojenia
  el.offlineBtn.addEventListener('click', function () {
    device.available = !device.available;
    tick();
  });

  render();
  setInterval(tick, TICK_MS);
})();
