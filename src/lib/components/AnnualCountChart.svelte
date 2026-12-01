<script>
	import { scaleBand, scaleLinear } from "d3-scale";
	import ChartData from "./ChartData.svelte";

	let {
		data,
		title,
		showData = true,
		annotateLast = false,
		expandedTable = null,
		onTableOpen = (title) => {}
	} = $props();
	let width = $state(320);
	const height = 360;
	const x = $derived(
		scaleBand()
			.domain(data.map((row) => row.year))
			.range([35, width - 18])
			.padding(0.15)
	);
	const y = scaleLinear()
		.domain([0, 34])
		.range([height - 40, 25]);
	const last = $derived(data.at(-1));
	const columns = [
		{ key: "year", label: "Year", numeric: true, formatter: (value) => String(value) },
		{
			key: "count_table1",
			label: "Countries at or below 1.3 births per woman",
			numeric: true,
			dp: 0
		}
	];
</script>

<div class="annual-count-chart" bind:clientWidth={width}>
	<svg {height} width="100%" role="img" aria-label={title}>
		{#each [0, 10, 20, 30] as value}
			<line x1="35" x2={width - 18} y1={y(value)} y2={y(value)} stroke="#d9d9d9" />
			<text x="27" y={y(value)} dy="0.35em" text-anchor="end">{value}</text>
		{/each}
		{#each data as row}
			<rect
				class="count-bar"
				data-year={row.year}
				data-count={row.count_table1}
				x={x(row.year)}
				y={y(row.count_table1)}
				width={x.bandwidth()}
				height={y(0) - y(row.count_table1)}
				fill="#206095"
			>
				<title>{row.year}: {row.count_table1} countries</title>
			</rect>
		{/each}
		{#if annotateLast && last}
			<g
				class="count-annotation"
				transform="translate({x(last.year) + x.bandwidth() / 2},{y(last.count_table1)})"
			>
				<text class="annotation-label" y="-61" text-anchor="end">
					<tspan x="-8">{last.count_table1} countries in lowest-low</tspan>
					<tspan x="-8" dy="20">fertility in {last.year}</tspan>
				</text>
				<path d="M -24,-32 L 0,-22 L 0,-3" fill="none" stroke="#323132" />
				<polyline class="annotation-arrow" points="-4,-9 0,-3 4,-9" fill="none" stroke="#323132" />
			</g>
		{/if}
		<g class="x-axis">
			{#each [1980, 2000, 2023] as year}
				<g class="tick" transform="translate({x(year) + x.bandwidth() / 2},{y(0)})">
					<line y2="5" stroke="#707071" />
					<text y="23" text-anchor={year === 2023 ? "end" : year === 1980 ? "start" : "middle"}
						>{year}</text
					>
				</g>
			{/each}
		</g>
	</svg>
	{#if showData}
		<ChartData {title} {data} {columns} {expandedTable} {onTableOpen} />
	{/if}
</div>

<style>
	.annual-count-chart {
		width: 100%;
	}
	svg {
		display: block;
	}
	text {
		font-size: 14px;
		fill: #707071;
	}
	.annotation-label {
		fill: #323132;
	}
</style>
