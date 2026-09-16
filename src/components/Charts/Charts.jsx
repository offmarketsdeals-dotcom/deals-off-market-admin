import { Line, Doughnut, Bar } from 'react-chartjs-2'
import { chartColors } from './chartSetup'
import './Charts.css'

const baseOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      display: false,
    },
    tooltip: {
      backgroundColor: '#2F4050',
      titleColor: '#fff',
      bodyColor: '#fff',
      padding: 12,
      cornerRadius: 8,
      displayColors: false,
    },
  },
}

export const ChartCard = ({ title, subtitle, action, children, className = '' }) => (
  <div className={`chart-card ${className}`}>
    <div className="chart-card-head">
      <div>
        <h3>{title}</h3>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </div>
    <div className="chart-card-body">{children}</div>
  </div>
)

export const GrowthLineChart = ({ labels, users, properties }) => {
  const data = {
    labels,
    datasets: [
      {
        label: 'Users',
        data: users,
        borderColor: chartColors.gold,
        backgroundColor: (ctx) => {
          const { ctx: c, chartArea } = ctx.chart
          if (!chartArea) return chartColors.goldSoft
          const g = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom)
          g.addColorStop(0, 'rgba(196, 154, 0, 0.35)')
          g.addColorStop(1, 'rgba(196, 154, 0, 0)')
          return g
        },
        fill: true,
        tension: 0.4,
        borderWidth: 3,
        pointRadius: 3,
        pointBackgroundColor: chartColors.gold,
        pointHoverRadius: 6,
      },
      {
        label: 'Properties',
        data: properties,
        borderColor: chartColors.navy,
        backgroundColor: (ctx) => {
          const { ctx: c, chartArea } = ctx.chart
          if (!chartArea) return chartColors.navySoft
          const g = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom)
          g.addColorStop(0, 'rgba(47, 64, 80, 0.3)')
          g.addColorStop(1, 'rgba(47, 64, 80, 0)')
          return g
        },
        fill: true,
        tension: 0.4,
        borderWidth: 3,
        pointRadius: 3,
        pointBackgroundColor: chartColors.navy,
        pointHoverRadius: 6,
      },
    ],
  }

  const options = {
    ...baseOptions,
    plugins: {
      ...baseOptions.plugins,
      legend: {
        display: true,
        position: 'top',
        align: 'end',
        labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 8, padding: 16 },
      },
    },
    scales: {
      x: { grid: { display: false }, border: { display: false } },
      y: {
        beginAtZero: true,
        grid: { color: chartColors.grid },
        border: { display: false },
        ticks: { precision: 0 },
      },
    },
  }

  return <Line data={data} options={options} />
}

export const StatusDoughnut = ({ active, sold, pending }) => {
  const data = {
    labels: ['Active', 'Sold', 'Pending'],
    datasets: [
      {
        data: [active, sold, pending],
        backgroundColor: [chartColors.success, chartColors.gold, chartColors.info],
        borderWidth: 0,
        hoverOffset: 8,
      },
    ],
  }

  const options = {
    ...baseOptions,
    cutout: '70%',
    plugins: {
      ...baseOptions.plugins,
      legend: {
        display: true,
        position: 'bottom',
        labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 8, padding: 16 },
      },
    },
  }

  return <Doughnut data={data} options={options} />
}

export const EmailPerfLine = ({ labels, sent, opened, clicked }) => {
  const mk = (data, color) => ({
    data,
    borderColor: color,
    backgroundColor: color,
    tension: 0.4,
    borderWidth: 2.5,
    pointRadius: 2.5,
    pointHoverRadius: 5,
  })
  const data = {
    labels,
    datasets: [
      { label: 'Sent', ...mk(sent, chartColors.info) },
      { label: 'Opened', ...mk(opened, chartColors.success) },
      { label: 'Clicked', ...mk(clicked, '#8b5cf6') },
    ],
  }
  const options = {
    ...baseOptions,
    plugins: {
      ...baseOptions.plugins,
      legend: {
        display: true,
        position: 'bottom',
        labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 7, padding: 12, font: { size: 11 } },
      },
    },
    scales: {
      x: { grid: { display: false }, border: { display: false }, ticks: { font: { size: 10 } } },
      y: { beginAtZero: true, grid: { color: chartColors.grid }, border: { display: false }, ticks: { font: { size: 10 }, precision: 0 } },
    },
  }
  return <Line data={data} options={options} />
}

/** Property Views analytics — Views / Unique Visitors / Saves */
export const ViewsPerfLine = ({ labels, views, unique, saves }) => {
  const mk = (data, color, fill = false) => ({
    data,
    borderColor: color,
    backgroundColor: fill ? `${color}22` : color,
    fill,
    tension: 0.4,
    borderWidth: 2.5,
    pointRadius: 2.5,
    pointHoverRadius: 5,
  })
  const data = {
    labels,
    datasets: [
      { label: 'Views', ...mk(views, chartColors.info, true) },
      { label: 'Unique Visitors', ...mk(unique, chartColors.success) },
      { label: 'Saves', ...mk(saves, chartColors.gold) },
    ],
  }
  const options = {
    ...baseOptions,
    plugins: {
      ...baseOptions.plugins,
      legend: {
        display: true,
        position: 'bottom',
        labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 7, padding: 12, font: { size: 11 } },
      },
    },
    scales: {
      x: { grid: { display: false }, border: { display: false }, ticks: { font: { size: 10 } } },
      y: { beginAtZero: true, grid: { color: chartColors.grid }, border: { display: false }, ticks: { font: { size: 10 }, precision: 0 } },
    },
  }
  return <Line data={data} options={options} />
}

export const SmsPerfBar = ({ labels, delivered }) => {
  const data = {
    labels,
    datasets: [
      {
        data: delivered,
        backgroundColor: (ctx) => {
          const { ctx: c, chartArea } = ctx.chart
          if (!chartArea) return chartColors.info
          const g = c.createLinearGradient(0, chartArea.bottom, 0, chartArea.top)
          g.addColorStop(0, 'rgba(59, 130, 246, 0.45)')
          g.addColorStop(1, chartColors.info)
          return g
        },
        borderRadius: 6,
        maxBarThickness: 26,
      },
    ],
  }
  const options = {
    ...baseOptions,
    scales: {
      x: { grid: { display: false }, border: { display: false }, ticks: { font: { size: 10 } } },
      y: { beginAtZero: true, grid: { color: chartColors.grid }, border: { display: false }, ticks: { font: { size: 10 }, precision: 0 } },
    },
  }
  return <Bar data={data} options={options} />
}

export const TopViewedBar = ({ labels, views }) => {
  const data = {
    labels,
    datasets: [
      {
        label: 'Views',
        data: views,
        backgroundColor: (ctx) => {
          const { ctx: c, chartArea } = ctx.chart
          if (!chartArea) return chartColors.gold
          const g = c.createLinearGradient(0, chartArea.bottom, 0, chartArea.top)
          g.addColorStop(0, 'rgba(196, 154, 0, 0.55)')
          g.addColorStop(1, chartColors.gold)
          return g
        },
        borderRadius: 8,
        maxBarThickness: 40,
      },
    ],
  }

  const options = {
    ...baseOptions,
    scales: {
      x: { grid: { display: false }, border: { display: false } },
      y: {
        beginAtZero: true,
        grid: { color: chartColors.grid },
        border: { display: false },
        ticks: { precision: 0 },
      },
    },
  }

  return <Bar data={data} options={options} />
}
