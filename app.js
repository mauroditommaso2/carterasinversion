let monedaActual = 'ARS';

const cotizacionesPorDefecto = {
  MEP: 1200.00,
  OFICIAL: 1050.00,
  ultimaActualizacion: 'Sin actualizar aún (valores iniciales)',
  precios: {
    'ARC1O': 177.12,
    'GOOGL': 8580.00
  }
};

let cotizaciones = JSON.parse(localStorage.getItem('monitor_cotizaciones')) || cotizacionesPorDefecto;

const cartera = {
  capitalInicialARS: 20500000,
  cajaARS: 678921.02,
  cajaUSD: 4.00,
  activos: [
    {
      ticker: 'ARC1O',
      nombre: 'ON Aeropuertos Arg. 2031',
      rubro: 'Obligaciones Negociables',
      cantidad: 11000,
      factor: 10,
      costoARS: 18595969.70,
      rentasUSD: 225.55
    },
    {
      ticker: 'GOOGL',
      nombre: 'Alphabet Inc. (CEDEAR)',
      rubro: 'CEDEARs',
      cantidad: 150,
      factor: 1,
      costoARS: 1224509.28,
      rentasUSD: 0
    }
  ]
};

function fmt(n, d = 2) {
  return n.toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d });
}

function setMoneda(m) {
  monedaActual = m;
  document.getElementById('btn-ars').className = m === 'ARS' ? 'activo' : '';
  document.getElementById('btn-usd').className = m === 'USD' ? 'activo' : '';
  renderMonitor();
}

function obtenerFechaHoraAhora() {
  const ahora = new Date();
  return ahora.toLocaleDateString('es-AR') + ' ' + ahora.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) + ' hs';
}

function guardarUltimoValor() {
  localStorage.setItem('monitor_cotizaciones', JSON.stringify(cotizaciones));
}

async function actualizarPreciosEnVivo() {
  let huboCambios = false;

  const urlDolar = 'https://dolarapi.com' + '/v1/dolares/';
  try {
    const [resMep, resOficial] = await Promise.all([
      fetch(urlDolar + 'bolsa'),
      fetch(urlDolar + 'oficial')
    ]);
    if (resMep.ok) {
      const dataMep = await resMep.json();
      if (dataMep.venta > 0) {
        cotizaciones.MEP = dataMep.venta;
        huboCambios = true;
      }
    }
    if (resOficial.ok) {
      const dataOficial = await resOficial.json();
      if (dataOficial.venta > 0) {
        cotizaciones.OFICIAL = dataOficial.venta;
        huboCambios = true;
      }
    }
  } catch (e) {
    console.log('Fallo DolarApi: se mantiene último valor guardado.');
  }

  const urlData = 'https://data912.com' + '/live/';
  const categorias = ['arg_corp', 'arg_cedears', 'arg_notes', 'arg_bonds'];

  for (const cat of categorias) {
    try {
      const res = await fetch(urlData + cat);
      if (res.ok) {
        const lista = await res.json();
        lista.forEach(item => {
          if (item.symbol && item.c > 0) {
            cotizaciones.precios[item.symbol] = item.c;
            huboCambios = true;
          }
        });
      }
    } catch (e) {
      console.log('Fallo categoría ' + cat + ': se mantiene último valor guardado.');
    }
  }

  if (huboCambios) {
    cotizaciones.ultimaActualizacion = obtenerFechaHoraAhora();
    guardarUltimoValor();
  }

  renderMonitor();
}


function renderMonitor() {
  document.getElementById('subtitulo-fecha').innerText = 'Última actualización: ' + (cotizaciones.ultimaActualizacion || 'Sin actualizar');
  document.getElementById('hdr-mep').innerText = '$ ' + fmt(cotizaciones.MEP);
  document.getElementById('hdr-oficial').innerText = '$ ' + fmt(cotizaciones.OFICIAL);

  const esUSD = monedaActual === 'USD';
  const tc = cotizaciones.MEP;
  const pref = esUSD ? 'USD ' : '$ ';

  let invHoyARS = 0;
  const rubros = {
    'Obligaciones Negociables': 0,
    'CEDEARs': 0,
    'Liquidez': cartera.cajaARS + (cartera.cajaUSD * tc)
  };
  const tbody = document.getElementById('tabla-activos');
  tbody.innerHTML = '';

  cartera.activos.forEach(a => {
    const pHoy = cotizaciones.precios[a.ticker] || 0;
    const valARS = a.cantidad * pHoy * a.factor;
    const ganARS = (valARS + a.rentasUSD * tc) - a.costoARS;
    const pct = (ganARS / a.costoARS) * 100;

    invHoyARS += valARS;
    rubros[a.rubro] += valARS;

    const pShow = esUSD ? pHoy / tc : pHoy;
    const valShow = esUSD ? valARS / tc : valARS;
    const ganShow = esUSD ? ganARS / tc : ganARS;
    const claseColor = ganShow >= 0 ? 'positivo' : 'negativo';
    const sig = ganShow >= 0 ? '+' : '';

    tbody.innerHTML += `
      <tr>
        <td><div class="ticker">${a.ticker}</div><div class="nombre-activo">${a.nombre}</div></td>
        <td class="num">${fmt(a.cantidad, 0)}</td>
        <td class="num">${pref}${fmt(pShow)}</td>
        <td class="num"><strong>${pref}${fmt(valShow)}</strong></td>
        <td class="num ${claseColor}"><strong>${sig}${pref}${fmt(ganShow)}</strong><div style="font-size:12px;">${sig}${fmt(pct)}%</div></td>
      </tr>`;
  });

  const totARS = invHoyARS + rubros['Liquidez'];
  const ganTotARS = totARS - cartera.capitalInicialARS;
  const rendPct = (ganTotARS / cartera.capitalInicialARS) * 100;

  document.getElementById('kpi-total').innerText = pref + fmt(esUSD ? totARS / tc : totARS);
  document.getElementById('kpi-sub-total').innerText = 'Capital inicial: ' + pref + fmt(esUSD ? cartera.capitalInicialARS / tc : cartera.capitalInicialARS);
  document.getElementById('kpi-ganancia').innerText = (ganTotARS >= 0 ? '+' : '') + pref + fmt(esUSD ? ganTotARS / tc : ganTotARS);
  document.getElementById('kpi-rendimiento').innerText = (rendPct >= 0 ? '+' : '') + fmt(rendPct) + '%';
  document.getElementById('kpi-caja-ars').innerText = fmt(cartera.cajaARS);
  document.getElementById('kpi-caja-usd').innerText = fmt(cartera.cajaUSD);

  renderDistribucion(rubros, totARS);
}

function renderDistribucion(rubros, totARS) {
  const labels = Object.keys(rubros);
  const cols = ['#2563eb', '#10b981', '#94a3b8'];

  document.getElementById('barra-distribucion').innerHTML = labels.map((l, i) => {
    const pct = totARS > 0 ? (rubros[l] / totARS) * 100 : 0;
    return `<div style="width:${pct}%; background:${cols[i]};"></div>`;
  }).join('');

  document.getElementById('leyenda-rubros').innerHTML = labels.map((l, i) => {
    const pct = totARS > 0 ? (rubros[l] / totARS) * 100 : 0;
    return `
      <div class="leyenda-item">
        <span><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${cols[i]};margin-right:8px;"></span>${l}</span>
        <strong>${fmt(pct, 1)}%</strong>
      </div>`;
  }).join('');
}

renderMonitor();
actualizarPreciosEnVivo();
