const MESES_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

function getCurrentMonthKey(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function getIsoDateLocal(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatMonthKeyLabel(monthKey) {
  if (!monthKey || !monthKey.includes('-')) return 'Mes actual';
  const [y, m] = monthKey.split('-').map(Number);
  return `${MESES_ES[m - 1] || ''} ${y}`;
}

// Estado inicial vacío para nuevos usuarios
const DEFAULT_STATE = {
  theme: 'light',
  userName: 'Usuario Financierito',
  activeMonth: getCurrentMonthKey(),
  showNewMonthBanner: false,
  canAdvanceMonthlyOnBanner: false,
  sueldo: 0,
  historialMeses: [],
  pagos: [],
  ahorros: [],
  notas: [],
  recordatorios: [],
  feedback: [],
  cotizaciones: {
    oficial: { compra: 1580, venta: 1630, trend: 'Hoy' },
    blue: { compra: 1660, venta: 1680, trend: 'Hoy' },
    mep: { compra: 1657.4, venta: 1658, trend: 'Hoy' },
    ultimaActualizacion: 'Valores de referencia'
  }
};

// Rutas de los logos de Simón según el tema
const LOGOS = {
  light: 'simonfinancieritomodoclaro.png',
  dark: 'simonfinancieritomodooscuro.png'
};

// Rango permitido del calendario: Diciembre 2026 (2026-11) a Diciembre 2027 (2027-11)
const CALENDAR_MONTHS = [
  { year: 2026, month: 11, label: 'Diciembre 2026' },
  { year: 2027, month: 0,  label: 'Enero 2027' },
  { year: 2027, month: 1,  label: 'Febrero 2027' },
  { year: 2027, month: 2,  label: 'Marzo 2027' },
  { year: 2027, month: 3,  label: 'Abril 2027' },
  { year: 2027, month: 4,  label: 'Mayo 2027' },
  { year: 2027, month: 5,  label: 'Junio 2027' },
  { year: 2027, month: 6,  label: 'Julio 2027' },
  { year: 2027, month: 7,  label: 'Agosto 2027' },
  { year: 2027, month: 8,  label: 'Septiembre 2027' },
  { year: 2027, month: 9,  label: 'Octubre 2027' },
  { year: 2027, month: 10, label: 'Noviembre 2027' },
  { year: 2027, month: 11, label: 'Diciembre 2027' }
];

function getInitialCalendarIndex() {
  const hoy = new Date();
  const idx = CALENDAR_MONTHS.findIndex(
    item => item.year === hoy.getFullYear() && item.month === hoy.getMonth()
  );
  return idx !== -1 ? idx : 0;
}

let currentCalIndex = getInitialCalendarIndex();
let lastRenderedDayKey = getIsoDateLocal();
let state = loadState();

function loadState() {
  const saved = localStorage.getItem('financierito_data');
  if (!saved) return structuredClone(DEFAULT_STATE);
  const parsed = JSON.parse(saved);

  if (!parsed.cotizaciones || typeof parsed.cotizaciones.blue === 'number') {
    parsed.cotizaciones = structuredClone(DEFAULT_STATE.cotizaciones);
  }
  if (!Array.isArray(parsed.ahorros)) parsed.ahorros = [];
  if (!Array.isArray(parsed.historialMeses)) parsed.historialMeses = [];
  if (!parsed.activeMonth) parsed.activeMonth = getCurrentMonthKey();

  return parsed;
}

function saveState() {
  localStorage.setItem('financierito_data', JSON.stringify(state));
  renderAll();
}

// DETECCIÓN AUTOMÁTICA DE INICIO DE NUEVO MES
function checkMonthlyRollover(targetMonthKey = getCurrentMonthKey()) {
  if (state.activeMonth && state.activeMonth !== targetMonthKey) {
    const activosPrevios = state.pagos.filter(p => p.actual < p.total);
    const comprometidoPrevio = activosPrevios.reduce((acc, p) => acc + p.monto, 0);
    const netoPrevio = Math.max(0, state.sueldo - comprometidoPrevio);

    if (state.sueldo > 0 || comprometidoPrevio > 0) {
      state.historialMeses.unshift({
        id: Date.now(),
        mesKey: state.activeMonth,
        mesLabel: formatMonthKeyLabel(state.activeMonth),
        sueldo: state.sueldo,
        comprometido: comprometidoPrevio,
        neto: netoPrevio
      });
      state.historialMeses.sort((a, b) => b.mesKey.localeCompare(a.mesKey));
    }

    const tieneMensualesActivos = activosPrevios.some(p => p.frecuencia === 'Mensual');
    state.activeMonth = targetMonthKey;
    state.sueldo = 0;
    state.showNewMonthBanner = true;
    state.canAdvanceMonthlyOnBanner = tieneMensualesActivos;

    const [y, m] = targetMonthKey.split('-').map(Number);
    const calIdx = CALENDAR_MONTHS.findIndex(item => item.year === y && item.month === m - 1);
    if (calIdx !== -1) currentCalIndex = calIdx;

    saveState();
  }
}

function dismissNewMonthBanner() {
  state.showNewMonthBanner = false;
  saveState();
}

function avanzarCuotasMensualesMasivo() {
  let actualizadas = 0;
  state.pagos.forEach(p => {
    if (p.frecuencia === 'Mensual' && p.actual < p.total) {
      p.actual += 1;
      actualizadas++;
    }
  });
  state.canAdvanceMonthlyOnBanner = false;
  saveState();
  if (actualizadas > 0) {
    alert(`¡Listo! Se sumó +1 cuota paga en ${actualizadas} pago(s) mensual(es).`);
  }
}

function simularCambioDeMes() {
  const [y, m] = state.activeMonth.split('-').map(Number);
  const nextDate = new Date(y, m, 1);
  const nextKey = getCurrentMonthKey(nextDate);

  if (confirm(`¿Cerrar ${formatMonthKeyLabel(state.activeMonth)} (guardándolo en Comparar) y pasar a ${formatMonthKeyLabel(nextKey)} con sueldo en $ 0?`)) {
    checkMonthlyRollover(nextKey);
    switchView('inicio');
  }
}

// COMPARATIVA MENSUAL E HISTORIAL MANUAL
function addHistorialManual(e) {
  e.preventDefault();
  const mesKey = document.getElementById('hist-mes').value;
  const sueldo = Number(document.getElementById('hist-sueldo').value || 0);
  const comprometido = Number(document.getElementById('hist-comprometido').value || 0);

  if (!mesKey) return;
  if (mesKey === state.activeMonth) {
    alert('Ese es tu mes actual. Cargá un mes anterior para compararlo.');
    return;
  }

  const neto = Math.max(0, sueldo - comprometido);
  const existenteIdx = state.historialMeses.findIndex(h => h.mesKey === mesKey);

  const registro = {
    id: Date.now(),
    mesKey,
    mesLabel: formatMonthKeyLabel(mesKey),
    sueldo,
    comprometido,
    neto
  };

  if (existenteIdx !== -1) {
    state.historialMeses[existenteIdx] = registro;
  } else {
    state.historialMeses.push(registro);
  }

  state.historialMeses.sort((a, b) => b.mesKey.localeCompare(a.mesKey));
  e.target.reset();
  toggleForm('form-historial-manual');
  saveState();
}

function eliminarHistorialMes(id) {
  if (confirm('¿Eliminar este mes del historial comparativo?')) {
    state.historialMeses = state.historialMeses.filter(h => h.id !== id);
    saveState();
  }
}

function formatDiffBadge(diff, invertColors = false) {
  if (diff === 0) {
    return `<span class="comp-diff-pill neutral">= Igual ($ 0)</span>`;
  }
  const sign = diff > 0 ? '+' : '-';
  const absFormatted = formatARS(Math.abs(diff));
  const isGood = invertColors ? diff < 0 : diff > 0;
  return `<span class="comp-diff-pill ${isGood ? 'pos' : 'neg'}">${sign}${absFormatted} vs. antes</span>`;
}

function renderComparativa() {
  const activos = state.pagos.filter(p => p.actual < p.total);
  const actualComprometido = activos.reduce((acc, p) => acc + p.monto, 0);
  const actualSueldo = state.sueldo;
  const actualNeto = Math.max(0, actualSueldo - actualComprometido);
  const mesActualLabel = formatMonthKeyLabel(state.activeMonth);

  const selectEl = document.getElementById('comp-select-mes');
  const manoAManoEl = document.getElementById('comp-mano-a-mano');
  const chartEl = document.getElementById('comp-chart-bars');
  const listaEl = document.getElementById('lista-historial-meses');

  const prevSelection = selectEl.value;
  if (state.historialMeses.length === 0) {
    selectEl.innerHTML = `<option value="">Sin meses anteriores aún</option>`;
    manoAManoEl.innerHTML = `
      <p class="muted-note">
        Todavía no hay meses anteriores cerrados. Cuando termine <strong>${mesActualLabel}</strong> (o si tocás <em>"+ Cargar mes pasado"</em> arriba), vas a poder comparar tu sueldo, tus gastos y tu dinero libre contra este mes.
      </p>
    `;
  } else {
    selectEl.innerHTML = state.historialMeses.map(h => `
      <option value="${h.id}">${h.mesLabel}</option>
    `).join('');

    if (prevSelection && state.historialMeses.some(h => String(h.id) === prevSelection)) {
      selectEl.value = prevSelection;
    }

    const elegido = state.historialMeses.find(h => String(h.id) === selectEl.value) || state.historialMeses[0];
    const diffSueldo = actualSueldo - elegido.sueldo;
    const diffComp = actualComprometido - elegido.comprometido;
    const diffNeto = actualNeto - elegido.neto;

    manoAManoEl.innerHTML = `
      <p class="muted-note" style="margin-bottom: 12px;">
        Comparando <strong>${mesActualLabel} (Actual)</strong> frente a <strong>${elegido.mesLabel}</strong>:
      </p>
      <div class="grid-3">
        <div class="comp-metric-card">
          <span class="kpi-label">Sueldo Ingresado</span>
          <div class="comp-values-row">
            <strong class="text-green" style="font-size:1.15rem;">${formatARS(actualSueldo)}</strong>
            <span class="kpi-sub">Antes: ${formatARS(elegido.sueldo)}</span>
          </div>
          ${formatDiffBadge(diffSueldo, false)}
        </div>

        <div class="comp-metric-card">
          <span class="kpi-label">Total Comprometido</span>
          <div class="comp-values-row">
            <strong class="text-orange" style="font-size:1.15rem;">${formatARS(actualComprometido)}</strong>
            <span class="kpi-sub">Antes: ${formatARS(elegido.comprometido)}</span>
          </div>
          ${formatDiffBadge(diffComp, true)}
        </div>

        <div class="comp-metric-card">
          <span class="kpi-label">Dinero Neto Libre</span>
          <div class="comp-values-row">
            <strong class="text-blue" style="font-size:1.15rem;">${formatARS(actualNeto)}</strong>
            <span class="kpi-sub">Antes: ${formatARS(elegido.neto)}</span>
          </div>
          ${formatDiffBadge(diffNeto, false)}
        </div>
      </div>
    `;
  }

  const todosLosMeses = [
    {
      mesKey: state.activeMonth,
      mesLabel: `${mesActualLabel} (Actual)`,
      sueldo: actualSueldo,
      comprometido: actualComprometido,
      neto: actualNeto,
      isCurrent: true
    },
    ...state.historialMeses.map(h => ({ ...h, isCurrent: false }))
  ].sort((a, b) => a.mesKey.localeCompare(b.mesKey));

  document.getElementById('comp-total-meses').textContent = `${todosLosMeses.length} ${todosLosMeses.length === 1 ? 'mes' : 'meses'}`;

  const maxMonto = Math.max(1, ...todosLosMeses.flatMap(m => [m.sueldo, m.comprometido, m.neto]));

  chartEl.innerHTML = todosLosMeses.map(m => {
    const wSueldo = Math.round((m.sueldo / maxMonto) * 100);
    const wComp = Math.round((m.comprometido / maxMonto) * 100);
    const wNeto = Math.round((m.neto / maxMonto) * 100);

    return `
      <div class="chart-month-row">
        <div class="pago-top">
          <span class="pago-title" style="font-size:0.92rem;">${m.mesLabel}</span>
          <span class="kpi-sub">Neto: <strong class="text-blue">${formatARS(m.neto)}</strong></span>
        </div>
        <div class="mini-bar-group">
          <div class="mini-bar-line">
            <span style="width:68px; color:var(--text-muted);">Sueldo</span>
            <div class="mini-bar-track"><div class="mini-bar-fill bg-green" style="width:${wSueldo}%"></div></div>
            <strong style="min-width:85px; text-align:right;">${formatARS(m.sueldo)}</strong>
          </div>
          <div class="mini-bar-line">
            <span style="width:68px; color:var(--text-muted);">Cuotas</span>
            <div class="mini-bar-track"><div class="mini-bar-fill bg-orange" style="width:${wComp}%"></div></div>
            <strong style="min-width:85px; text-align:right;">${formatARS(m.comprometido)}</strong>
          </div>
          <div class="mini-bar-line">
            <span style="width:68px; color:var(--text-muted);">Neto</span>
            <div class="mini-bar-track"><div class="mini-bar-fill bg-blue" style="width:${wNeto}%"></div></div>
            <strong style="min-width:85px; text-align:right;">${formatARS(m.neto)}</strong>
          </div>
        </div>
      </div>
    `;
  }).join('');

  listaEl.innerHTML = [
    `
      <div class="pago-item" style="border-color: var(--blue);">
        <div class="pago-top">
          <span class="pago-title">${mesActualLabel} (Mes Actual)</span>
          <span class="pago-badge info">En curso</span>
        </div>
        <div class="pago-meta">
          <span>Sueldo: <strong class="text-green">${formatARS(actualSueldo)}</strong></span>
          <span>Comprometido: <strong class="text-orange">${formatARS(actualComprometido)}</strong></span>
          <span>Neto libre: <strong class="text-blue">${formatARS(actualNeto)}</strong></span>
        </div>
      </div>
    `,
    ...state.historialMeses.map(h => {
      const diffVsActual = actualNeto - h.neto;
      const diffTexto = diffVsActual === 0
        ? 'Mismo neto libre que este mes'
        : diffVsActual > 0
          ? `Este mes tenés ${formatARS(diffVsActual)} más libre`
          : `Ese mes tuviste ${formatARS(Math.abs(diffVsActual))} más libre`;

      return `
        <div class="pago-item">
          <div class="pago-top">
            <span class="pago-title">${h.mesLabel}</span>
            <span class="pago-badge done">Neto: ${formatARS(h.neto)}</span>
          </div>
          <div class="pago-meta">
            <span>Sueldo: <strong class="text-green">${formatARS(h.sueldo)}</strong></span>
            <span>Comprometido: <strong class="text-orange">${formatARS(h.comprometido)}</strong></span>
          </div>
          <div class="pago-meta">
            <span class="kpi-sub">${diffTexto}</span>
            <button class="btn-link" style="color:var(--red);" onclick="eliminarHistorialMes(${h.id})">Eliminar</button>
          </div>
        </div>
      `;
    })
  ].join('');
}

// FORMATEO DE MONEDA Y FECHA (DÍA/MES/AÑO)
function formatARS(num, decimals = 0) {
  return '$ ' + Number(num || 0).toLocaleString('es-AR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

function formatUSD(num) {
  return 'US$ ' + Number(num || 0).toLocaleString('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatDateDMY(isoDate) {
  if (!isoDate || !isoDate.includes('-')) return isoDate;
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

// ACTUALIZACIÓN AUTOMÁTICA DEL DÓLAR EN TIEMPO REAL
async function fetchDolarRates(manual = false) {
  const statusEl = document.getElementById('dolar-last-update');
  if (manual && statusEl) statusEl.textContent = 'Consultando mercado...';

  try {
    const res = await fetch('https://dolarapi.com/v1/dolares');
    if (!res.ok) throw new Error('Error al consultar API');
    const data = await res.json();

    const mapCasas = {
      oficial: data.find(d => d.casa === 'oficial'),
      blue: data.find(d => d.casa === 'blue'),
      mep: data.find(d => d.casa === 'bolsa')
    };

    ['oficial', 'blue', 'mep'].forEach(tipo => {
      const item = mapCasas[tipo];
      if (item && item.venta) {
        const prevVenta = state.cotizaciones[tipo]?.venta || item.venta;
        let trend = 'Sin cambios';
        if (item.venta > prevVenta) trend = '▲ Subió';
        else if (item.venta < prevVenta) trend = '▼ Bajó';

        state.cotizaciones[tipo] = {
          compra: Number(item.compra || 0),
          venta: Number(item.venta),
          trend
        };
      }
    });

    const ahora = new Date();
    const hora = ahora.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
    state.cotizaciones.ultimaActualizacion = `Actualizado hoy ${hora} hs`;

    saveState();
    convertirDolar();
  } catch (err) {
    if (statusEl) {
      statusEl.textContent = `${state.cotizaciones.ultimaActualizacion} (modo offline)`;
    }
  }
}

// TEMA CLARO / OSCURO CON SWITCH iOS Y LOGO DE SIMÓN
const SUN_ICON_SVG = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
const MOON_ICON_SVG = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const toggleBtn = document.getElementById('theme-toggle');
  const thumb = document.getElementById('theme-thumb');

  if (toggleBtn) toggleBtn.setAttribute('aria-checked', theme === 'dark' ? 'true' : 'false');
  if (thumb) thumb.innerHTML = theme === 'dark' ? MOON_ICON_SVG : SUN_ICON_SVG;

  const logoSlot = document.getElementById('logo-slot');
  const favicon = document.getElementById('app-favicon');
  const logoSrc = LOGOS[theme] || LOGOS.light;

  if (logoSlot) {
    logoSlot.innerHTML = `<img src="${logoSrc}" alt="Logo Simón Financierito">`;
  }
  if (favicon) {
    favicon.href = logoSrc;
  }
}

document.getElementById('theme-toggle').addEventListener('click', () => {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  applyTheme(state.theme);
  saveState();
});

// NAVEGACIÓN ENTRE LOS 8 APARTADOS (DOCK FLOTANTE)
function switchView(viewName) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-bubble').forEach(b => b.classList.remove('active'));

  document.getElementById(`view-${viewName}`).classList.add('active');
  document.querySelector(`.nav-bubble[data-target="${viewName}"]`).classList.add('active');

  if (viewName === 'dolar') {
    fetchDolarRates();
  }
}

function toggleForm(formId) {
  document.getElementById(formId).classList.toggle('hidden');
}

// MODAL SUELDO
function openSueldoModal() {
  const mesLabel = formatMonthKeyLabel(state.activeMonth);
  document.getElementById('modal-sueldo-title').textContent = `Sueldo de ${mesLabel}`;
  document.getElementById('modal-sueldo-desc').textContent = `Ingresá tu sueldo o ingreso disponible para ${mesLabel}.`;
  document.getElementById('input-sueldo').value = state.sueldo || '';
  document.getElementById('modal-sueldo').classList.remove('hidden');
  document.getElementById('input-sueldo').focus();
}

function closeSueldoModal() {
  document.getElementById('modal-sueldo').classList.add('hidden');
}

function saveSueldo() {
  const val = Number(document.getElementById('input-sueldo').value);
  if (val >= 0) {
    state.sueldo = val;
    if (val > 0) {
      state.showNewMonthBanner = false;
    }
    closeSueldoModal();
    saveState();
  }
}

// PAGOS Y CUOTAS
function addPago(e) {
  e.preventDefault();
  const nombre = document.getElementById('pago-nombre').value.trim();
  const monto = Number(document.getElementById('pago-monto').value);
  const actual = Number(document.getElementById('pago-actual').value);
  const total = Number(document.getElementById('pago-total').value);
  const frecuencia = document.getElementById('pago-frecuencia').value;

  state.pagos.push({
    id: Date.now(),
    nombre,
    monto,
    actual: Math.min(actual, total),
    total,
    frecuencia
  });

  e.target.reset();
  toggleForm('form-pago');
  saveState();
}

function avanzarCuota(id) {
  const pago = state.pagos.find(p => p.id === id);
  if (pago && pago.actual < pago.total) {
    pago.actual += 1;
    saveState();
  }
}

function eliminarPago(id) {
  state.pagos = state.pagos.filter(p => p.id !== id);
  saveState();
}

// AHORROS / ALCANCÍAS (INDEPENDIENTES DEL DINERO NETO)
function addAhorro(e) {
  e.preventDefault();
  const nombre = document.getElementById('ahorro-nombre').value.trim();
  const moneda = document.getElementById('ahorro-moneda').value;
  const actual = Number(document.getElementById('ahorro-actual').value || 0);
  const objetivoVal = document.getElementById('ahorro-objetivo').value;
  const objetivo = objetivoVal ? Number(objetivoVal) : 0;

  state.ahorros.push({
    id: Date.now(),
    nombre,
    moneda,
    actual,
    objetivo
  });

  e.target.reset();
  toggleForm('form-ahorro');
  saveState();
}

function modificarSaldoAhorro(id, signo) {
  const item = state.ahorros.find(a => a.id === id);
  if (!item) return;
  const accion = signo > 0 ? 'sumar a' : 'retirar de';
  const input = prompt(`¿Cuánto querés ${accion} "${item.nombre}" (${item.moneda})?`);
  if (input === null) return;
  const monto = Number(input);
  if (isNaN(monto) || monto <= 0) return;

  item.actual = Math.max(0, item.actual + signo * monto);
  saveState();
}

function eliminarAhorro(id) {
  if (confirm('¿Eliminar esta meta de ahorro?')) {
    state.ahorros = state.ahorros.filter(a => a.id !== id);
    saveState();
  }
}

// NOTAS DE DINERO NETO (COMPRAS FUTURAS)
function addNota(e) {
  e.preventDefault();
  const titulo = document.getElementById('nota-titulo').value.trim();
  const monto = Number(document.getElementById('nota-monto').value);

  state.notas.push({ id: Date.now(), titulo, monto });
  e.target.reset();
  toggleForm('form-nota');
  saveState();
}

function eliminarNota(id) {
  state.notas = state.notas.filter(n => n.id !== id);
  saveState();
}

// RECORDATORIOS Y CALENDARIO (DIC 2026 - DIC 2027)
function changeCalendarMonth(delta) {
  const next = currentCalIndex + delta;
  if (next >= 0 && next < CALENDAR_MONTHS.length) {
    currentCalIndex = next;
    renderCalendar();
  }
}

function openRecordatorioForm(prefillIsoDate = '') {
  const form = document.getElementById('form-recordatorio');
  document.getElementById('rec-form-title').textContent = 'Nuevo Recordatorio';
  document.getElementById('rec-submit-btn').textContent = 'Guardar Recordatorio';
  document.getElementById('rec-edit-id').value = '';
  document.getElementById('rec-titulo').value = '';
  document.getElementById('rec-fecha').value = prefillIsoDate || getIsoDateLocal();
  form.classList.remove('hidden');
  document.getElementById('rec-titulo').focus();
}

function editRecordatorio(id) {
  const rec = state.recordatorios.find(r => r.id === id);
  if (!rec) return;
  const form = document.getElementById('form-recordatorio');
  document.getElementById('rec-form-title').textContent = 'Editar Recordatorio';
  document.getElementById('rec-submit-btn').textContent = 'Actualizar Cambios';
  document.getElementById('rec-edit-id').value = rec.id;
  document.getElementById('rec-titulo').value = rec.titulo;
  document.getElementById('rec-fecha').value = rec.fecha;
  form.classList.remove('hidden');
  document.getElementById('rec-titulo').focus();
}

function cancelRecordatorioForm() {
  document.getElementById('form-recordatorio').reset();
  document.getElementById('rec-edit-id').value = '';
  document.getElementById('form-recordatorio').classList.add('hidden');
}

function saveRecordatorio(e) {
  e.preventDefault();
  const editId = document.getElementById('rec-edit-id').value;
  const titulo = document.getElementById('rec-titulo').value.trim();
  const fecha = document.getElementById('rec-fecha').value;

  if (editId) {
    const rec = state.recordatorios.find(r => r.id === Number(editId));
    if (rec) {
      rec.titulo = titulo;
      rec.fecha = fecha;
    }
  } else {
    state.recordatorios.push({ id: Date.now(), titulo, fecha });
  }

  state.recordatorios.sort((a, b) => a.fecha.localeCompare(b.fecha));

  const [y, m] = fecha.split('-').map(Number);
  const foundIdx = CALENDAR_MONTHS.findIndex(item => item.year === y && item.month === m - 1);
  if (foundIdx !== -1) currentCalIndex = foundIdx;

  cancelRecordatorioForm();
  saveState();
}

function deleteRecordatorio(id) {
  state.recordatorios = state.recordatorios.filter(r => r.id !== id);
  saveState();
}

function renderMiniCalendar() {
  const hoy = new Date();
  const hoyIso = getIsoDateLocal(hoy);
  const diaSemana = (hoy.getDay() + 6) % 7;
  const lunesSemana = new Date(hoy);
  lunesSemana.setDate(hoy.getDate() - diaSemana);
  const letrasDias = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

  const miniCalContainer = document.getElementById('home-mini-calendar');
  const headerTitle = miniCalContainer?.previousElementSibling?.querySelector('h3');
  if (headerTitle) {
    const dStr = String(hoy.getDate()).padStart(2, '0');
    const mStr = String(hoy.getMonth() + 1).padStart(2, '0');
    headerTitle.textContent = `Hoy ${dStr}/${mStr}`;
  }

  miniCalContainer.innerHTML = letrasDias.map((letra, idx) => {
    const fechaDia = new Date(lunesSemana);
    fechaDia.setDate(lunesSemana.getDate() + idx);
    const isoDia = getIsoDateLocal(fechaDia);
    const esHoy = isoDia === hoyIso;
    const tieneEvento = state.recordatorios.some(r => r.fecha === isoDia);

    return `
      <div class="day-pill ${esHoy ? 'today' : ''} ${tieneEvento ? 'has-event' : ''}"
           onclick="switchView('recordatorios'); openRecordatorioForm('${isoDia}')"
           title="${formatDateDMY(isoDia)}${tieneEvento ? ' (Con recordatorio)' : ''}">
        <div>${letra}</div>
        <div>${fechaDia.getDate()}</div>
        ${tieneEvento ? '<span class="mini-dot"></span>' : ''}
      </div>
    `;
  }).join('');

  const proximos = state.recordatorios.filter(r => r.fecha >= hoyIso);
  const nextRemEl = document.getElementById('home-next-reminder');
  if (proximos.length) {
    const prox = proximos[0];
    const etiquetaFecha = prox.fecha === hoyIso ? '¡Hoy!' : formatDateDMY(prox.fecha);
    nextRemEl.textContent = `Próx: ${prox.titulo} (${etiquetaFecha})`;
  } else {
    nextRemEl.textContent = 'Sin vencimientos próximos.';
  }
}

function renderCalendar() {
  const { year, month, label } = CALENDAR_MONTHS[currentCalIndex];
  document.getElementById('cal-month-title').textContent = label;
  document.getElementById('cal-prev-btn').disabled = currentCalIndex === 0;
  document.getElementById('cal-next-btn').disabled = currentCalIndex === CALENDAR_MONTHS.length - 1;

  const firstDayJs = new Date(year, month, 1).getDay();
  const startOffset = (firstDayJs + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthStr = String(month + 1).padStart(2, '0');
  const eventDays = state.recordatorios
    .filter(r => r.fecha.startsWith(`${year}-${monthStr}-`))
    .map(r => Number(r.fecha.split('-')[2]));

  const hoy = new Date();
  const hoyY = hoy.getFullYear();
  const hoyM = hoy.getMonth();
  const hoyD = hoy.getDate();

  let cells = '';
  for (let i = 0; i < startOffset; i++) {
    cells += `<div class="cal-cell empty"></div>`;
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dayStr = String(d).padStart(2, '0');
    const isoDate = `${year}-${monthStr}-${dayStr}`;
    const hasEvent = eventDays.includes(d);
    const isToday = year === hoyY && month === hoyM && d === hoyD;

    cells += `
      <div class="cal-cell ${hasEvent ? 'has-event' : ''} ${isToday ? 'today' : ''}"
           onclick="openRecordatorioForm('${isoDate}')"
           title="Agendar el ${dayStr}/${monthStr}/${year}">
        <span>${d}</span>
        ${hasEvent ? '<span class="cal-dot"></span>' : ''}
      </div>
    `;
  }

  document.getElementById('calendar-days').innerHTML = cells;
}

// CALCULADORA DÓLAR
function convertirDolar() {
  const input = document.getElementById('calc-pesos');
  if (!input) return;
  const pesos = Number(input.value || 0);
  const tipo = document.getElementById('calc-tipo').value;
  const cot = state.cotizaciones[tipo]?.venta || 1;
  const usd = pesos / cot;
  document.getElementById('calc-resultado').textContent = `US$ ${usd.toFixed(2)}`;
}

// USUARIO Y FEEDBACK
function editarUsuario() {
  const nuevo = prompt('Ingresá tu nombre:', state.userName);
  if (nuevo && nuevo.trim()) {
    state.userName = nuevo.trim();
    saveState();
  }
}

function addFeedback(e) {
  e.preventDefault();
  const input = document.getElementById('feedback-input');
  if (input.value.trim()) {
    state.feedback.unshift({ id: Date.now(), texto: input.value.trim() });
    input.value = '';
    saveState();
  }
}

function resetDemoData() {
  if (confirm('¿Querés vaciar y reiniciar todos los datos de Financierito?')) {
    state = structuredClone(DEFAULT_STATE);
    state.activeMonth = getCurrentMonthKey();
    currentCalIndex = getInitialCalendarIndex();
    saveState();
    fetchDolarRates();
  }
}

// RENDERIZADO GENERAL
function renderAll() {
  applyTheme(state.theme);

  const mesActualLabel = formatMonthKeyLabel(state.activeMonth);
  document.getElementById('current-month-label').textContent = mesActualLabel;

  const banner = document.getElementById('new-month-banner');
  if (state.showNewMonthBanner) {
    banner.classList.remove('hidden');
    document.getElementById('new-month-title').textContent = `¡Arrancó ${mesActualLabel}!`;
    const btnAvanzar = document.getElementById('btn-avanzar-mensuales');
    if (state.canAdvanceMonthlyOnBanner) {
      btnAvanzar.classList.remove('hidden');
    } else {
      btnAvanzar.classList.add('hidden');
    }
  } else {
    banner.classList.add('hidden');
  }

  // Cálculos principales
  const activos = state.pagos.filter(p => p.actual < p.total);
  const completados = state.pagos.filter(p => p.actual >= p.total);
  const totalComprometido = activos.reduce((acc, p) => acc + p.monto, 0);
  const dineroNeto = Math.max(0, state.sueldo - totalComprometido);
  const pct = state.sueldo > 0 ? Math.min(100, Math.round((totalComprometido / state.sueldo) * 100)) : 0;

  const totalAhorroARS = state.ahorros
    .filter(a => a.moneda === 'ARS')
    .reduce((acc, a) => acc + a.actual, 0);
  const totalAhorroUSD = state.ahorros
    .filter(a => a.moneda === 'USD')
    .reduce((acc, a) => acc + a.actual, 0);

  // 1. Inicio
  document.getElementById('home-sueldo').textContent = formatARS(state.sueldo);
  document.getElementById('home-comprometido').textContent = formatARS(totalComprometido);
  document.getElementById('home-neto').textContent = formatARS(dineroNeto);
  document.getElementById('home-ahorros-ars').textContent = formatARS(totalAhorroARS);
  document.getElementById('home-ahorros-usd').textContent = `${formatUSD(totalAhorroUSD)} guardados`;
  document.getElementById('distribucion-pct').textContent = `${pct}% comprometido`;
  document.getElementById('bar-comprometido').style.width = `${pct}%`;

  const miniPagos = document.getElementById('home-mini-pagos');
  miniPagos.innerHTML = activos.length
    ? activos.slice(0, 3).map(p => `
        <div class="pago-meta">
          <strong>${p.nombre} (${String(p.actual).padStart(2,'0')}/${String(p.total).padStart(2,'0')})</strong>
          <span>${formatARS(p.monto)}</span>
        </div>
      `).join('')
    : '<p class="muted-note">No tenés cuotas activas este mes.</p>';

  renderMiniCalendar();

  // 2. Dinero Neto
  document.getElementById('neto-disponible').textContent = formatARS(dineroNeto);
  const listaNotas = document.getElementById('lista-notas');
  listaNotas.innerHTML = state.notas.length
    ? state.notas.map(n => `
        <div class="pago-item">
          <div class="pago-top">
            <span class="pago-title">${n.titulo}</span>
            <span class="pago-badge info">Compra Futura</span>
          </div>
          <div class="pago-meta">
            <span>Valor estimado: <strong>${formatARS(n.monto)}</strong></span>
            <button class="btn-link" onclick="eliminarNota(${n.id})">Quitar</button>
          </div>
        </div>
      `).join('')
    : '<p class="muted-note">No tenés notas de compras futuras cargadas.</p>';

  // 3. Pagos
  document.getElementById('pagos-count-activos').textContent = activos.length;
  document.getElementById('pagos-total-mes').textContent = formatARS(totalComprometido);
  document.getElementById('pagos-count-completos').textContent = completados.length;

  const listaPagos = document.getElementById('lista-pagos');
  listaPagos.innerHTML = state.pagos.length
    ? state.pagos.map(p => {
        const isDone = p.actual >= p.total;
        const faltantes = Math.max(0, p.total - p.actual);
        const pctCuota = Math.round((p.actual / p.total) * 100);
        return `
          <div class="pago-item">
            <div class="pago-top">
              <span class="pago-title">${p.nombre} <small class="kpi-sub">(${p.frecuencia})</small></span>
              <span class="pago-badge ${isDone ? 'done' : ''}">
                ${String(p.actual).padStart(2,'0')}/${String(p.total).padStart(2,'0')} cuotas
              </span>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${isDone ? 'bg-green' : 'bg-orange'}" style="width: ${pctCuota}%"></div>
            </div>
            <div class="pago-meta">
              <span>Importe: <strong>${formatARS(p.monto)}</strong></span>
              <span>${isDone ? '¡Pagado completo!' : `Faltan ${faltantes} cuotas`}</span>
            </div>
            <div class="pago-actions">
              ${!isDone ? `<button class="chip-btn" onclick="avanzarCuota(${p.id})">+ Pagar 1 cuota</button>` : ''}
              <button class="chip-btn danger" onclick="eliminarPago(${p.id})">Eliminar</button>
            </div>
          </div>
        `;
      }).join('')
    : '<div class="card"><p class="muted-note">No tenés pagos ni cuotas registradas. Tocá "+ Nuevo Pago" para empezar.</p></div>';

  // 4. Ahorros (Alcancía)
  document.getElementById('ahorro-total-ars').textContent = formatARS(totalAhorroARS);
  document.getElementById('ahorro-total-usd').textContent = formatUSD(totalAhorroUSD);

  const listaAhorros = document.getElementById('lista-ahorros');
  listaAhorros.innerHTML = state.ahorros.length
    ? state.ahorros.map(a => {
        const formatVal = a.moneda === 'USD' ? formatUSD : formatARS;
        const tieneObj = a.objetivo > 0;
        const pctObj = tieneObj ? Math.min(100, Math.round((a.actual / a.objetivo) * 100)) : 0;
        const cumplido = tieneObj && a.actual >= a.objetivo;

        return `
          <div class="pago-item">
            <div class="pago-top">
              <span class="pago-title">${a.nombre}</span>
              <span class="pago-badge ${cumplido ? 'done' : 'info'}">
                ${tieneObj ? `${pctObj}% de ${formatVal(a.objetivo)}` : a.moneda}
              </span>
            </div>
            ${tieneObj ? `
              <div class="progress-track">
                <div class="progress-fill ${cumplido ? 'bg-green' : 'bg-blue'}" style="width: ${pctObj}%"></div>
              </div>
            ` : ''}
            <div class="pago-meta">
              <span>Guardado: <strong class="${a.moneda === 'USD' ? 'text-blue' : 'text-green'}">${formatVal(a.actual)}</strong></span>
              <span>${tieneObj ? (cumplido ? '¡Meta alcanzada!' : `Faltan ${formatVal(Math.max(0, a.objetivo - a.actual))}`) : 'Sin límite definido'}</span>
            </div>
            <div class="pago-actions">
              <button class="chip-btn" onclick="modificarSaldoAhorro(${a.id}, 1)">+ Sumar</button>
              <button class="chip-btn" onclick="modificarSaldoAhorro(${a.id}, -1)">- Retirar</button>
              <button class="chip-btn danger" onclick="eliminarAhorro(${a.id})">Eliminar</button>
            </div>
          </div>
        `;
      }).join('')
    : '<div class="card"><p class="muted-note">Tu alcancía está vacía. Tocá "+ Nueva Meta" para empezar a guardar ahorros.</p></div>';

  // 5. Comparativa Mensual
  renderComparativa();

  // 6. Dólar
  const c = state.cotizaciones;
  document.getElementById('dolar-last-update').textContent = c.ultimaActualizacion;
  document.getElementById('dolar-oficial-val').textContent = formatARS(c.oficial.venta, 2);
  document.getElementById('dolar-oficial-compra').textContent = `Compra: ${formatARS(c.oficial.compra, 2)}`;
  document.getElementById('dolar-oficial-trend').textContent = c.oficial.trend;

  document.getElementById('dolar-blue-val').textContent = formatARS(c.blue.venta, 2);
  document.getElementById('dolar-blue-compra').textContent = `Compra: ${formatARS(c.blue.compra, 2)}`;
  document.getElementById('dolar-blue-trend').textContent = c.blue.trend;

  document.getElementById('dolar-mep-val').textContent = formatARS(c.mep.venta, 2);
  document.getElementById('dolar-mep-compra').textContent = `Compra: ${formatARS(c.mep.compra, 2)}`;
  document.getElementById('dolar-mep-trend').textContent = c.mep.trend;

  // 7. Recordatorios
  renderCalendar();

  const listaRec = document.getElementById('lista-recordatorios');
  listaRec.innerHTML = state.recordatorios.length
    ? state.recordatorios.map(r => `
        <div class="pago-item">
          <div class="pago-top">
            <span class="pago-title">${r.titulo}</span>
            <span class="pago-badge">${formatDateDMY(r.fecha)}</span>
          </div>
          <div class="pago-actions">
            <button class="chip-btn" onclick="editRecordatorio(${r.id})">Editar</button>
            <button class="chip-btn danger" onclick="deleteRecordatorio(${r.id})">Eliminar</button>
          </div>
        </div>
      `).join('')
    : '<p class="muted-note">No tenés recordatorios agendados. Tocá "+ Agendar Fecha" o elegí un día en el calendario.</p>';

  // 8. Usuario
  document.getElementById('user-display-name').textContent = state.userName;
  const listaFeedback = document.getElementById('lista-feedback');
  listaFeedback.innerHTML = state.feedback.length
    ? state.feedback.map(f => `
        <div class="pago-item"><p style="font-size:0.88rem">${f.texto}</p></div>
      `).join('')
    : '<p class="muted-note">Todavía no anotaste ninguna idea o sugerencia.</p>';
}

// Vigilar cambios de fecha en tiempo real
function syncDateIfChanged() {
  const todayKey = getIsoDateLocal();
  checkMonthlyRollover();
  if (todayKey !== lastRenderedDayKey) {
    lastRenderedDayKey = todayKey;
    currentCalIndex = getInitialCalendarIndex();
    renderAll();
  }
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) syncDateIfChanged();
});
setInterval(syncDateIfChanged, 60 * 1000);

// Iniciar app
checkMonthlyRollover();
renderAll();
fetchDolarRates();
setInterval(fetchDolarRates, 5 * 60 * 1000);