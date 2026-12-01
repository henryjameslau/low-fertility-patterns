<script>
	import EarlyLateFertility from "./EarlyLateFertility.svelte";
	import CohortFertility from "./CohortFertility.svelte";
	import AnimatedWavesChart from "./AnimatedWavesChart.svelte";
	import LineChartWithLegend from "./LineChartWithLegend.svelte";

	let {
		section,
		fertilityRecords,
		asfrData,
		cohortProfiles,
		countryNames,
		yMax,
		progress = 1,
		inline = false,
		height = 500,
		expandedTable = null,
		onTableOpen = (title) => {}
	} = $props();

	const chartData = $derived(
		fertilityRecords
			.filter((record) => section.countries.includes(record.location))
			.map((record) => ({
				...record,
				label: countryNames[record.location] || record.location
			}))
	);
	const reveal = $derived(inline ? null : progress);
	let viewportWidth = $state(1440);
	const subtitle = $derived(
		section.chartType === "waves"
			? inline
				? "Number of countries at or below 1.3 births per woman, 34 historical-group countries and territories, 1980 to 2023"
				: "Period total fertility rate (births per woman), 34 historical-group countries and territories, 1980 to 2023"
			: section.chartType === "earlyLate"
				? "Annual fertility contributions from ages 15 to 29 and 30 to 49 (births per woman), 1950 to 2023"
				: section.chartType === "cohort"
					? "Age-specific fertility rates (births per 1,000 women), birth cohorts 1940, 1950, 1960 and 1970, ages 15 to 49"
					: section.countries.length === 4
						? "Period total fertility rate (births per woman), Italy, Czechia, Republic of Korea and Chile, 1950 to 2023"
						: "Period total fertility rate (births per woman), 1950 to 2023"
	);
</script>

<svelte:window bind:innerWidth={viewportWidth} />

<div class="chart-container">
	<div class="chart-header">
		<h3>{section.chartTitle}</h3>
		<p class="chart-subtitle">{subtitle}</p>
	</div>
	{#if section.chartType === "earlyLate"}
		<EarlyLateFertility
			{asfrData}
			scrollProgress={reveal}
			countries={section.countries}
			{countryNames}
			animation={!inline}
			{expandedTable}
			{onTableOpen}
		/>
	{:else if section.chartType === "cohort"}
		<CohortFertility
			profiles={cohortProfiles}
			scrollProgress={reveal}
			countries={section.countries}
			{countryNames}
			animation={!inline}
			{expandedTable}
			{onTableOpen}
		/>
	{:else if section.chartType === "waves"}
		<AnimatedWavesChart
			data={fertilityRecords}
			countries={section.countries}
			{countryNames}
			currentYear={inline ? 2023 : Math.round(1980 + progress * 43)}
			scrollProgress={reveal}
			title={section.chartTitle}
			{yMax}
			{height}
			{inline}
			{expandedTable}
			{onTableOpen}
		/>
	{:else}
		<LineChartWithLegend
			data={chartData}
			scrollProgress={reveal}
			{yMax}
			yTicks={[0, 2, 4, 6]}
			xTicks={viewportWidth < 768 ? [1950, 1980, 2023] : 4}
			trackLabels={true}
			threshold={1.3}
			{height}
			title={section.chartTitle}
			animation={!inline}
			yAxisLabel="Births per woman"
			{expandedTable}
			{onTableOpen}
		/>
	{/if}
</div>

<style>
	.chart-container {
		width: 100%;
		min-width: 0;
	}

	.chart-header {
		margin-bottom: 1rem;
	}

	h3 {
		font-size: 1.25rem;
		line-height: 1.35;
		margin: 0;
	}

	.chart-subtitle {
		font-size: 1rem;
		line-height: 1.5;
		margin: 0.5rem 0 0;
		color: #3b3b3b;
	}
</style>
