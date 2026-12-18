import React, { useEffect, useMemo, useState } from 'react';
import API_URL, { apiFetch } from '../utils/api';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement,
  PointElement, LineElement, ArcElement, Tooltip, Legend
} from 'chart.js';
import { Bar, Doughnut, Line, Pie } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, ArcElement, Tooltip, Legend);

const SCHEMES = [
  ['all', 'All Schemes'], ['nhm', 'NHM'], ['15th-finance', '15th Finance'],
  ['pm-abhim', 'PM-ABHIM'], ['pmjvk', 'PMJVK'], ['ayush', 'AYUSH'],
  ['adb', 'ADB'], ['ndb', 'NDB']
];

const CHARTS = [
  ['workStatus', 'Work Status Distribution', 'bi-pie-chart', 'doughnut'],
  ['districtWorks', 'District-wise Works', 'bi-bar-chart', 'bar'],
  ['circleWorks', 'Circle-wise Works', 'bi-bar-chart-line', 'bar'],
  ['schemeWorks', 'Scheme-wise Works', 'bi-pie-chart-fill', 'pie'],
  ['approvalYearTrend', 'Approval Year Trend', 'bi-graph-up', 'line'],
  ['districtCost', 'District-wise Project Cost', 'bi-currency-rupee', 'bar'],
  ['circleCost', 'Circle-wise Project Cost', 'bi-currency-rupee', 'bar'],
  ['contractorWorks', 'Contractor-wise Works', 'bi-people', 'bar'],
  ['monthlyProgress', 'Monthly Work Progress', 'bi-calendar3', 'line'],
  ['districtStatus', 'Work Status by District', 'bi-bar-chart-steps', 'stacked']
];

const COLORS = ['#2563eb', '#16a34a', '#f59e0b', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#64748b'];
const INITIAL_FILTERS = { scheme: 'all', circle: '', district: '', approvalYear: '' };

function buildData(key, type, rows) {
  const labels = [...new Set(rows.map(row => String(row.label ?? row.name ?? 'Not specified')))];
  if (type === 'pie' || type === 'doughnut') {
    return {
      labels,
      datasets: [{
        data: labels.map(label => {
          const row = rows.find(item => String(item.label ?? item.name ?? 'Not specified') === label);
          return Number(row?.value ?? row?.count ?? 0);
        }),
        backgroundColor: labels.map((_, i) => COLORS[i % COLORS.length])
      }]
    };
  }

  if (type === 'stacked') {
    const statuses = [...new Set(rows.map(row => row.status || 'Other'))];
    return {
      labels,
      datasets: statuses.map((status, i) => ({
        label: status,
        data: labels.map(label => {
          const row = rows.find(item =>
            String(item.label ?? item.name ?? 'Not specified') === label &&
            (item.status || 'Other') === status
          );
          return Number(row?.value ?? row?.count ?? 0);
        }),
        backgroundColor: COLORS[i % COLORS.length]
      }))
    };
  }

  return {
    labels,
    datasets: [{
      label: key.toLowerCase().includes('cost') ? 'Project Cost' : 'Works',
      data: labels.map(label => {
        const row = rows.find(item => String(item.label ?? item.name ?? 'Not specified') === label);
        return Number(row?.value ?? row?.count ?? 0);
      }),
      borderColor: COLORS[0],
      backgroundColor: type === 'line' ? 'rgba(37, 99, 235, .15)' : COLORS[0],
      fill: type === 'line',
      tension: .35,
      borderRadius: type === 'bar' ? 5 : 0
    }]
  };
}

function ChartCard({ definition, rows }) {
  const [key, title, icon, type] = definition;
  const data = buildData(key, type, rows);
  const isCircular = type === 'pie' || type === 'doughnut';
  const Component = type === 'pie' ? Pie : type === 'doughnut' ? Doughnut : type === 'line' ? Line : Bar;
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: isCircular || type === 'stacked', position: 'bottom' } },
    ...(isCircular ? {} : {
      scales: {
        x: { stacked: type === 'stacked', grid: { display: false } },
        y: { stacked: type === 'stacked', beginAtZero: true, ticks: { precision: 0 } }
      }
    })
  };

  return (
    <div className="col-12 col-xl-6">
      <div className="panel h-100 charts-panel">
        <div className="panel-header">
          <div>
            <h2 className="h5 mb-1 section-title">
              <i className={`bi ${icon} me-2`} aria-hidden="true" />
              <span>{title}</span>
            </h2>
            <p className="text-muted mb-0">Project data based on selected filters.</p>
          </div>
        </div>
        <div className="charts-canvas-wrap">
          {rows.length ? <Component data={data} options={options} /> : (
            <div className="charts-empty">
              <i className="bi bi-bar-chart" />
              <span>No data available for the selected filters.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Charts() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [options, setOptions] = useState({ circles: [], districts: [], approvalYears: [] });
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const query = useMemo(() => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => value && params.set(key, value));
    return params.toString();
  }, [filters]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        setError('');
        const response = await apiFetch(`${API_URL}/charts/dashboard${query ? `?${query}` : ''}`);
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Unable to load chart data.');
        if (alive) {
          setData(result.charts || {});
          setOptions(result.filters || { circles: [], districts: [], approvalYears: [] });
        }
      } catch (err) {
        if (alive) {
          setError(err.message || 'Unable to load chart data.');
          setData({});
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [query]);

  const changeFilter = (key, value) => setFilters(prev => ({ ...prev, [key]: value }));
  const summary = data.summary || {};

  return (
    <>
      <div className="page-heading">
        <div className="page-heading-copy">
          <span className="page-icon"><i className="bi bi-bar-chart-line" aria-hidden="true" /></span>
          <div>
            <p className="eyebrow mb-1">Analytics</p>
            <h1 className="h3 mb-1">Charts</h1>
            <p className="text-muted mb-0">Analyze scheme-wise works, project costs, and progress.</p>
          </div>
        </div>
      </div>

      <section className="panel mt-3">
        <div className="panel-header">
          <div>
            <h2 className="h5 mb-1 section-title"><i className="bi bi-funnel me-2" />Chart Filters</h2>
            <p className="text-muted mb-0">Filters update all charts.</p>
          </div>
          <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => setFilters(INITIAL_FILTERS)}>
            <i className="bi bi-arrow-counterclockwise me-1" />Reset
          </button>
        </div>
        <div className="row g-3 p-3">
          <div className="col-12 col-md-6 col-xl-3">
            <label className="form-label" htmlFor="chart-scheme">Scheme</label>
            <select id="chart-scheme" className="form-select" value={filters.scheme} onChange={e => changeFilter('scheme', e.target.value)}>
              {SCHEMES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div className="col-12 col-md-6 col-xl-3">
            <label className="form-label" htmlFor="chart-circle">Circle</label>
            <select id="chart-circle" className="form-select" value={filters.circle} onChange={e => changeFilter('circle', e.target.value)}>
              <option value="">All Circles</option>
              {options.circles.map(value => <option key={value} value={value}>{value}</option>)}
            </select>
          </div>
          <div className="col-12 col-md-6 col-xl-3">
            <label className="form-label" htmlFor="chart-district">District</label>
            <select id="chart-district" className="form-select" value={filters.district} onChange={e => changeFilter('district', e.target.value)}>
              <option value="">All Districts</option>
              {options.districts.map(value => <option key={value} value={value}>{value}</option>)}
            </select>
          </div>
          <div className="col-12 col-md-6 col-xl-3">
            <label className="form-label" htmlFor="chart-year">Approval Year</label>
            <select id="chart-year" className="form-select" value={filters.approvalYear} onChange={e => changeFilter('approvalYear', e.target.value)}>
              <option value="">All Years</option>
              {options.approvalYears.map(value => <option key={value} value={value}>{value}</option>)}
            </select>
          </div>
        </div>
      </section>

      {error && <div className="alert alert-danger mt-3">{error}
        <div className="small mt-1">This page requires the authenticated backend endpoint <code>/api/charts/dashboard</code>. The endpoint must return aggregated data from your scheme tables.</div>
      </div>}

      {/* <section className="row g-3 mt-1">
        {[
          ['Total Works', summary.totalWorks],
          ['Completed Works', summary.completedWorks],
          ['In Progress', summary.inProgressWorks],
          ['Total Project Cost', summary.totalProjectCost == null ? null : `₹${Number(summary.totalProjectCost).toLocaleString('en-IN')}`]
        ].map(([label, value]) => (
          <div className="col-12 col-md-6 col-xl-3" key={label}>
            <div className="panel charts-summary-card h-100">
              <p className="text-muted mb-1">{label}</p>
              <div className="h3 mb-0">{loading || value == null ? '—' : typeof value === 'number' ? value.toLocaleString('en-IN') : value}</div>
            </div>
          </div>
        ))}
      </section> */}

      {loading && <div className="text-center py-4"><span className="spinner-border spinner-border-sm me-2" />Loading analytics...</div>}

      <section className="row g-3 mt-1">
        {CHARTS.map(definition => (
          <ChartCard key={definition[0]} definition={definition} rows={Array.isArray(data[definition[0]]) ? data[definition[0]] : []} />
        ))}
      </section>
    </>
  );
}
