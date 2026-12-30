let monedaActual = 'ARS';

const cotizacionesPorDefecto = {
  MEP: 1200.00,
  OFICIAL: 1050.00,
  ultimaActualizacion: 'Sin actualizar aún',
  precios: { 'ARC1O': 177.12, 'GOOGL': 8580.00 }
};

const carteraPorDefecto = {
  capitalInicialARS: 20500000,
  cajaARS: 678921.02,
  cajaUSD: 4.00,
  historial: [],
  activos: [
    { ticker: 'ARC1O', nombre: 'ON Aeropuertos Arg. 2031', rubro: 'Obligaciones Negociables', cantidad: 11000, factor: 0.01, costoARS: 18595969.70, rentasUSD: 225.55 },
    { ticker: 'GOOGL', nombre: 'Alphabet Inc. (CEDEAR)', rubro: 'CEDEARs', cantidad: 150, factor: 1, costoARS: 1224509.28, rentasUSD: 0 }
  ]
};

let cotizaciones = JSON.parse(localStorage.getItem('monitor_cotizaciones')) || cotizacionesPorDefecto;
let cartera = JSON.parse(localStorage.getItem('monitor_cartera')) || carteraPorDefecto;

function fmt(n, d = 2) {
  return n.toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d });
}

function guardarTodo() {
  localStorage.setItem('monitor_cartera', JSON.stringify(cartera));
  localStorage.setItem('monitor_cotizaciones', JSON.stringify(cotizaciones));
}

function setMoneda(m) {
  monedaActual = m;
  document.getElementById('btn-ars').className = m === 'ARS' ? 'activo' : '';
  document.getElementById('btn-usd').className = m === 'USD' ? 'activo' : '';
  renderMonitor();
}

function cambiarTab(tab) {
  document.getElementById('vista-monitor').classList.toggle('oculto', tab !== 'monitor');
  document.getElementById('vista-gestion').classList.toggle('oculto', tab !== 'gestion');
  document.getElementById('tab-monitor').className = tab === 'monitor' ? 'tab-btn activo' : 'tab-btn';
  document.getElementById('tab-gestion').className = tab === 'gestion' ? 'tab-btn activo' : 'tab-btn';
  if (tab === 'gestion') cargarFormularioGestion();
}
function cargarFormularioGestion() {
  document.getElementById('cfg-capital').value = cartera.capitalInicialARS;
  document.getElementById('cfg-caja-ars').value = cartera.cajaARS;
  document.getElementById('cfg-caja-usd').value = cartera.cajaUSD;
  document.getElementById('op-fecha').value = new Date().toISOString().split('T')[0];
  document.getElementById('op-mep').value = cotizaciones.MEP;
  document.getElementById('op-oficial').value = cotizaciones.OFICIAL;

  document.getElementById('tabla-gestion').innerHTML = cartera.activos.map((a, idx) => `
    <tr>
      <td><strong>${a.ticker}</strong></td>
      <td>${a.rubro}</td>
      <td class="num">${fmt(a.cantidad, 0)}</td>
      <td class="num">$ ${fmt(a.costoARS)}</td>
      <td class="num">USD ${fmt(a.rentasUSD)}</td>
      <td class="num"><button class="btn-borrar" onclick="eliminarActivo(${idx})">Borrar</button></td>
    </tr>`).join('');
}

function guardarSaldos() {
  cartera.capitalInicialARS = parseFloat(document.getElementById('cfg-capital').value) || 0;
  cartera.cajaARS = parseFloat(document.getElementById('cfg-caja-ars').value) || 0;
  cartera.cajaUSD = parseFloat(document.getElementById('cfg-caja-usd').value) || 0;
  guardarTodo();
  renderMonitor();
  alert('Saldos actualizados.');
}

function registrarOperacion(e) {
  e.preventDefault();
  const fechaRaw = document.getElementById('op-fecha').value;
  const fechaOp = fechaRaw ? fechaRaw.split('-').reverse().join('/') : new Date().toLocaleDateString('es-AR');
  const tipo = document.getElementById('op-tipo').value;
  const rubro = document.getElementById('op-rubro').value;
  const ticker = document.getElementById('op-ticker').value.toUpperCase().trim();
  const nombre = document.getElementById('op-nombre').value.trim() || ticker;
  const cant = parseFloat(document.getElementById('op-cantidad').value);
  const precio = parseFloat(document.getElementById('op-precio').value) || 0;
  const com = (parseFloat(document.getElementById('op-comision').value) || 0) / 100;
  const tcMep = parseFloat(document.getElementById('op-mep').value) || cotizaciones.MEP;
  const tcOfi = parseFloat(document.getElementById('op-oficial').value) || cotizaciones.OFICIAL;

  const factor = (rubro === 'Obligaciones Negociables' || rubro === 'Letras y Bonos') ? 0.01 : 1;
  let activo = cartera.activos.find(x => x.ticker === ticker);

  if (tipo === 'COMPRA') {
    const costoTotal = (cant * precio * factor) * (1 + com);
    if (activo) { activo.cantidad += cant; activo.costoARS += costoTotal; }
    else { cartera.activos.push({ ticker, nombre, rubro, cantidad: cant, factor, costoARS: costoTotal, rentasUSD: 0 }); }
    cartera.cajaARS = Math.max(0, cartera.cajaARS - costoTotal);
    if (!cotizaciones.precios[ticker]) cotizaciones.precios[ticker] = precio;
  } else if (tipo === 'VENTA' && activo) {
    const ingresoNeto = (cant * precio * factor) * (1 - com);
    activo.costoARS -= activo.costoARS * Math.min(1, cant / activo.cantidad);
    activo.cantidad -= cant;
    cartera.cajaARS += ingresoNeto;
    if (activo.cantidad <= 0) cartera.activos = cartera.activos.filter(x => x.ticker !== ticker);
  } else if (tipo === 'RENTA') {
    if (activo) activo.rentasUSD += cant;
    cartera.cajaUSD += cant;
  }

  cartera.historial.push({ fecha: fechaOp, tipo, ticker, cant, precio, tcMep, tcOfi });
  guardarTodo();
  e.target.reset();
  cargarFormularioGestion();
  renderMonitor();
  actualizarPreciosEnVivo();
}
function eliminarActivo(idx) {
  if (confirm('¿Borrar este activo de la lista?')) {
    cartera.activos.splice(idx, 1);
    guardarTodo();
    cargarFormularioGestion();
    renderMonitor();
  }
}

function limpiarCartera() {
  if (confirm('¿Vaciar todos los datos de ejemplo?')) {
    cartera = { capitalInicialARS: 0, cajaARS: 0, cajaUSD: 0, historial: [], activos: [] };
    guardarTodo();
    cargarFormularioGestion();
    renderMonitor();
  }
}

function exportarRespaldo() {
  const blob = new Blob([JSON.stringify(cartera, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'respaldo_cartera.json';
  a.click();
}

function importarRespaldo(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(ev) {
    cartera = JSON.parse(ev.target.result);
    guardarTodo();
    cargarFormularioGestion();
    renderMonitor();
    alert('Respaldo cargado.');
  };
  reader.readAsText(file);
}

async function actualizarPreciosEnVivo() {
  let huboCambios = false;
  const urlDolar = 'https://dolarapi.com' + '/v1/dolares/';
  try {
    const [resMep, resOfi] = await Promise.all([fetch(urlDolar + 'bolsa'), fetch(urlDolar + 'oficial')]);
    if (resMep.ok) { const d = await resMep.json(); if (d.venta > 0) { cotizaciones.MEP = d.venta; huboCambios = true; } }
    if (resOfi.ok) { const d = await resOfi.json(); if (d.venta > 0) { cotizaciones.OFICIAL = d.venta; huboCambios = true; } }
  } catch (e) {}

  const urlData = 'https://data912.com' + '/live/';
  for (const cat of ['arg_corp', 'arg_cedears', 'arg_notes', 'arg_bonds']) {
    try {
      const res = await fetch(urlData + cat);
      if (res.ok) {
        const lista = await res.json();
        lista.forEach(item => { if (item.symbol && item.c > 0) { cotizaciones.precios[item.symbol] = item.c; huboCambios = true; } });
      }
    } catch (e) {}
  }

  if (huboCambios) {
    const ahora = new Date();
    cotizaciones.ultimaActualizacion = ahora.toLocaleDateString('es-AR') + ' ' + ahora.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) + ' hs';
    guardarTodo();
  }
  renderMonitor();
}

function renderMonitor() {
  document.getElementById('subtitulo-fecha').innerText = 'Última actualización: ' + cotizaciones.ultimaActualizacion;
  document.getElementById('hdr-mep').innerText = '$ ' + fmt(cotizaciones.MEP);
  document.getElementById('hdr-oficial').innerText = '$ ' + fmt(cotizaciones.OFICIAL);

  const esUSD = monedaActual === 'USD';
  const tc = cotizaciones.MEP;
  const pref = esUSD ? 'USD ' : '$ ';
  let invHoyARS = 0;
  const rubros = { 'Obligaciones Negociables': 0, 'CEDEARs': 0, 'Letras y Bonos': 0, 'Cauciones': 0, 'Liquidez': cartera.cajaARS + (cartera.cajaUSD * tc) };
  const tbody = document.getElementById('tabla-activos');
  tbody.innerHTML = '';

  cartera.activos.forEach(a => {
    const pHoy = cotizaciones.precios[a.ticker] || 0;
    const valARS = a.cantidad * pHoy * a.factor;
    const ganARS = (valARS + a.rentasUSD * tc) - a.costoARS;
    const pct = a.costoARS > 0 ? (ganARS / a.costoARS) * 100 : 0;
    invHoyARS += valARS;
    rubros[a.rubro] = (rubros[a.rubro] || 0) + valARS;

    const pShow = esUSD ? (pHoy * a.factor) / tc : pHoy;
    const valShow = esUSD ? valARS / tc : valARS;
    const ganShow = esUSD ? ganARS / tc : ganARS;
    const claseColor = ganShow >= 0 ? 'positivo' : 'negativo';
    const sig = ganShow >= 0 ? '+' : '';

    tbody.innerHTML += `<tr><td><div class="ticker">${a.ticker}</div><div class="nombre-activo">${a.nombre}</div></td><td class="num">${fmt(a.cantidad, 0)}</td><td class="num">${pref}${fmt(pShow)}</td><td class="num"><strong>${pref}${fmt(valShow)}</strong></td><td class="num ${claseColor}"><strong>${sig}${pref}${fmt(ganShow)}</strong><div style="font-size:12px;">${sig}${fmt(pct)}%</div></td></tr>`;
  });

  const totARS = invHoyARS + rubros['Liquidez'];
  const ganTotARS = totARS - cartera.capitalInicialARS;
  const rendPct = cartera.capitalInicialARS > 0 ? (ganTotARS / cartera.capitalInicialARS) * 100 : 0;

  document.getElementById('kpi-total').innerText = pref + fmt(esUSD ? totARS / tc : totARS);
  document.getElementById('kpi-sub-total').innerText = 'Capital inicial: ' + pref + fmt(esUSD ? cartera.capitalInicialARS / tc : cartera.capitalInicialARS);
  document.getElementById('kpi-ganancia').innerText = (ganTotARS >= 0 ? '+' : '') + pref + fmt(esUSD ? ganTotARS / tc : ganTotARS);
  document.getElementById('kpi-rendimiento').innerText = (rendPct >= 0 ? '+' : '') + fmt(rendPct) + '%';
  document.getElementById('kpi-caja-ars').innerText = fmt(cartera.cajaARS);
  document.getElementById('kpi-caja-usd').innerText = fmt(cartera.cajaUSD);

  const activosRubros = Object.entries(rubros).filter(([_, v]) => v > 0);
  const cols = { 'Obligaciones Negociables': '#2563eb', 'CEDEARs': '#10b981', 'Letras y Bonos': '#f59e0b', 'Cauciones': '#8b5cf6', 'Liquidez': '#94a3b8' };
  document.getElementById('barra-distribucion').innerHTML = activosRubros.map(([l, v]) => `<div style="width:${totARS > 0 ? (v / totARS) * 100 : 0}%; background:${cols[l] || '#64748b'};"></div>`).join('');
  document.getElementById('leyenda-rubros').innerHTML = activosRubros.map(([l, v]) => `<div class="leyenda-item"><span><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${cols[l] || '#64748b'};margin-right:8px;"></span>${l}</span><strong>${fmt(totARS > 0 ? (v / totARS) * 100 : 0, 1)}%</strong></div>`).join('');
}

renderMonitor();
actualizarPreciosEnVivo();

