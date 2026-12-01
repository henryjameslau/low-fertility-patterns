<script>
	import { asset } from "$app/paths";
	import {
		PhaseBanner,
		Header,
		Hero,
		Main,
		Section,
		Footer,
		Button,
		Dropdown
	} from "@onsvisual/svelte-components";
	import CountrySelect from "$lib/components/CountrySelect.svelte";
	import GuidedStory from "$lib/components/GuidedStory.svelte";
	import LineChartWithLegend from "$lib/components/LineChartWithLegend.svelte";
	import EarlyLateFertility from "$lib/components/EarlyLateFertility.svelte";
	import CohortFertility from "$lib/components/CohortFertility.svelte";
	import { fly } from "svelte/transition";
	import { reducedMotion } from "$lib/reduced-motion.svelte.js";
	import {
		loadCountries,
		loadFertilityData,
		loadASFRData,
		buildCohortAgeProfiles
	} from "$lib/data/fertility-client.js";

	// Data state
	let countries = $state([]);
	let fertilityRecords = $state([]);
	let cohortProfiles = $state([]);
	let asfrData = $state({});
	let table1Countries = $state([]);
	let comparatorCountries = $state([]);
	let isLoading = $state(true);
	let error = $state(null);

	// Load data on mount
	$effect(() => {
		loadAllData();
	});

	async function loadAllData() {
		try {
			isLoading = true;
			console.log("Loading data on client...");

			const countriesData = await loadCountries();
			const fertilityData = await loadFertilityData();
			const asfrDataResult = await loadASFRData();
			const profiles = buildCohortAgeProfiles(
				asfrDataResult,
				["JPN", "USA"],
				[1940, 1950, 1960, 1970]
			);

			console.log("Data loaded successfully:", {
				countries: countriesData.length,
				fertilityRecords: fertilityData.length
			});

			countries = countriesData;
			fertilityRecords = fertilityData;
			cohortProfiles = profiles;
			asfrData = asfrDataResult;

			table1Countries = countries.filter((c) => c.type === "Table1");
			comparatorCountries = countries.filter((c) => c.type === "Comparator");

			isLoading = false;
		} catch (err) {
			console.error("Failed to load data:", err);
			error = err.message;
			isLoading = false;
		}
	}

	let allCountries = $derived([...table1Countries, ...comparatorCountries]);

	// Prepare country names map - computed
	let countryNamesMap = $derived.by(() => {
		const map = {};
		allCountries.forEach((c) => {
			map[c.id] = c.name;
		});
		return map;
	});

	const motion = reducedMotion();
	const periodYMax = $derived(Math.max(2.5, ...fertilityRecords.map((record) => record.tfr)));

	// Interactive explorer state
	let selectedCountries = $state(["ITA", "CZE", "KOR", "CHL"]);
	const explorerMeasures = [
		"Total fertility rate (births per woman)",
		"Fertility by age group (births per woman)",
		"Age-specific fertility by birth cohort"
	];
	let explorerMeasure = $state(explorerMeasures[0]);

	// Add country to explorer
	function handleAddCountry(country) {
		if (!selectedCountries.includes(country.id)) {
			selectedCountries.push(country.id);
			selectedCountries = selectedCountries;
		}
	}

	// Remove country from explorer
	function handleRemoveCountry(id) {
		selectedCountries = selectedCountries.filter((c) => c !== id);
	}

	// Define static scrolly sections with chart data - computed
	const staticSections = $derived.by(() => {
		const allT1Countries = table1Countries.map((c) => c.id);
		return [
			{
				title: "Understanding very low fertility",
				chartTitle: "Fertility fell to 1.3 births per woman or lower in Italy, Spain and Germany",
				text: "In 1993, Italy and Spain became the first countries to experience period total fertility rates at or below 1.3 births per woman—a threshold representing lowest-low fertility. Germany crossed the same threshold that same year.",
				countries: ["ITA", "ESP", "DEU"],
				highlightText: ""
			},
			{
				title: "Lowest-low fertility came in waves",
				chartTitle:
					"Lowest-low fertility reached countries across Europe, Asia, Latin America and Africa",
				text: "Lowest-low fertility did not emerge everywhere at once. After the first wave in Southern Europe in the 1990s, it spread through former Communist countries, then parts of Asia. Some countries entered, left, and even re-entered the lowest-low category.",
				countries: allT1Countries,
				highlightText: "",
				chartType: "waves",
				isAnimated: true
			},
			{
				title: "Similar levels, different paths",
				chartTitle: "Fertility recovered temporarily in Czechia but reached new lows in Korea",
				text: [
					"Countries that reached lowest-low fertility did not all stay there, nor do they all follow the same trajectory.",
					"Italy has remained in lowest-low fertility for three decades, while Korea experienced the sharpest decline."
				],
				countries: ["ITA", "CZE", "KOR", "CHL"],
				highlightText: ""
			},
			{
				title: "Early births declined",
				chartTitle: "Births shifted towards older ages in Sweden and Italy",
				text: "The story of lowest-low fertility is not uniform fertility decline—it is a shift in the timing of births. Women have delayed childbearing, particularly in developed countries.",
				countries: ["SWE", "ITA"],
				highlightText: "",
				chartType: "earlyLate"
			},
			{
				title: "Later births did not always offset",
				chartTitle: "Later births did not always mean fewer children in Japan and the USA",
				text: "Follow women born in 1940, 1950, 1960 and 1970 through their childbearing ages. A shift towards older ages shows later births, as seen across the USA's cohorts. In Japan, women born in 1960 and 1970 have smaller areas under their curves than earlier cohorts, indicating fewer children per woman overall.",
				countries: ["JPN", "USA"],
				highlightText: "",
				chartType: "cohort"
			}
		];
	});

	// Transform data for explorer chart
	let explorerChartData = $derived.by(() => {
		if (!fertilityRecords || fertilityRecords.length === 0) return [];

		return fertilityRecords
			.filter((d) => selectedCountries.includes(d.location))
			.map((d) => ({
				location: d.location,
				year: d.year,
				tfr: d.tfr,
				label: countryNamesMap[d.location] || d.location
			}));
	});
	const explorerProfiles = $derived(
		explorerMeasure === explorerMeasures[2] && !isLoading && !error
			? buildCohortAgeProfiles(asfrData, selectedCountries, [1940, 1950, 1960, 1970])
			: []
	);
	const explorerCountryNames = $derived(
		selectedCountries.map((id) => countryNamesMap[id] || id).join(", ")
	);
</script>

<PhaseBanner phase="Prototype" />
<Header />

<Main>
	<Hero
		theme="grey"
		title="How very low fertility spread around the world"
		lede="An interactive exploration of countries experiencing lowest-low fertility, comparing patterns and trajectories based on research by Gianpiero Dalla-Zuanna and Tiziana Leone using UN World Population
				Prospects 2024 data."
		height={360}
	></Hero>

	<Section title="" marginTop={true}>
		<p>
			In recent decades, some countries have experienced total fertility rates below 1.3 births per
			woman—a phenomenon called "lowest-low fertility." This threshold matters: it represents a
			fertility level far below the 2.1 births per woman often cited as population replacement
			level.
		</p>
		<p>
			This increase in lowest-low fertility is not evenly distributed across the world. Some
			countries have remained in this state for decades, while others have entered, left, and even
			re-entered it. The timing, duration, and trajectories vary significantly—telling distinct
			stories about demographic, economic, and social change.
		</p>
		<p>
			Scroll through the following sections to explore how lowest-low fertility emerged, spread
			across regions, and continues to shape population patterns in countries from Southern Europe
			to East Asia.
		</p>
	</Section>
	{#if error}
		<Section title="The story could not be loaded">
			<p role="alert">{error}</p>
		</Section>
	{:else if isLoading}
		<Section>
			<p role="status">Loading the fertility story...</p>
		</Section>
	{:else if fertilityRecords.length > 0}
		<GuidedStory
			sections={staticSections}
			{fertilityRecords}
			{asfrData}
			{cohortProfiles}
			countryNames={countryNamesMap}
			yMax={periodYMax}
		/>
	{/if}
	<Section id="conclusion" title="There is no single path to low fertility" marginTop={true}>
		<p>
			Similar fertility rates can hide different histories. Some countries have seen temporary
			recoveries, while others have fallen further.
		</p>
		<p>
			Later births do not always make up for fewer births at younger ages. Following birth cohorts
			helps distinguish a change in when women have children from a change in how many they have
			overall.
		</p>
		<p>
			These patterns describe change, not its causes or what will happen next. Use the explorer
			below to compare countries' fertility trajectories and the timing of births for yourself.
		</p>
	</Section>

	<Section title="Compare country experiences" marginTop={true} width="wide">
		<p>
			Select and compare up to four countries' fertility trajectories over 1950-2023 from 34
			countries in lowest-low fertility, plus Sweden, the USA, and Australia as comparators. Choose
			total fertility, fertility contributions from younger and older ages, or age-specific rates
			for women born in 1940, 1950, 1960 and 1970.
		</p>

		<div class="explorer-section">
			<div class="explorer-controls">
				<Dropdown
					id="explorer-measure"
					label="Choose a fertility measure"
					width="100%"
					options={explorerMeasures}
					bind:value={explorerMeasure}
				/>
				<CountrySelect
					countries={allCountries}
					selected={selectedCountries}
					maxCountries={4}
					onAdd={handleAddCountry}
					onRemove={handleRemoveCountry}
				/>
			</div>

			{#if explorerChartData.length > 0}
				<div
					class="explorer-chart"
					in:fly={{ y: motion.current ? 0 : 20, duration: motion.current ? 0 : 500 }}
				>
					{#if explorerMeasure === explorerMeasures[0]}
						<p class="chart-subtitle">
							Period total fertility rate (births per woman), {explorerCountryNames}, 1950 to 2023
						</p>
						<LineChartWithLegend
							data={explorerChartData}
							height={500}
							xKey="year"
							yKey="tfr"
							zKey="location"
							labelKey="label"
							animation={true}
							duration={800}
							xAxisLabel="Year"
							yAxisLabel="Total Fertility Rate"
							title="Compare selected countries' fertility trajectories"
						/>
					{:else if explorerMeasure === explorerMeasures[1]}
						<p class="chart-subtitle">
							Annual fertility contributions from ages 15 to 29 and 30 to 49 (births per woman),
							{explorerCountryNames}, 1950 to 2023
						</p>
						<EarlyLateFertility
							{asfrData}
							countries={selectedCountries}
							countryNames={countryNamesMap}
							animation={false}
							idPrefix="explorer-age-facet"
							tableTitle={"Fertility by age group: " + explorerCountryNames}
						/>
					{:else}
						<p class="chart-subtitle">
							Age-specific fertility rates (births per 1,000 women), {explorerCountryNames}, birth
							cohorts 1940, 1950, 1960 and 1970, ages 15 to 49
						</p>
						<CohortFertility
							profiles={explorerProfiles}
							countries={selectedCountries}
							countryNames={countryNamesMap}
							animation={false}
							idPrefix="explorer-cohort-facet"
							tableTitle={"Age-specific fertility by birth cohort: " + explorerCountryNames}
						/>
					{/if}
				</div>
			{:else if !isLoading && !error}
				<p class="explorer-empty">Select an area to view a fertility chart.</p>
			{/if}
		</div>
	</Section>

	<Section title="Download the data" marginTop={true}>
		<p class="download-link">
			<Button
				href={asset("/data/all-fertility-data.xlsx")}
				download="all-fertility-data.xlsx"
				small={true}
				icon="download"
			>
				Download all the data (Excel)
			</Button>
		</p>
		<p>
			The workbook includes all available countries and years, annual fertility rates, single-age
			rates, age-group sums, cohort age profiles, country information and sources.
		</p>
	</Section>

	<Section title="Sources and Methods" marginTop={true}>
		<h3>Paper</h3>
		<p>
			Dalla-Zuanna, Gianpiero, and Tiziana Leone. "Commonalities and Differences in Lowest-Low
			Fertility Patterns." <em>Population and Development Review</em>, 2026.
			<a href="https://onlinelibrary.wiley.com/doi/10.1111/padr.70098">
				https://onlinelibrary.wiley.com/doi/10.1111/padr.70098
			</a>
		</p>

		<h3>Data</h3>
		<p>
			All fertility measures are derived from single-age estimates in
			<a href="https://population.un.org/wpp/"><em>World Population Prospects 2024</em></a>
			(F01), published by the United Nations, Department of Economic and Social Affairs, Population Division.
			The estimates cover ages 15–49 for each year from 1950 to 2023, with complete coverage for the 34
			historical-group countries and territories and three comparators.
		</p>
		<p>
			Annual total fertility is the sum of age-specific rates at ages 15–49 within the same calendar
			year, expressed as births per woman. Early and late fertility are the contributions from ages
			15–29 and 30–49, respectively.
		</p>
		<p>
			Birth-cohort profiles follow women born in 1940, 1950, 1960 and 1970 through ages 15–49, using
			the rate at each age in the calendar year equal to birth year plus age. These rates are
			expressed as births per 1,000 women at each age. All four cohorts have complete coverage, so
			no missing late-age rates have been imputed.
		</p>

		<h3>Coverage</h3>
		<p>
			The analysis includes 34 countries and territories that experienced lowest-low fertility (≤1.3
			births per woman) between 1950 and 2023, plus three comparator countries: Sweden, the USA, and
			Australia.
		</p>
	</Section>
</Main>

<Footer />

<style>
	:global(main) {
		max-width: 100%;
		padding: 0;
	}

	.hero-info {
		color: white;
		font-size: 18px;
		line-height: 1.6;
	}

	.explorer-section {
		margin-top: 2rem;
		padding: 1.5rem;
		background: #fafafa;
		border-radius: 4px;
	}

	.explorer-controls {
		margin-bottom: 2rem;
	}

	.explorer-chart {
		margin-top: 2rem;
	}

	.download-link :global(.ons-btn) {
		max-width: 100%;
	}

	.download-link :global(.ons-btn__inner) {
		white-space: normal;
	}
</style>
