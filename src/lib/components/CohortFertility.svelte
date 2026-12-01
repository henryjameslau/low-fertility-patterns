<script>
	import LineChartWithLegend from "./LineChartWithLegend.svelte";
	import ChartData from "./ChartData.svelte";

	let {
		profiles = [],
		countries = [],
		countryNames = {},
		scrollProgress = null,
		animation = true,
		idPrefix = "cohort-facet",
		tableTitle = "Age-specific fertility by birth cohort in Japan and the USA",
		expandedTable = null,
		onTableOpen = (title) => {}
	} = $props();
	let viewportWidth = $state(1440);
	const mobile = $derived(viewportWidth < 768);
	// ONScolours.sequential.standard[4]: https://github.com/ONSdigital/Charts/blob/main/lib/colours.js
	const cohortColors = ["#CDE594", "#80C6A3", "#1F9EB7", "#080C54"];
	const chartHeight = $derived(viewportWidth < 768 ? 224 : 400);
	const chartData = $derived(
		profiles
			.filter((record) => countries.includes(record.location))
			.sort((a, b) => a.cohortYear - b.cohortYear || a.age - b.age)
			.map((record) => ({
				...record,
				ratePer1000: record.rate * 1000,
				label: `Born ${record.cohortYear}`
			}))
	);
	const yMax = $derived(
		Math.max(50, Math.ceil(Math.max(0, ...chartData.map((record) => record.ratePer1000)) / 50) * 50)
	);
	const cohortYears = $derived(
		[...new Set(chartData.map((record) => record.cohortYear))].sort((a, b) => a - b)
	);
	const tableData = $derived(
		chartData.map((row) => ({ ...row, country: countryNames[row.location] || row.location }))
	);
	const columns = [
		{ key: "country", label: "Country" },
		{ key: "cohortYear", label: "Birth year", numeric: true, formatter: (value) => String(value) },
		{ key: "age", label: "Age", numeric: true, dp: 0 },
		{ key: "ratePer1000", label: "Births per 1,000 women", numeric: true, dp: 3 }
	];
</script>

<svelte:window bind:innerWidth={viewportWidth} />

<div class="chart-container">
	{#if chartData.length}
		<p class="facet-units">Age-specific fertility rate: births per 1,000 women at each age</p>
		{#if mobile}
			<ul class="cohort-legend" aria-label="Birth cohorts, oldest to youngest">
				{#each cohortYears as year, index}
					<li>
						<span
							class="legend-line"
							style:background-color={cohortColors[index]}
							aria-hidden="true"
						></span>
						Born {year}
					</li>
				{/each}
			</ul>
		{/if}
		<div class="cohort-age-facets">
			{#each countries as iso3 (iso3)}
				{@const countryName = countryNames[iso3] || iso3}
				{@const countryData = chartData.filter((record) => record.location === iso3)}
				<section class="country-facet" data-country={iso3} aria-labelledby={idPrefix + "-" + iso3}>
					<h4 id={idPrefix + "-" + iso3}>{countryName}</h4>
					{#if countryData.length}
						<LineChartWithLegend
							data={countryData}
							{scrollProgress}
							{animation}
							showData={false}
							showLabels={!mobile}
							showSymbols={!mobile}
							paddingRight={mobile ? 18 : 135}
							colors={cohortColors}
							labelColorOverrides={{
								"#CDE594": "#66751F",
								"#80C6A3": "#005253",
								"#1F9EB7": "#206095"
							}}
							{expandedTable}
							{onTableOpen}
							{yMax}
							xTicks={3}
							yTicks={5}
							height={chartHeight}
							xKey="age"
							yKey="ratePer1000"
							zKey="cohortYear"
							labelKey="label"
							title={"Age-specific fertility by birth cohort in " + countryName}
							trackLabels={true}
							cursorPrefix="Age "
							xAxisLabel="Age"
							yAxisLabel=""
						/>
					{:else}
						<p class="no-data">No complete cohort age profiles available for {countryName}.</p>
					{/if}
				</section>
			{/each}
		</div>
		<div class="chart-note">
			<p>
				<strong>Source: UN WPP 2024.</strong> Complete ages 15-49; no imputation. Calendar year = birth
				year + age. Divide the sum of the rates by 1,000 for births per woman over these ages.
			</p>
		</div>
		{#if scrollProgress === null}
			<ChartData title={tableTitle} data={tableData} {columns} {expandedTable} {onTableOpen} />
		{/if}
	{:else}
		<p class="no-data">No complete cohort age profiles available for selected countries.</p>
	{/if}
</div>

<style>
	.chart-container {
		width: 100%;
	}

	.cohort-age-facets {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1.5rem;
	}

	.cohort-legend {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.5rem 1rem;
		list-style: none;
		padding: 0;
		margin: 0 0 0.5rem;
		font-size: 14px;
	}

	.cohort-legend li {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin: 0;
		line-height: 1.4;
	}

	.legend-line {
		width: 1.5rem;
		height: 3px;
		flex-shrink: 0;
	}

	.facet-units {
		margin: 0 0 0.75rem;
		font-size: 14px;
		color: #707071;
	}

	.country-facet {
		min-width: 0;
	}

	.country-facet h4 {
		margin: 0 0 0.5rem;
		font-size: 1.125rem;
		text-align: center;
	}

	.chart-note {
		margin-top: 12px;
		font-size: 13px;
		line-height: 1.4;
	}

	.chart-note p {
		margin: 4px 0;
	}

	.no-data {
		text-align: center;
		color: #666;
		font-size: 14px;
		padding: 40px 20px;
	}

	@media (max-width: 767px) {
		.cohort-age-facets {
			grid-template-columns: 1fr;
			gap: 1rem;
		}
	}

	@media (min-width: 360px) and (max-width: 767px) {
		.cohort-legend {
			grid-template-columns: repeat(4, minmax(0, 1fr));
			column-gap: 0.5rem;
		}

		.cohort-legend li {
			gap: 0.25rem;
		}

		.legend-line {
			width: 0.75rem;
		}
	}
</style>
