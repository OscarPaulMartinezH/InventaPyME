/* Reportes de existencias y productos más vendidos (solo administradores). */

import { api } from '../api.js';
import { state } from '../state.js';
import { $, esc, money } from '../ui/dom.js';
import { icon, table, statCard, emptyState } from '../ui/components.js';
import { toast } from '../ui/toast.js';

const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

function exportCsv() {
  const lines = [
    ['SKU', 'Producto', 'Existencia', 'Costo', 'Valor'],
    ...state.lastReports.map((row) => [row.sku, row.nombre, row.existencia, row.costo, row.valor]),
  ];
  const csv = lines.map((line) => line.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'existencias.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Reporte exportado');
}

export async function reportes() {
  const existencias = await api('reportes/existencias');
  state.lastReports = existencias;

  const totalValue = existencias.reduce((sum, row) => sum + Number(row.valor), 0);
  const totalUnits = existencias.reduce((sum, row) => sum + Number(row.existencia), 0);

  $('#contenido').innerHTML = `
    <div class="page-head">
      <div><h1>Reportes</h1><p>Valor del inventario y productos más vendidos.</p></div>
      <div class="page-actions">
        <button type="button" class="btn btn-secondary btn-sm" id="print-report">${icon('printer')} Imprimir</button>
        <button type="button" class="btn btn-primary btn-sm" id="export-csv">${icon('download')} Exportar CSV</button>
      </div>
    </div>

    <div class="stat-grid stat-grid-2">
      ${statCard({ icon: 'chart', label: 'Valor del inventario', value: money(totalValue), tone: 'brand' })}
      ${statCard({ icon: 'boxes', label: 'Unidades en existencia', value: totalUnits, tone: 'info' })}
      ${statCard({ icon: 'tag', label: 'Productos activos', value: existencias.length, tone: 'success' })}
    </div>

    <div class="stack">
      <section class="card">
        <div class="card-head">
          <div>
            <h2>Existencias</h2>
            <p class="muted small">Costo y valor por producto.</p>
          </div>
        </div>
        ${table({
          columns: [
            { label: 'SKU' },
            { label: 'Producto' },
            { label: 'Existencia' },
            { label: 'Costo' },
            { label: 'Valor' },
          ],
          rows: existencias.map((row) => [
            `<span class="mono">${esc(row.sku)}</span>`,
            esc(row.nombre),
            row.existencia,
            money(row.costo),
            `<strong>${money(row.valor)}</strong>`,
          ]),
          empty: 'No hay productos activos.',
        })}
      </section>

      <section class="card">
        <div class="card-head">
          <div>
            <h2>Más vendidos</h2>
            <p class="muted small">Pedidos confirmados y entregados en el periodo.</p>
          </div>
        </div>

        <form id="sales-form" class="inline-form sales-form" novalidate>
          <div class="field">
            <label for="d-desde">Desde</label>
            <input id="d-desde" type="date">
          </div>
          <div class="field">
            <label for="d-hasta">Hasta</label>
            <input id="d-hasta" type="date">
          </div>
          <button type="submit" class="btn btn-primary">${icon('chart')} Generar</button>
          <p class="hint">Sin fechas se muestran todos los pedidos.</p>
        </form>

        <div id="top-sellers"><p class="muted">Cargando…</p></div>
      </section>
    </div>`;

  async function loadSales() {
    const target = $('#top-sellers');
    if (!target) return;
    target.innerHTML = '<p class="muted">Cargando…</p>';

    try {
      const data = await api(
        `reportes/vendidos?desde=${encodeURIComponent($('#d-desde').value)}&hasta=${encodeURIComponent($('#d-hasta').value)}`,
      );
      target.innerHTML = data.length
        ? table({
          columns: [
            { label: '#' },
            { label: 'Producto' },
            { label: 'Vendidos' },
            { label: 'Importe' },
          ],
          rows: data.map((row, index) => [
            `<span class="muted">${index + 1}</span>`,
            esc(row.nombre),
            row.vendidos,
            money(row.importe),
          ]),
        })
        : emptyState({
          icon: 'chart',
          title: 'Sin ventas en el periodo',
          text: 'Ajusta el rango de fechas o confirma nuevos pedidos.',
        });
    } catch (error) {
      target.innerHTML = `<p class="form-error">${esc(error.message)}</p>`;
    }
  }

  $('#sales-form').addEventListener('submit', (event) => {
    event.preventDefault();
    loadSales();
  });

  $('#print-report').addEventListener('click', () => window.print());
  $('#export-csv').addEventListener('click', exportCsv);

  await loadSales();
}
