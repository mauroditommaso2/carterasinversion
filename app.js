let monedaActual = 'ARS';

const cotizaciones = {
  MEP: 1200.00,
  OFICIAL: 1050.00,
  precios: {
    'ARC1O': 177.12,
    'GOOGL': 8580.00
  }
};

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
      factor: 0.01,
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

let chart = null;

function fmt(n, d = 2) {
  return n.toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d });
}

function setMoneda(m) {
  monedaActual = m;
  document.getElementById('btn-ars').className = m === 'ARS' ? 'px-3 py-1 rounded-md bg-white text-slate-900 shadow-sm' : 'px-3 py-1 rounded-md text-slate-600';
  document.getElementById('btn-usd').className = m === 'USD' ? 'px-3 py-1 rounded-md bg-white text-slate-900 shadow-sm' : 'px-3 py-1 rounded-md text-slate-600';
  renderMonitor();
}

function renderMonitor() {
  const esUSD = monedaActual === 'USD';
  const tc = cotizaciones.MEP;
  const pref = esUSD ? 'USD ' : '$ ';

  let invHoyARS = 0;
  const rubros = { 'Obligaciones Negociables': 0, 'CEDEARs': 0, 'Liquidez': cartera.cajaARS + (cartera.cajaUSD * tc) };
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
    const color = ganShow >= 0 ? 'text-emerald-600' : 'text-rose-600';
    const sig = ganShow >= 0 ? '+' : '';

    tbody.innerHTML += `
      <tr class="hover:bg-slate-50">
        <td class="py-3 px-4"><div class="font-bold">${a.ticker}</div><div class="text-xs text-slate-400">${a.nombre}</div></td>
        <td class="py-3 px-4 text-right">${fmt(a.cantidad, 0)}</td>
        <td class="py-3 px-4 text-right">${pref}${fmt(pShow)}</td>
        <td class="py-3 px-4 text-right font-semibold">${pref}${fmt(valShow)}</td>
        <td class="py-3 px-4 text-right font-semibold ${color}">${sig}${pref}${fmt(ganShow)}<div class="text-xs">${sig}${fmt(pct)}%</div></td>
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

  renderChart(rubros, totARS);
}

function renderChart(rubros, totARS) {
  const labels = Object.keys(rubros);
  const vals = Object.values(rubros).map(v => monedaActual === 'USD' ? v / cotizaciones.MEP : v);
  const cols = ['#2563eb', '#10b981', '#94a3b8'];

  if (chart) chart.destroy();
  chart = new Chart(document.getElementById('chartDistribucion'), {
    type: 'doughnut',
    data: { labels, datasets: [{ data: vals, backgroundColor: cols, borderWidth: 0 }] },
    options: { cutout: '70%', plugins: { legend: { display: false } } }
  });

  document.getElementById('leyenda-rubros').innerHTML = labels.map((l, i) => `
    <div class="flex justify-between">
      <span><span class="inline-block w-3 h-3 rounded-full mr-2" style="background:${cols[i]}"></span>${l}</span>
      <strong>${fmt((Object.values(rubros)[i] / totARS) * 100, 1)}%</strong>
    </div>`).join('');
}

renderMonitor();
