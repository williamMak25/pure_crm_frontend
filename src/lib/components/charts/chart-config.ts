import {
	ArcElement,
	BarController,
	BarElement,
	CategoryScale,
	Chart,
	DoughnutController,
	Filler,
	LinearScale,
	LineController,
	LineElement,
	PointElement,
	Tooltip,
	type ChartOptions,
	type Plugin,
	type TooltipItem
} from 'chart.js';
import { formatMoney, formatNumber } from '#lib/utils/format.ts';

// Register only what we use (tree-shakeable Chart.js).
Chart.register(
	LineController,
	LineElement,
	PointElement,
	BarController,
	BarElement,
	DoughnutController,
	ArcElement,
	CategoryScale,
	LinearScale,
	Tooltip,
	Filler
);

/** Figma colour tokens used by charts. */
export const CHART_COLORS = {
	brand: '#D51F2E',
	brandLight: '#F7A9AF',
	green: '#22C55E',
	blue: '#3B82F6',
	amber: '#F59E0B',
	neutral: '#A3A3A3',
	grid: '#E5E5E5',
	tick: '#525252'
} as const;

export const CATEGORY_PALETTE = [CHART_COLORS.brand, CHART_COLORS.brandLight, CHART_COLORS.blue, CHART_COLORS.green, CHART_COLORS.neutral];

Chart.defaults.font.family = "'Inter Variable', 'Inter', system-ui, sans-serif";
Chart.defaults.font.size = 12;
Chart.defaults.color = CHART_COLORS.tick;

const baseTooltip = {
	backgroundColor: '#262626',
	padding: 10,
	cornerRadius: 8,
	titleFont: { weight: 500 as const }
};

const moneyLabel = (ctx: TooltipItem<'line'> | TooltipItem<'bar'>) =>
	` ${ctx.dataset.label}: ${formatMoney(Number((ctx.parsed as { y: number }).y))}`;

const moneyTooltip = { ...baseTooltip, callbacks: { label: moneyLabel } };

/** Revenue & Expenses line chart: full grid, ticks outside axis, hollow points (Figma "Chart"). */
export const lineOptions: ChartOptions<'line'> = {
	responsive: true,
	maintainAspectRatio: false,
	interaction: { mode: 'index', intersect: false },
	layout: { padding: { top: 6, right: 6 } },
	plugins: { legend: { display: false }, tooltip: moneyTooltip },
	elements: {
		line: { borderWidth: 1, tension: 0 },
		point: { radius: 5, hoverRadius: 6, borderWidth: 1, backgroundColor: '#fff' }
	},
	scales: {
		x: {
			grid: { color: CHART_COLORS.grid, tickLength: 10 },
			border: { color: '#262626' },
			ticks: { padding: 6 }
		},
		y: {
			beginAtZero: true,
			grid: { color: CHART_COLORS.grid, tickLength: 10 },
			border: { color: '#262626' },
			ticks: { count: 5, padding: 6, callback: (v) => String(Math.round(Number(v))) }
		}
	}
};

export const barOptions: ChartOptions<'bar'> = {
	responsive: true,
	maintainAspectRatio: false,
	plugins: { legend: { display: false }, tooltip: moneyTooltip },
	datasets: { bar: { borderRadius: 6, maxBarThickness: 28, categoryPercentage: 0.6 } },
	scales: {
		x: { grid: { display: false }, border: { color: CHART_COLORS.grid } },
		y: {
			beginAtZero: true,
			grid: { color: CHART_COLORS.grid },
			border: { display: false },
			ticks: { maxTicksLimit: 5, callback: (v) => `${formatNumber(Number(v) / 1_000_000)}M` }
		}
	}
};

export const doughnutOptions: ChartOptions<'doughnut'> = {
	responsive: true,
	maintainAspectRatio: false,
	cutout: '68%',
	plugins: {
		legend: { display: false },
		tooltip: { ...baseTooltip, callbacks: { label: (ctx) => ` ${ctx.label}: ${ctx.parsed}%` } }
	}
};

export { Chart };

/** A dashed reference line at `value` on the value axis ("Target 100%"), drawn under the data. */
export function referenceLine<T extends 'bar' | 'line'>(value: number, label: string): Plugin<T> {
	return {
		id: 'referenceLine',
		beforeDatasetsDraw(chart) {
			const horizontal = (chart.options as { indexAxis?: string }).indexAxis === 'y';
			const scale = horizontal ? chart.scales.x : chart.scales.y;
			if (!scale) return;
			const at = scale.getPixelForValue(value);
			const { ctx, chartArea: area } = chart;
			ctx.save();
			ctx.strokeStyle = CHART_COLORS.tick;
			ctx.lineWidth = 1;
			ctx.setLineDash([4, 4]);
			ctx.beginPath();
			if (horizontal) (ctx.moveTo(at, area.top), ctx.lineTo(at, area.bottom));
			else (ctx.moveTo(area.left, at), ctx.lineTo(area.right, at));
			ctx.stroke();
			ctx.setLineDash([]);
			ctx.fillStyle = CHART_COLORS.tick;
			ctx.font = `11px ${Chart.defaults.font.family}`;
			ctx.textAlign = horizontal ? 'center' : 'right';
			if (horizontal) ctx.fillText(label, at, area.top - 4);
			else ctx.fillText(label, area.right, at - 4);
			ctx.restore();
		}
	};
}

/** Categorical series colours in a fixed order (checked for colour-blind separation); never cycled. */
export const SERIES_COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'];
