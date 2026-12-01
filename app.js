// Estado inicial con los ejemplos de tu libreta y cotizaciones reales
const DEFAULT_STATE = {
  theme: 'light',
  userName: 'Usuario Financierito',
  sueldo: 850000,
  pagos: [
    { id: 1, nombre: 'Celu', monto: 50000, actual: 10, total: 12, frecuencia: 'Mensual' },
    { id: 2, nombre: 'Adidas', monto: 30000, actual: 3, total: 3, frecuencia: 'Mensual' },
    { id: 3, nombre: 'Naranja', monto: 150000, actual: 5, total: 9, frecuencia: 'Mensual' }
  ],
  notas: [
    { id: 1, titulo: 'Fondo de emergencia / Ahorro', monto: 200000, origen: 'ahorro' },
    { id: 2, titulo: 'Compra futura zapatillas', monto: 95000, origen: 'libre' }
  ],
  recordatorios: [
    { id: 1, titulo: 'Vence Tarjeta Naranja', fecha: '2026-12-10' },
    { id: 2, titulo: 'Cuota Celu', fecha: '2026-12-15' }
  ],
  feedback: [
    { id: 1, texto: '¡Bienvenido a Financierito! Dejá acá tus ideas o sugerencias.' }
  ],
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

let currentCalIndex = 0; // Empieza en Diciembre 2026
let state = loadState();

function loadState() {
  const saved = localStorage.getItem('financierito_data');
  if (!saved) return structuredClone(DEFAULT_STATE);
  const parsed = JSON.parse(saved);
  if (!parsed.cotizaciones || typeof parsed.cotizaciones.blue === 'number') {
    parsed.cotizaciones = structuredClone(DEFAULT_STATE.cotizaciones);
  }
  return parsed;
}

function saveState() {
  localStorage.setItem('financierito_data', JSON.stringify(state));
  renderAll();
}

// FORMATEO DE MONEDA Y FECHA (DÍA/MES/AÑO)
function formatARS(num, decimals = 0) {
  return '$ ' + Number(num || 0).toLocaleString('es-AR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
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

// TEMA CLARO / OSCURO
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.getElementById('theme-icon').textContent = theme === 'dark' ? '☀️' : '🌙';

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

// NAVEGACIÓN ENTRE LOS 6 APARTADOS
function switchView(viewName) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));

  document.getElementById(`view-${viewName}`).classList.add('active');
  document.querySelector(`.nav-item[data-target="${viewName}"]`).classList.add('active');

  if (viewName === 'dolar') {
    fetchDolarRates();
  }
}

function toggleForm(formId) {
  document.getElementById(formId).classList.toggle('hidden');
}

// MODAL SUELDO
function openSueldoModal() {
  document.getElementById('input-sueldo').value = state.sueldo;
  document.getElementById('modal-sueldo').classList.remove('hidden');
}

function closeSueldoModal() {
  document.getElementById('modal-sueldo').classList.add('hidden');
}

function saveSueldo() {
  const val = Number(document.getElementById('input-sueldo').value);
  if (val >= 0) {
    state.sueldo = val;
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

// NOTAS DE DINERO NETO
function addNota(e) {
  e.preventDefault();
  const titulo = document.getElementById('nota-titulo').value.trim();
  const monto = Number(document.getElementById('nota-monto').value);
  const origen = document.getElementById('nota-origen').value;

  state.notas.push({ id: Date.now(), titulo, monto, origen });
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
  document.getElementById('rec-fecha').value = prefillIsoDate || '2026-12-01';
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

  // Ordenar cronológicamente
  state.recordatorios.sort((a, b) => a.fecha.localeCompare(b.fecha));

  // Posicionar calendario en el mes del recordatorio guardado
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

function renderCalendar() {
  const { year, month, label } = CALENDAR_MONTHS[currentCalIndex];
  document.getElementById('cal-month-title').textContent = label;
  document.getElementById('cal-prev-btn').disabled = currentCalIndex === 0;
  document.getElementById('cal-next-btn').disabled = currentCalIndex === CALENDAR_MONTHS.length - 1;

  // Primer día del mes ajustado a semana Lunes (0) -> Domingo (6)
  const firstDayJs = new Date(year, month, 1).getDay();
  const startOffset = (firstDayJs + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthStr = String(month + 1).padStart(2, '0');
  const eventDays = state.recordatorios
    .filter(r => r.fecha.startsWith(`${year}-${monthStr}-`))
    .map(r => Number(r.fecha.split('-')[2]));

  let cells = '';
  for (let i = 0; i < startOffset; i++) {
    cells += `<div class="cal-cell empty"></div>`;
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dayStr = String(d).padStart(2, '0');
    const isoDate = `${year}-${monthStr}-${dayStr}`;
    const hasEvent = eventDays.includes(d);
    const isToday = year === 2026 && month === 11 && d === 1;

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
  if (confirm('¿Querés restaurar los datos iniciales de ejemplo?')) {
    state = structuredClone(DEFAULT_STATE);
    currentCalIndex = 0;
    saveState();
    fetchDolarRates();
  }
}

// RENDERIZADO GENERAL
function renderAll() {
  applyTheme(state.theme);

  // Cálculos principales
  const activos = state.pagos.filter(p => p.actual < p.total);
  const completados = state.pagos.filter(p => p.actual >= p.total);
  const totalComprometido = activos.reduce((acc, p) => acc + p.monto, 0);
  const dineroNeto = Math.max(0, state.sueldo - totalComprometido);
  const pct = state.sueldo > 0 ? Math.min(100, Math.round((totalComprometido / state.sueldo) * 100)) : 0;

  // 1. Inicio
  document.getElementById('home-sueldo').textContent = formatARS(state.sueldo);
  document.getElementById('home-comprometido').textContent = formatARS(totalComprometido);
  document.getElementById('home-neto').textContent = formatARS(dineroNeto);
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
    : '<p class="muted-note">¡No tenés cuotas pendientes este mes!</p>';

  // Mini calendario semanal (arrancando Martes 01/12/2026)
  const semanaInicio = [
    { d: 'L', n: 30 },
    { d: 'M', n: 1, today: true },
    { d: 'M', n: 2 },
    { d: 'J', n: 3 },
    { d: 'V', n: 4 },
    { d: 'S', n: 5 },
    { d: 'D', n: 6 }
  ];
  document.getElementById('home-mini-calendar').innerHTML = semanaInicio.map(item => `
    <div class="day-pill ${item.today ? 'today' : ''}">
      <div>${item.d}</div>
      <div>${item.n}</div>
    </div>
  `).join('');

  if (state.recordatorios.length) {
    const prox = state.recordatorios[0];
    document.getElementById('home-next-reminder').textContent = `Próximo: ${prox.titulo} (${formatDateDMY(prox.fecha)})`;
  } else {
    document.getElementById('home-next-reminder').textContent = 'Sin vencimientos cercanos registrados.';
  }

  // 2. Dinero Neto
  document.getElementById('neto-disponible').textContent = formatARS(dineroNeto);
  document.getElementById('lista-notas').innerHTML = state.notas.map(n => `
    <div class="pago-item">
      <div class="pago-top">
        <span class="pago-title">${n.titulo}</span>
        <span class="pago-badge ${n.origen === 'ahorro' ? 'done' : ''}">
          ${n.origen === 'ahorro' ? 'Con Ahorro' : 'Con Dinero Libre'}
        </span>
      </div>
      <div class="pago-meta">
        <span>Valor estimado: <strong>${formatARS(n.monto)}</strong></span>
        <button class="btn-link" onclick="eliminarNota(${n.id})">Quitar</button>
      </div>
    </div>
  `).join('');

  // 3. Pagos
  document.getElementById('pagos-count-activos').textContent = activos.length;
  document.getElementById('pagos-total-mes').textContent = formatARS(totalComprometido);
  document.getElementById('pagos-count-completos').textContent = completados.length;

  document.getElementById('lista-pagos').innerHTML = state.pagos.map(p => {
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
          <button class="chip-btn" onclick="eliminarPago(${p.id})">Eliminar</button>
        </div>
      </div>
    `;
  }).join('');

  // 4. Dólar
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

  // 5. Recordatorios (Calendario Dic 2026 - Dic 2027 + Lista Editable)
  renderCalendar();

  const listaRec = document.getElementById('lista-recordatorios');
  listaRec.innerHTML = state.recordatorios.length
    ? state.recordatorios.map(r => `
        <div class="pago-item">
          <div class="pago-top">
            <span class="pago-title">📅 ${r.titulo}</span>
            <span class="pago-badge">${formatDateDMY(r.fecha)}</span>
          </div>
          <div class="pago-actions">
            <button class="chip-btn" onclick="editRecordatorio(${r.id})">✏️ Editar</button>
            <button class="chip-btn danger" onclick="deleteRecordatorio(${r.id})">🗑️ Eliminar</button>
          </div>
        </div>
      `).join('')
    : '<p class="muted-note">No tenés recordatorios agendados. Tocá "+ Agendar Fecha" o elegí un día en el calendario.</p>';

  // 6. Usuario
  document.getElementById('user-display-name').textContent = state.userName;
  document.getElementById('lista-feedback').innerHTML = state.feedback.map(f => `
    <div class="pago-item"><p style="font-size:0.88rem">${f.texto}</p></div>
  `).join('');
}

// Iniciar app y buscar cotización actualizada al abrir + cada 5 minutos
renderAll();
fetchDolarRates();
setInterval(fetchDolarRates, 5 * 60 * 1000);