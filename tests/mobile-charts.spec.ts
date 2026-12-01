import { test, expect } from "@playwright/test";
import { parseFertilityCSV } from "../src/lib/data/transform.js";

for (const width of [390, 1440]) {
	test(`chart subtitles and combined facet tables at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto("/");
		await expect(page.locator(".inline-scene")).toHaveCount(5);
		for (const scene of await page.locator(".inline-scene").all()) {
			await expect(scene.locator(".chart-header .chart-subtitle")).not.toBeEmpty();
		}
		await expect(page.locator(".explorer-chart .chart-subtitle")).toContainText("1950 to 2023");
		if (width === 1440) {
			await expect(page.locator(".count-annotation")).toHaveCount(0);
			await expect(page.locator(".waves-summary")).not.toHaveClass(/ons-u-vh/);
		}
		for (const [index, rows, countries] of [
			[3, 296, ["Sweden", "Italy"]],
			[4, 280, ["Japan", "United States of America"]]
		] as const) {
			const scene = page.locator(`.inline-scene[data-id="section-${index}"]`);
			await expect(scene.locator("summary")).toHaveCount(1);
			expect(
				await scene
					.locator(".chart-note")
					.evaluate((note) =>
						Boolean(
							note.compareDocumentPosition(note.parentElement!.querySelector(".chart-data")!) &
							Node.DOCUMENT_POSITION_FOLLOWING
						)
					)
			).toBe(true);
			await scene.locator("summary").click();
			await expect(scene.locator("tbody tr")).toHaveCount(rows);
			expect(new Set(await scene.locator('td[data-th="Country"]').allTextContents())).toEqual(
				new Set(countries)
			);
			await scene.locator("tbody tr").last().scrollIntoViewIfNeeded();
			await expect(scene.locator("tbody tr").last()).toBeInViewport();
		}
	});
}

for (const width of [320, 390]) {
	test(`mobile ticks include the final year and bars match annual country counts at ${width}px`, async ({
		page
	}, testInfo) => {
		const errors: string[] = [];
		page.on("pageerror", (error) => errors.push(error.message));
		await page.setViewportSize({ width, height: 844 });
		await page.goto("/");
		const first = page.locator('.inline-scene[data-id="section-0"]');
		await expect(first.locator(".x-axis .tick text").last()).toHaveText("2023");
		const ticks = await first
			.locator(".x-axis .tick text")
			.evaluateAll((elements) =>
				elements.map((element) => element.getBoundingClientRect().toJSON())
			);
		for (let i = 1; i < ticks.length; i++)
			expect(ticks[i].left).toBeGreaterThanOrEqual(ticks[i - 1].right);
		const waves = page.locator('.inline-scene[data-id="section-1"]');
		await expect(waves.locator(".count-bar")).toHaveCount(44);
		await expect(waves.locator(".path-line")).toHaveCount(0);
		await expect(waves.locator(".chart-subtitle")).toContainText("Number of countries");
		const annotation = waves.locator(".count-annotation");
		await expect(annotation.locator("text")).toHaveText(
			/21 countries in lowest-low\s*fertility in 2023/
		);
		await expect(waves.locator(".waves-summary")).toHaveClass(/ons-u-vh/);
		const lastColumn = waves.locator('.count-bar[data-year="2023"]');
		const target = (await lastColumn.boundingBox())!;
		const arrow = (await annotation.locator(".annotation-arrow").boundingBox())!;
		expect(arrow.x + arrow.width / 2).toBeCloseTo(target.x + target.width / 2, 1);
		expect(arrow.y + arrow.height).toBeLessThan(target.y);
		expect(target.y - arrow.y - arrow.height).toBeLessThan(4);
		const label = (await annotation.locator("text").boundingBox())!;
		const svg = (await waves.locator(".annual-count-chart > svg").boundingBox())!;
		expect(label.x).toBeGreaterThanOrEqual(svg.x);
		expect(label.x + label.width).toBeLessThanOrEqual(svg.x + svg.width);
		expect(label.y).toBeGreaterThanOrEqual(svg.y);
		expect(label.y + label.height).toBeLessThan(target.y);
		const records = parseFertilityCSV(await (await page.request.get("/data/fertility.csv")).text());
		const countries = (await (await page.request.get("/data/countries.json")).json())
			.filter((country: { type: string }) => country.type === "Table1")
			.map((country: { id: string }) => country.id);
		for (const bar of await waves.locator(".count-bar").all()) {
			const year = Number(await bar.getAttribute("data-year"));
			const count = records.filter(
				(row) => row.year === year && countries.includes(row.location) && row.tfr <= 1.3
			).length;
			await expect(bar).toHaveAttribute("data-count", String(count));
		}
		await waves.locator("summary").click();
		await expect(waves.locator("tbody tr")).toHaveCount(44);
		await expect(waves.locator("tbody tr").last()).toContainText("21");
		await waves.locator("summary").click();
		await waves.screenshot({ path: testInfo.outputPath("mobile-counts.png") });
		expect(await waves.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
			true
		);
		expect(errors).toEqual([]);
	});

	test(`mobile cohort chart uses an ordered sequential legend instead of endpoint labels at ${width}px`, async ({
		page
	}, testInfo) => {
		await page.setViewportSize({ width, height: 844 });
		await page.goto("/");
		const scene = page.locator('.inline-scene[data-id="section-4"]');
		await expect(scene.locator(".cohort-legend li")).toHaveText([
			"Born 1940",
			"Born 1950",
			"Born 1960",
			"Born 1970"
		]);
		await expect(scene.locator(".direct-label, .label-value, .endpoint-symbol")).toHaveCount(0);
		const palette = ["#CDE594", "#80C6A3", "#1F9EB7", "#080C54"];
		const legendColors = await scene
			.locator(".legend-line")
			.evaluateAll((swatches) =>
				swatches.map((swatch) => getComputedStyle(swatch).backgroundColor)
			);
		for (const facet of await scene.locator(".country-facet").all()) {
			await expect(facet.locator(".path-line")).toHaveCount(4);
			expect(
				await facet
					.locator(".path-line")
					.evaluateAll((lines) => lines.map((line) => line.getAttribute("stroke")))
			).toEqual(palette);
			expect(
				await facet
					.locator(".path-line")
					.evaluateAll((lines) => lines.map((line) => getComputedStyle(line).stroke))
			).toEqual(legendColors);
		}
		await scene
			.locator(":scope > .chart-container")
			.screenshot({ path: testInfo.outputPath("mobile-cohort.png") });
		expect(await scene.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
			true
		);
	});
}
