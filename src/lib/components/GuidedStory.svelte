<script>
	import { onMount, tick, untrack } from "svelte";
	import { Scroller, ScrollerSection } from "@onsvisual/svelte-components";
	import { reducedMotion } from "$lib/reduced-motion.svelte.js";
	import StoryChart from "./StoryChart.svelte";
	import StoryProgress from "./StoryProgress.svelte";

	let { sections, fertilityRecords, asfrData, cohortProfiles, countryNames, yMax } = $props();
	const motion = reducedMotion();
	let story = $state(/** @type {HTMLElement | undefined} */ (undefined));
	let viewport = $state({ width: 0, height: 0, rem: 16 });
	let currentIndex = $state(0);
	let offset = $state(0);
	let progress = $state(0);
	let visible = $state(false);
	let inlineProgress = $state(0);
	let overflow = $state(false);
	let expandedTable = $state(null);
	let readingTables = $state(false);
	let captionHeight = $state(0);
	const mobile = $derived(viewport.width < 992);
	// Reserve readable chart/facet heights before mounting the pinned presentation.
	const minimumHeight = $derived(
		(viewport.width < 768 ? 82 : viewport.width < 992 ? 64 : 47) * viewport.rem
	);
	const inline = $derived(
		motion.current || viewport.height < minimumHeight || overflow || readingTables
	);
	const pinnedActive = $derived(visible && progress > 0 && progress < 1);
	const reveal = $derived(Math.max(0, Math.min(1, offset / 0.8)));
	const chartHeight = $derived(mobile ? 400 : 500);
	let viewportContext;

	onMount(() => {
		function measureViewport() {
			const next = {
				width: window.innerWidth,
				height: window.innerHeight,
				rem: parseFloat(getComputedStyle(document.documentElement).fontSize)
			};
			if (
				next.width !== viewport.width ||
				next.height !== viewport.height ||
				next.rem !== viewport.rem
			) {
				viewportContext = {
					index: currentIndex,
					retain: inline ? inlineProgress > 0 && inlineProgress < 1 : visible
				};
				viewport = next;
				overflow = false;
				tick().then(() => {
					viewportContext = undefined;
				});
			}
		}
		measureViewport();
		window.addEventListener("resize", measureViewport);
		const observer = new ResizeObserver(measureViewport);
		observer.observe(document.documentElement);
		return () => {
			window.removeEventListener("resize", measureViewport);
			observer.disconnect();
		};
	});

	// Preserve the visible chapter when layout or motion preferences change, not focus.
	let previousMode;
	let restoring = false;
	$effect.pre(() => {
		const mode = inline;
		if (!story) return;
		untrack(async () => {
			const bounds = story.getBoundingClientRect();
			const retain =
				previousMode !== undefined &&
				(viewportContext?.retain ?? (bounds.top < 0 && bounds.bottom > 0));
			const index = viewportContext?.index ?? currentIndex;
			previousMode = mode;
			if (!retain) return;
			restoring = true;
			await tick();
			story
				.querySelector(`[data-id="section-${index}"]`)
				?.scrollIntoView({ block: "start", behavior: "instant" });
			currentIndex = index;
			restoring = false;
		});
	});

	$effect(() => {
		if (inline || !story) return;
		currentIndex;
		viewport;
		const element = story;
		let frame;
		function measureFit() {
			const captions = [...element.querySelectorAll(".section-content")];
			const height = Math.max(
				0,
				...captions.map((caption) => caption.getBoundingClientRect().height)
			);
			captionHeight = height;
			const chart = element.querySelector(".scroller-background > .chart-container");
			const indicator = element.querySelector(".story-progress");
			const needed =
				(chart?.getBoundingClientRect().height ?? 0) +
				(indicator?.getBoundingClientRect().height ?? 0) +
				32;
			const available = viewport.height - (mobile ? height + 32 : 0);
			// Latch until viewport/text size changes, so switching layout cannot oscillate.
			if (needed > available || height + 64 > viewport.height) overflow = true;
		}
		const observer = new ResizeObserver(() => {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(measureFit);
		});
		for (const element of story.querySelectorAll(
			".section-content, .scroller-background > .chart-container"
		)) {
			observer.observe(element);
		}
		frame = requestAnimationFrame(measureFit);
		return () => {
			cancelAnimationFrame(frame);
			observer.disconnect();
		};
	});

	$effect(() => {
		if (!inline || !story) return;
		const element = story;
		function updatePosition() {
			if (restoring) return;
			const bounds = element.getBoundingClientRect();
			inlineProgress = Math.max(
				0,
				Math.min(1, -bounds.top / Math.max(1, bounds.height - window.innerHeight))
			);
			const chapters = [...element.querySelectorAll(".inline-scene")];
			let index = 0;
			for (const [i, chapter] of chapters.entries()) {
				if (chapter.getBoundingClientRect().top <= window.innerHeight * 0.35) index = i;
			}
			currentIndex = index;
		}
		const observer = new IntersectionObserver(updatePosition, {
			rootMargin: "-35% 0px -35% 0px"
		});
		for (const chapter of element.querySelectorAll(".inline-scene")) observer.observe(chapter);
		const resizeObserver = new ResizeObserver(updatePosition);
		resizeObserver.observe(element);
		window.addEventListener("scroll", updatePosition, { passive: true });
		window.addEventListener("resize", updatePosition);
		updatePosition();
		return () => {
			observer.disconnect();
			resizeObserver.disconnect();
			window.removeEventListener("scroll", updatePosition);
			window.removeEventListener("resize", updatePosition);
		};
	});

	async function openTable(title) {
		expandedTable = title;
		const wasInline = inline;
		readingTables = true;
		if (wasInline) return;
		await tick();
		const target = [...story.querySelectorAll(".chart-data")].find(
			(element) => element.getAttribute("data-table-title") === title
		);
		const summary = target?.querySelector("summary");
		summary?.scrollIntoView({ block: "start", behavior: "instant" });
		summary?.focus({ preventScroll: true });
	}
</script>

{#snippet caption(section, index)}
	<div class="section-content" class:active-caption={currentIndex === index}>
		<p class="chapter-label">Chapter {index + 1}</p>
		<h2 class="section-title">{section.title}</h2>
		{#each Array.isArray(section.text) ? section.text : [section.text] as text}
			<p class="section-text">{text}</p>
		{/each}
		{#if section.highlightText}
			<p class="section-highlight">{section.highlightText}</p>
		{/if}
	</div>
{/snippet}

<div
	class="guided-story"
	class:story-inline={inline}
	class:story-pinned={!inline}
	class:pinned-active={pinnedActive && !inline}
	data-story-mode={inline ? "inline" : "pinned"}
	bind:this={story}
	style:--caption-space={`${captionHeight + 32}px`}
>
	{#if inline}
		<div class="inline-progress">
			<StoryProgress progress={inlineProgress} index={currentIndex} count={sections.length} />
		</div>
		{#each sections as section, i}
			<section class="inline-scene" data-id={`section-${i}`}>
				{@render caption(section, i)}
				<StoryChart
					{section}
					{fertilityRecords}
					{asfrData}
					{cohortProfiles}
					{countryNames}
					{yMax}
					inline={true}
					{expandedTable}
					onTableOpen={openTable}
				/>
			</section>
		{/each}
	{:else}
		<Scroller
			id="fertility-scroller"
			splitscreen={true}
			marginBottom={false}
			bind:offset
			bind:progress
			bind:visible
			onChange={({ index }) => {
				if (index !== null && !restoring) currentIndex = index;
			}}
		>
			{#snippet background()}
				<div class="scroller-background">
					<StoryProgress {progress} index={currentIndex} count={sections.length} />
					<StoryChart
						section={sections[currentIndex]}
						{fertilityRecords}
						{asfrData}
						{cohortProfiles}
						{countryNames}
						{yMax}
						progress={reveal}
						height={chartHeight}
						{expandedTable}
						onTableOpen={openTable}
					/>
				</div>
			{/snippet}
			{#snippet foreground()}
				{#each sections as section, i}
					<ScrollerSection id={`section-${i}`} cls={currentIndex === i ? "active-scene" : ""}>
						{@render caption(section, i)}
					</ScrollerSection>
				{/each}
			{/snippet}
		</Scroller>
	{/if}
</div>

<style>
	.guided-story {
		border-block: 1px solid #e2e2e3;
		margin-block: 3rem;
	}

	.scroller-background {
		height: 100svh;
		padding: 0 1.5rem 1rem;
		background: white;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		justify-content: center;
	}

	.section-content {
		padding: 1.5rem;
		max-width: 36rem;
	}

	.chapter-label {
		color: #707071;
		font-size: 0.875rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}

	.section-title {
		font-size: 1.5rem;
		line-height: 1.3;
		margin-block: 0.5rem 1rem;
	}

	.section-text {
		line-height: 1.6;
		margin-block: 0 1rem;
	}

	.section-text:last-child {
		margin-bottom: 0;
	}

	.section-highlight {
		border-left: 4px solid #206095;
		padding-left: 1rem;
	}

	.inline-scene {
		padding-block: 2rem 3rem;
		border-bottom: 1px solid #e2e2e3;
		scroll-margin-top: 4rem;
	}

	.story-inline {
		padding-inline: 1rem;
		max-width: 70rem;
		margin-inline: auto;
	}

	.story-inline .section-content {
		padding: 0 0 1.5rem;
	}

	.inline-progress {
		position: sticky;
		top: 0;
		z-index: 4;
		background: white;
	}

	@media (max-width: 991px) {
		.story-pinned .scroller-background {
			height: calc(100svh - var(--caption-space));
			justify-content: flex-start;
			padding-inline: 1rem;
		}

		.story-pinned :global(svelte-scroller-foreground) {
			pointer-events: none;
		}

		.story-pinned :global(svelte-scroller-foreground > section) {
			height: 160svh;
			box-sizing: border-box;
			padding: 0;
		}

		.story-pinned :global(.ons-scroller-section::after) {
			display: none;
		}

		.story-pinned .section-content {
			opacity: 0;
			position: fixed;
			bottom: 0;
			left: 0;
			width: 100%;
			box-sizing: border-box;
			padding: 1rem;
			max-width: none;
		}

		.pinned-active .active-caption {
			background: white;
			border-top: 1px solid #e2e2e3;
			opacity: 1;
		}
	}
</style>
