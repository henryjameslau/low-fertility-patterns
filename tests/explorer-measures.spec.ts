import { test, expect } from "@playwright/test";
import { parseASFRCSV, calculateCohortEarlyLate } from "../src/lib/data/transform.js";

for (const width of [390, 1440]) {
	test(`explorer measures share country selection and show source-derived values at ${width}px`, async ({
		page
	}, testInfo) => {
		const errors: string[] = [];
		page.on("pageerror", (error) => errors.push(error.message));
		page.on("console", (message) => {
			if (message.type() === "error") errors.push(message.text());
		});
		await page.setViewportSize({ width, height: 1000 });
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto("/");
		const chart = page.locator(".explorer-chart");
		const measure = page.getByRole("combobox", { name: "Choose a fertility measure" });
		const selection = page.getByRole("region", { name: "Selected countries" });
		await expect(chart.locator(".path-line")).toHaveCount(4);
		const originalSelection = await selection.locator("button").allTextContents();
		const source = parseASFRCSV(await (await page.request.get("/data/asfr.csv")).text());

		await measure.selectOption({ label: "Fertility by age group (births per woman)" });
		await expect(chart.locator(".country-facet")).toHaveCount(4);
		await expect(chart.locator(".path-line")).toHaveCount(8);
		await expect(chart.locator(".country-facet h4")).toHaveText([
			"Italy",
			"Czechia",
			"Republic of Korea",
			"Chile"
		]);
		expect(await selection.locator("button").allTextContents()).toEqual(originalSelection);
		await expect(chart.locator("summary")).toHaveCount(1);
		await chart.locator("summary").click();
		await expect(chart.locator("tbody tr")).toHaveCount(592);
		const firstAgeRow = chart.locator("tbody tr").first();
		await expect(firstAgeRow.locator('td[data-th="Country"]')).toHaveText("Italy");
		await expect(firstAgeRow.locator('td[data-th="Year"]')).toHaveText("1950");
		await expect(firstAgeRow.locator('td[data-th="Births per woman"]')).toHaveText(
			calculateCohortEarlyLate(source.ITA[1950]).early!.toFixed(3)
		);
		await chart.locator("summary").click();
		await chart.screenshot({ path: testInfo.outputPath("explorer-age-groups.png") });

		await measure.selectOption({ label: "Age-specific fertility by birth cohort" });
		await expect(chart.locator(".country-facet")).toHaveCount(4);
		await expect(chart.locator(".path-line")).toHaveCount(16);
		expect(await selection.locator("button").allTextContents()).toEqual(originalSelection);
		await expect(chart.locator(".chart-subtitle")).toContainText("births per 1,000 women");
		await chart.locator("summary").click();
		await expect(chart.locator("tbody tr")).toHaveCount(560);
		const firstCohortRow = chart.locator("tbody tr").first();
		await expect(firstCohortRow.locator('td[data-th="Country"]')).toHaveText("Italy");
		await expect(firstCohortRow.locator('td[data-th="Birth year"]')).toHaveText("1940");
		await expect(firstCohortRow.locator('td[data-th="Age"]')).toHaveText("15");
		await expect(firstCohortRow.locator('td[data-th="Births per 1,000 women"]')).toHaveText(
			(source.ITA[1955][15] * 1000).toFixed(3)
		);
		await chart.locator("summary").click();
		await chart.screenshot({ path: testInfo.outputPath("explorer-cohorts.png") });
		const ids = await page
			.locator("[id]")
			.evaluateAll((elements) => elements.map((element) => element.id));
		expect(new Set(ids).size).toBe(ids.length);
		expect(await chart.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
			true
		);

		await selection.getByRole("button", { name: "Remove Italy", exact: true }).click();
		await expect(chart.locator(".country-facet")).toHaveCount(3);
		await expect(chart.locator('[data-country="ITA"]')).toHaveCount(0);
		await measure.selectOption({ label: "Total fertility rate (births per woman)" });
		await expect(chart.locator(".path-line")).toHaveCount(3);
		await measure.selectOption({ label: "Age-specific fertility by birth cohort" });
		for (let i = 0; i < 3; i++) await selection.locator("button").first().click();
		await expect(page.locator(".explorer-empty")).toBeVisible();
		await expect(chart).toHaveCount(0);
		const input = page.getByRole("combobox", { name: "Select an area" });
		await input.fill("USA");
		await expect(page.locator(".country-select").getByRole("option")).toHaveCount(1);
		await input.press("ArrowDown");
		await input.press("Enter");
		await page.getByRole("button", { name: "Add area", exact: true }).click();
		await expect(chart.locator(".country-facet h4")).toHaveText("United States of America");
		await expect(chart.locator(".path-line")).toHaveCount(4);
		await expect(measure).toHaveValue("Age-specific fertility by birth cohort");
		await chart.locator("summary").click();
		await expect(chart.locator("tbody tr")).toHaveCount(140);
		expect(errors).toEqual([]);
	});
}
