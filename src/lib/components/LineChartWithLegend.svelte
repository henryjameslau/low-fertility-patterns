<script>
	import { LineChart } from "@onsvisual/svelte-charts";
	import ChartData from "./ChartData.svelte";
	import LineEndpoints from "./LineEndpoints.svelte";
	import { reducedMotion } from "$lib/reduced-motion.svelte.js";

	// Legacy types omit SVG snippet props and the explicit tick arrays supported by AxisY.
	const Chart = /** @type {import("svelte").ComponentType<import("svelte").SvelteComponent<
		Omit<import("svelte").ComponentProps<typeof LineChart>, "yTicks" | "xTicks"> &
		{ svg?: import("svelte").Snippet, yTicks?: number | number[], xTicks?: number | number[] }
	>>} */ (LineChart);

	let {
		data = [],
		zKey = "location",
		labelKey = "label",
		height = 500,
		xKey = "year",
		yKey = "tfr",
		xAxisLabel = "Year",
		yAxisLabel = "Total Fertility Rate",
		title = "Fertility rates by country",
		animation = true,
		duration = 800,
		scrollProgress = null,
		yMax = null,
		xTicks = /** @type {number | number[]} */ (4),
		yTicks = /** @type {number | number[]} */ (4),
		trackLabels = false,
		cursorPrefix = "",
		showCursorLabel = true,
		cursorAnnotationAtBottom = false,
		cursorAnnotation = /** @type {import("svelte").Snippet | null} */ (null),
		threshold = null,
		colors = ["#206095", "#A8BD3A", "#003C57", "#27A0CC"],
		labelColorOverrides = {},
		showLabels = true,
		showSymbols = true,
		showData = true,
		paddingRight = 135,
		highlighted = null,
		expandedTable = null,
		onTableOpen = (title) => {}
	} = $props();

	const motion = reducedMotion();
	const revealProgress = $derived(
		motion.current || scrollProgress === null ? 1 : Math.max(0, Math.min(1, scrollProgress))
	);
	const series = $derived([...new Set(data.map((record) => record[zKey]))]);
	const sortedData = $derived([...data].sort((a, b) => a[xKey] - b[xKey]));
	const labelColors = $derived({ "#A8BD3A": "#66751F", ...labelColorOverrides });
	const columns = $derived([
		{ key: labelKey, label: "Series" },
		{
			key: xKey,
			label: xAxisLabel,
			numeric: true,
			dp: 0,
			formatter: xKey === "year" ? (value) => String(value) : undefined
		},
		{ key: yKey, label: yAxisLabel || "Fertility rate", numeric: true, dp: 3 }
	]);
</script>

<div class="direct-label-chart">
	<div role="img" aria-label={title}>
		{#key series.join("|")}
			<Chart
				data={sortedData}
				{height}
				{xKey}
				{yKey}
				{zKey}
				{labelKey}
				animation={animation && !motion.current}
				{duration}
				{xAxisLabel}
				{yAxisLabel}
				{colors}
				{yMax}
				{xTicks}
				{yTicks}
				line={false}
				zDomain={series}
				xFormatTickString="d"
				xForceTicks={false}
				yTrimGridlinesRight={true}
				padding={{ top: 35, bottom: 63, left: 35, right: paddingRight }}
				alt=""
				table={false}
			>
				{#snippet svg()}
					<LineEndpoints
						{revealProgress}
						{trackLabels}
						{cursorPrefix}
						{showCursorLabel}
						{cursorAnnotationAtBottom}
						cursorAnnotation={scrollProgress !== null && !motion.current ? cursorAnnotation : null}
						{threshold}
						{showLabels}
						{showSymbols}
						labelColorOverrides={labelColors}
						{highlighted}
						showCursor={scrollProgress !== null && !motion.current}
					/>
				{/snippet}
			</Chart>
		{/key}
	</div>
	{#if scrollProgress === null && showData}
		<ChartData {title} data={sortedData} {columns} {expandedTable} {onTableOpen} />
	{/if}
</div>

<style>
	.direct-label-chart {
		width: 100%;
	}
</style>
