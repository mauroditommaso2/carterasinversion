let monedaActual = 'ARS';

const cotizacionesPorDefecto = {
  MEP: 1200.00,
  OFICIAL: 1050.00,
  ultimaActualizacion: 'Sin actualizar aún',
  precios: { 'ARC1O': 177.12, 'GOOGL': 8580.00 }
};

const carteraPorDefecto = {
  capitalInicialARS: 233760000,
  capitalInicialUSD: 149846.15,
  cajaARS: 0,
  cajaUSD: 0,
  historial: [],
  activos: []
};

let cotizaciones = JSON.parse(localStorage.getItem('monitor_cotizaciones')) || cotizacionesPorDefecto;
let cartera = JSON.parse(localStorage.getItem('monitor_cartera')) || carteraPorDefecto;

// Migración automática si ya tenías datos guardados sin capitalInicialUSD o costoUSD
if (cartera.capitalInicialUSD === undefined) {
  cartera.capitalInicialUSD = cartera.capitalInicialARS > 0 ? +(cartera.capitalInicialARS / 1560).toFixed(2) : 0;
}
cartera.activos.forEach(a => {
  if (a.costoUSD === undefined) {
    const opsCompra = (cartera.historial || []).filter(h => h.tipo === 'COMPRA' && (h.ticker === a.ticker || h.ticker.replace(/D$/, '') === a.ticker));
    if (opsCompra.length > 0) {
      a.costoUSD = opsCompra.reduce((acc, op) => acc + (op.totalUSD || 0) + ((op.totalARS || 0) / (op.tcMep || 1560)), 0);
    } else {
      a.costoUSD = a.costoARS / 1560;
    }
  }
});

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

function calcularDetallesOp(autocompletarGastos = false) {
  const tipo = document.getElementById('op-tipo').value;
  const rubro = document.getElementById('op-rubro').value;
  const moneda = document.getElementById('op-moneda').value;
  const cant = parseFloat(document.getElementById('op-cantidad').value) || 0;
  const precio = parseFloat(document.getElementById('op-precio').value) || 0;

  if (tipo === 'RENTA' || tipo === 'APORTE' || tipo === 'RETIRO') {
    return { bruto: cant, gastosARS: 0, gastosUSD: 0, totalARS: moneda === 'ARS' ? cant : 0, totalUSD: moneda === 'USD' ? cant : 0 };
  }

  const factor = (rubro === 'Obligaciones Negociables' || rubro === 'Letras y Bonos') ? 0.01 : 1;
  const bruto = cant * precio * factor;

  if (autocompletarGastos && bruto > 0) {
    if (moneda === 'ARS') {
      document.getElementById('op-gastos-ars').value = (bruto * 0.0021).toFixed(2);
      document.getElementById('op-gastos-usd').value = '0';
    } else {
      document.getElementById('op-gastos-ars').value = '0';
      document.getElementById('op-gastos-usd').value = (bruto * 0.0024).toFixed(2);
    }
  }

  const gastosARS = parseFloat(document.getElementById('op-gastos-ars').value) || 0;
  const gastosUSD = parseFloat(document.getElementById('op-gastos-usd').value) || 0;

  let totalARS = 0;
  let totalUSD = 0;
  if (tipo === 'COMPRA') {
    totalARS = (moneda === 'ARS' ? bruto : 0) + gastosARS;
    totalUSD = (moneda === 'USD' ? bruto : 0) + gastosUSD;
  } else if (tipo === 'VENTA') {
    totalARS = (moneda === 'ARS' ? bruto : 0) - gastosARS;
    totalUSD = (moneda === 'USD' ? bruto : 0) - gastosUSD;
  }
  return { bruto, gastosARS, gastosUSD, totalARS, totalUSD };
}
function recalcularTotalOp(autocompletar = false) {
  const d = calcularDetallesOp(autocompletar);
  let texto = [];
  if (d.totalARS !== 0) texto.push('ARS $ ' + fmt(d.totalARS, 2));
  if (d.totalUSD !== 0) texto.push('USD ' + fmt(d.totalUSD, 2));
  document.getElementById('op-total-vista').value = texto.length > 0 ? texto.join(' + ') : '$ 0,00';
}

function cargarFormularioGestion() {
  document.getElementById('cfg-capital').value = cartera.capitalInicialARS;
  document.getElementById('cfg-capital-usd').value = cartera.capitalInicialUSD;
  document.getElementById('cfg-caja-ars').value = cartera.cajaARS;
  document.getElementById('cfg-caja-usd').value = cartera.cajaUSD;
  document.getElementById('op-fecha').value = new Date().toISOString().split('T')[0];
  document.getElementById('op-mep').value = cotizaciones.MEP;
  document.getElementById('op-oficial').value = cotizaciones.OFICIAL;
  recalcularTotalOp();

  document.getElementById('tabla-gestion').innerHTML = cartera.activos.map((a, idx) => `
    <tr>
      <td><strong>${a.ticker}</strong></td>
      <td>${a.rubro}</td>
      <td class="num">${fmt(a.cantidad, 0)}</td>
      <td class="num">$ ${fmt(a.costoARS)}</td>
      <td class="num">USD ${fmt(a.rentasUSD)}</td>
      <td class="num" style="display:flex; gap:6px; justify-content:flex-end;">
        <button class="btn-secundario" style="padding:4px 8px; font-size:12px;" onclick="abrirEditarActivo(${idx})">Editar</button>
        <button class="btn-borrar" onclick="eliminarActivo(${idx})">Borrar</button>
      </td>
    </tr>`).join('');

}

function guardarSaldos() {
  cartera.capitalInicialARS = parseFloat(document.getElementById('cfg-capital').value) || 0;
  cartera.capitalInicialUSD = parseFloat(document.getElementById('cfg-capital-usd').value) || 0;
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
  const monedaOp = document.getElementById('op-moneda').value;
  let ticker = document.getElementById('op-ticker').value.toUpperCase().trim();
  const nombre = document.getElementById('op-nombre').value.trim() || ticker;
  const cant = parseFloat(document.getElementById('op-cantidad').value);
  const precio = parseFloat(document.getElementById('op-precio').value) || 0;
  const tcMep = parseFloat(document.getElementById('op-mep').value) || cotizaciones.MEP;
  const tcOfi = parseFloat(document.getElementById('op-oficial').value) || cotizaciones.OFICIAL;
  const d = calcularDetallesOp(false);

  if (ticker.endsWith('D') && ticker.length >= 4) {
    const baseTicker = ticker.slice(0, -1);
    if (cartera.activos.some(x => x.ticker === baseTicker) || ticker === 'GOGLD' || ticker === 'GOOGLD') {
      ticker = (ticker === 'GOGLD' || ticker === 'GOOGLD') ? 'GOOGL' : baseTicker;
    }
  }

  const factor = (rubro === 'Obligaciones Negociables' || rubro === 'Letras y Bonos') ? 0.01 : 1;
  let activo = cartera.activos.find(x => x.ticker === ticker);

  if (tipo === 'COMPRA') {
    const costoTotalARS = d.totalARS + (d.totalUSD * tcMep);
    const costoTotalUSD = d.totalUSD + (d.totalARS / tcMep);
    if (activo) {
      activo.cantidad += cant;
      activo.costoARS += costoTotalARS;
      activo.costoUSD = (activo.costoUSD || 0) + costoTotalUSD;
    } else {
      cartera.activos.push({ ticker, nombre, rubro, cantidad: cant, factor, costoARS: costoTotalARS, costoUSD: costoTotalUSD, rentasUSD: 0 });
    }
    cartera.cajaARS = Math.max(0, cartera.cajaARS - d.totalARS);
    cartera.cajaUSD = Math.max(0, cartera.cajaUSD - d.totalUSD);
    if (!cotizaciones.precios[ticker] && monedaOp === 'ARS') cotizaciones.precios[ticker] = precio;

  } else if (tipo === 'VENTA' && activo) {
    const prop = Math.min(1, cant / activo.cantidad);
    activo.costoARS -= activo.costoARS * prop;
    activo.costoUSD = (activo.costoUSD || 0) * (1 - prop);
    activo.cantidad -= cant;
    cartera.cajaARS += d.totalARS;
    cartera.cajaUSD += d.totalUSD;
    if (activo.cantidad <= 0) cartera.activos = cartera.activos.filter(x => x.ticker !== ticker);

  } else if (tipo === 'RENTA') {
    if (monedaOp === 'USD') {
      if (activo) activo.rentasUSD += d.totalUSD;
      cartera.cajaUSD += d.totalUSD;
    } else {
      if (activo) activo.rentasUSD += (d.totalARS / tcMep);
      cartera.cajaARS += d.totalARS;
    }
  } else if (tipo === 'APORTE') {
    cartera.capitalInicialARS += d.totalARS + (d.totalUSD * tcMep);
    cartera.capitalInicialUSD += d.totalUSD + (d.totalARS / tcMep);
    cartera.cajaARS += d.totalARS;
    cartera.cajaUSD += d.totalUSD;
  } else if (tipo === 'RETIRO') {
    cartera.capitalInicialARS = Math.max(0, cartera.capitalInicialARS - (d.totalARS + (d.totalUSD * tcMep)));
    cartera.capitalInicialUSD = Math.max(0, cartera.capitalInicialUSD - (d.totalUSD + (d.totalARS / tcMep)));
    cartera.cajaARS = Math.max(0, cartera.cajaARS - d.totalARS);
    cartera.cajaUSD = Math.max(0, cartera.cajaUSD - d.totalUSD);
  }

  cartera.historial.push({ fecha: fechaOp, tipo, monedaOp, ticker, cant, precio, totalARS: d.totalARS, totalUSD: d.totalUSD, tcMep, tcOfi });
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
function abrirEditarActivo(idx) {
  const a = cartera.activos[idx];
  document.getElementById('edit-idx').value = idx;
  document.getElementById('edit-titulo-ticker').innerText = a.ticker;
  document.getElementById('edit-ticker').value = a.ticker;
  document.getElementById('edit-nombre').value = a.nombre;
  document.getElementById('edit-rubro').value = a.rubro;
  document.getElementById('edit-cantidad').value = a.cantidad;
  document.getElementById('edit-costo-ars').value = a.costoARS;
  document.getElementById('edit-costo-usd').value = a.costoUSD || 0;
  document.getElementById('edit-rentas-usd').value = a.rentasUSD || 0;
  document.getElementById('panel-editar-activo').classList.remove('oculto');
}

function cancelarEdicionActivo() {
  document.getElementById('panel-editar-activo').classList.add('oculto');
}

function guardarEdicionActivo() {
  const idx = parseInt(document.getElementById('edit-idx').value);
  const a = cartera.activos[idx];
  if (!a) return;

  a.ticker = document.getElementById('edit-ticker').value.toUpperCase().trim();
  a.nombre = document.getElementById('edit-nombre').value.trim() || a.ticker;
  a.rubro = document.getElementById('edit-rubro').value;
  a.factor = (a.rubro === 'Obligaciones Negociables' || a.rubro === 'Letras y Bonos') ? 0.01 : 1;
  a.cantidad = parseFloat(document.getElementById('edit-cantidad').value) || 0;
  a.costoARS = parseFloat(document.getElementById('edit-costo-ars').value) || 0;
  a.costoUSD = parseFloat(document.getElementById('edit-costo-usd').value) || 0;
  a.rentasUSD = parseFloat(document.getElementById('edit-rentas-usd').value) || 0;

  guardarTodo();
  cancelarEdicionActivo();
  cargarFormularioGestion();
  renderMonitor();
}


function limpiarCartera() {
  if (confirm('¿Vaciar todos los datos?')) {
    cartera = { capitalInicialARS: 0, capitalInicialUSD: 0, cajaARS: 0, cajaUSD: 0, historial: [], activos: [] };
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
  const rubros = { 'Obligaciones Negociables': 0, 'Letras y Bonos': 0, 'CEDEARs': 0, 'Cauciones': 0, 'Liquidez': cartera.cajaARS + (cartera.cajaUSD * tc) };
  const tbody = document.getElementById('tabla-activos');
  tbody.innerHTML = '';

  const ordenRubros = ['Obligaciones Negociables', 'Letras y Bonos', 'CEDEARs', 'Cauciones'];

  ordenRubros.forEach(nombreRubro => {
    const listaGrupo = cartera.activos
      .filter(a => a.rubro === nombreRubro)
      .sort((a, b) => a.ticker.localeCompare(b.ticker));

    if (listaGrupo.length > 0) {
       tbody.innerHTML += `<tr onclick="verDetalleActivo('${a.ticker}')" style="cursor:pointer;" title="Clic para ver cuentas y movimientos"><td><div class="ticker" style="color:#2563eb;">${a.ticker}</div><div class="nombre-activo">${a.nombre}</div></td><td class="num">${fmt(a.cantidad, 0)}</td><td class="num">${pref}${fmt(pShow)}</td><td class="num"><strong>${pref}${fmt(valShow)}</strong></td><td class="num ${claseColor}"><strong>${sig}${pref}${fmt(ganShow)}</strong><div style="font-size:12px;">${sig}${fmt(pct)}%</div></td></tr>`;

      listaGrupo.forEach(a => {
        const pHoy = cotizaciones.precios[a.ticker] || 0;
        const valARS = a.cantidad * pHoy * a.factor;
        const valUSD = valARS / tc;
        const ganARS = (valARS + a.rentasUSD * tc) - a.costoARS;
        const ganUSD = (valUSD + a.rentasUSD) - (a.costoUSD || (a.costoARS / 1560));

        invHoyARS += valARS;
        rubros[a.rubro] = (rubros[a.rubro] || 0) + valARS;

        const pShow = esUSD ? (pHoy * a.factor) / tc : pHoy;
        const valShow = esUSD ? valUSD : valARS;
        const ganShow = esUSD ? ganUSD : ganARS;
        const pct = esUSD
          ? (a.costoUSD > 0 ? (ganUSD / a.costoUSD) * 100 : 0)
          : (a.costoARS > 0 ? (ganARS / a.costoARS) * 100 : 0);
        const claseColor = ganShow >= 0 ? 'positivo' : 'negativo';
        const sig = ganShow >= 0 ? '+' : '';

        tbody.innerHTML += `<tr><td><div class="ticker">${a.ticker}</div><div class="nombre-activo">${a.nombre}</div></td><td class="num">${fmt(a.cantidad, 0)}</td><td class="num">${pref}${fmt(pShow)}</td><td class="num"><strong>${pref}${fmt(valShow)}</strong></td><td class="num ${claseColor}"><strong>${sig}${pref}${fmt(ganShow)}</strong><div style="font-size:12px;">${sig}${fmt(pct)}%</div></td></tr>`;
      });
    }
  });

  const totARS = invHoyARS + rubros['Liquidez'];
  const totUSD = totARS / tc;
  const capAportado = esUSD ? cartera.capitalInicialUSD : cartera.capitalInicialARS;
  const patMostrar = esUSD ? totUSD : totARS;
  const ganTotMostrar = patMostrar - capAportado;
  const rendPct = capAportado > 0 ? (ganTotMostrar / capAportado) * 100 : 0;

  document.getElementById('kpi-total').innerText = pref + fmt(patMostrar);
  document.getElementById('kpi-sub-total').innerText = 'Capital aportado: ' + pref + fmt(capAportado);
  document.getElementById('kpi-ganancia').innerText = (ganTotMostrar >= 0 ? '+' : '') + pref + fmt(ganTotMostrar);
  document.getElementById('kpi-rendimiento').innerText = (rendPct >= 0 ? '+' : '') + fmt(rendPct) + '%';
  document.getElementById('kpi-caja-ars').innerText = fmt(cartera.cajaARS);
  document.getElementById('kpi-caja-usd').innerText = fmt(cartera.cajaUSD);

  const activosRubros = Object.entries(rubros).filter(([_, v]) => v > 0);
  const cols = { 'Obligaciones Negociables': '#2563eb', 'Letras y Bonos': '#f59e0b', 'CEDEARs': '#10b981', 'Cauciones': '#8b5cf6', 'Liquidez': '#94a3b8' };
  document.getElementById('barra-distribucion').innerHTML = activosRubros.map(([l, v]) => `<div style="width:${totARS > 0 ? (v / totARS) * 100 : 0}%; background:${cols[l] || '#64748b'};"></div>`).join('');
  document.getElementById('leyenda-rubros').innerHTML = activosRubros.map(([l, v]) => `<div class="leyenda-item"><span><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${cols[l] || '#64748b'};margin-right:8px;"></span>${l}</span><strong>${fmt(totARS > 0 ? (v / totARS) * 100 : 0, 1)}%</strong></div>`).join('');
}

function verDetalleActivo(ticker) {
  const a = cartera.activos.find(x => x.ticker === ticker);
  if (!a) return;

  const tc = cotizaciones.MEP;
  const pHoy = cotizaciones.precios[a.ticker] || 0;
  const valARS = a.cantidad * pHoy * a.factor;
  const valUSD = valARS / tc;
  const costoUSD = a.costoUSD || (a.costoARS / 1560);
  const rentasARS = (a.rentasUSD || 0) * tc;
  const ganARS = (valARS + rentasARS) - a.costoARS;
  const ganUSD = (valUSD + (a.rentasUSD || 0)) - costoUSD;
  const pctARS = a.costoARS > 0 ? (ganARS / a.costoARS) * 100 : 0;
  const pctUSD = costoUSD > 0 ? (ganUSD / costoUSD) * 100 : 0;

  const pCompraPromARS = a.cantidad > 0 ? (a.costoARS / (a.cantidad * a.factor)) : 0;
  const pCompraPromUSD = a.cantidad > 0 ? (costoUSD / (a.cantidad * a.factor)) : 0;

  document.getElementById('det-titulo').innerText = a.ticker + ' — ' + a.nombre;
  document.getElementById('det-subtitulo').innerText = 'Rubro: ' + a.rubro + ' · Factor de cotización: ' + a.factor;

  document.getElementById('det-cuentas').innerHTML = `
    <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
      <div>
        <strong style="color:#0f172a;">Cálculo en Pesos (ARS)</strong>
        <p style="margin-top:6px;">• Cantidad: <strong>${fmt(a.cantidad, 0)}</strong> (Precio prom. compra: $ ${fmt(pCompraPromARS)})</p>
        <p>• Costo Total Cargado: <strong>$ ${fmt(a.costoARS)}</strong></p>
        <p>• Valuación Hoy (${fmt(a.cantidad, 0)} × $ ${fmt(pHoy)} × ${a.factor}): <strong>$ ${fmt(valARS)}</strong></p>
        <p>• (+) Rentas cobradas hoy (USD ${fmt(a.rentasUSD)} × $ ${fmt(tc)}): <strong>$ ${fmt(rentasARS)}</strong></p>
        <p style="margin-top:6px; padding-top:6px; border-top:1px dashed #cbd5e1;">
          Resultado ARS: <strong class="${ganARS >= 0 ? 'positivo' : 'negativo'}">${ganARS >= 0 ? '+' : ''}$ ${fmt(ganARS)} (${fmt(pctARS)}%)</strong>
        </p>
      </div>
      <div>
        <strong style="color:#0f172a;">Cálculo en Dólares (USD MEP)</strong>
        <p style="margin-top:6px;">• Precio prom. compra USD: <strong>USD ${fmt(pCompraPromUSD)}</strong></p>
        <p>• Costo Histórico USD: <strong>USD ${fmt(costoUSD)}</strong></p>
        <p>• Valuación Hoy USD ($ ${fmt(valARS)} / $ ${fmt(tc)}): <strong>USD ${fmt(valUSD)}</strong></p>
        <p>• (+) Rentas cobradas USD: <strong>USD ${fmt(a.rentasUSD)}</strong></p>
        <p style="margin-top:6px; padding-top:6px; border-top:1px dashed #cbd5e1;">
          Resultado USD: <strong class="${ganUSD >= 0 ? 'positivo' : 'negativo'}">${ganUSD >= 0 ? '+' : ''}USD ${fmt(ganUSD)} (${fmt(pctUSD)}%)</strong>
        </p>
      </div>
    </div>`;

  const movs = (cartera.historial || []).filter(h =>
    h.ticker === ticker || (h.ticker.endsWith('D') && h.ticker.slice(0, -1) === ticker) || (ticker === 'GOOGL' && (h.ticker === 'GOGLD' || h.ticker === 'GOOGLD'))
  );

  const tbodyMovs = document.getElementById('det-movimientos');
  if (movs.length === 0) {
    tbodyMovs.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#64748b;">No hay movimientos individuales en el historial (se cargó como saldo inicial).</td></tr>';
  } else {
    tbodyMovs.innerHTML = movs.map(m => `
      <tr>
        <td>${m.fecha || '-'}</td>
        <td><strong>${m.tipo}</strong> (${m.monedaOp || 'ARS'})</td>
        <td class="num">${fmt(m.cant, 0)}</td>
        <td class="num">${fmt(m.precio)}</td>
        <td class="num">$ ${fmt(m.totalARS || 0)}</td>
        <td class="num">USD ${fmt(m.totalUSD || 0)}</td>
        <td class="num">$ ${fmt(m.tcMep || 0)}</td>
      </tr>`).join('');
  }

  document.getElementById('modal-activo').classList.remove('oculto');
}

function cerrarDetalleActivo() {
  document.getElementById('modal-activo').classList.add('oculto');
}


renderMonitor();
actualizarPreciosEnVivo();
