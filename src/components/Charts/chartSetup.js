import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
)

// Brand palette shared across all admin charts
export const chartColors = {
  gold: '#B68A37',
  goldSoft: 'rgba(182, 138, 55, 0.15)',
  navy: '#2F4050',
  navySoft: 'rgba(47, 64, 80, 0.15)',
  success: '#059669',
  successSoft: 'rgba(5, 150, 105, 0.15)',
  info: '#3b82f6',
  infoSoft: 'rgba(59, 130, 246, 0.15)',
  warning: '#B68A37',
  danger: '#dc2626',
  grid: 'rgba(0, 0, 0, 0.05)',
  text: '#6C6C6C',
}

ChartJS.defaults.font.family =
  "'Plus Jakarta Sans', system-ui, sans-serif"
ChartJS.defaults.color = chartColors.text
ChartJS.defaults.font.size = 11

export default ChartJS
