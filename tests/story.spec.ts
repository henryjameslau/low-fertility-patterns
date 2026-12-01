import { test, expect, type Page } from "@playwright/test";

const consoleErrors = new WeakMap<Page, string[]>();

async function chapter(page: Page, index: number, offset = 0.4) {
	const scene = page.locator(`.guided-story section[data-id="section-${index}"]`);
	await expect(scene).toBeAttached();
	await scene.evaluate((element, offset) => {
		const top = element.getBoundingClientRect().top + scrollY;
		const next = element.nextElementSibling;
		const bottom = next
			? next.getBoundingClientRect().top + scrollY
			: element.getBoundingClientRect().bottom + scrollY;
		scrollTo(0, top + (bottom - top) * offset - innerHeight * 0.7);
	}, offset);
	await expect(page.locator(".guided-story .story-progress span")).toHaveText(
		`Chapter ${index + 1} of 5`
	);
}

test.beforeEach(async ({ page }) => {
	const errors: string[] = [];
	consoleErrors.set(page, errors);
	page.on("pageerror", (error) => errors.push(error.message));
	page.on("console", (message) => {
		if (message.type() === "error") errors.push(message.text());
	});
	await page.goto("/");
	await expect(page.locator(".guided-story")).toBeVisible();
	await expect(page.getByRole("main")).toHaveCount(1);
	await expect(page.getByRole("link", { name: "Skip to main content" })).toHaveAttribute(
		"href",
		"#main"
	);
	await expect(page.locator("main#main")).toHaveCount(1);
	await page.evaluate(() => document.fonts.ready);
});

test.afterEach(async ({ page }) => {
	expect(consoleErrors.get(page)).toEqual([]);
});

test("pinned progress follows chapters in both directions and stays inside the story", async ({
	page
}) => {
	const story = page.locator(".guided-story");
	await expect(story).toHaveAttribute("data-story-mode", "pinned");
	const progress = story.getByRole("progressbar");
	let previous = 0;
	for (const index of [0, 3, 4, 1]) {
		await chapter(page, index);
		await expect(story.locator(".story-progress span")).toHaveText(`Chapter ${index + 1} of 5`);
		const value = await progress.evaluate((element: HTMLProgressElement) => element.value);
		expect(value).toBeGreaterThanOrEqual(0);
		expect(value).toBeLessThanOrEqual(1);
		if (index === 1) expect(value).toBeLessThan(previous);
		else expect(value).toBeGreaterThanOrEqual(previous);
		previous = value;
	}
	await page.locator(".explorer-section").scrollIntoViewIfNeeded();
	await expect
		.poll(async () => {
			const indicator = (await progress.boundingBox())!;
			return indicator.y + indicator.height;
		})
		.toBeLessThanOrEqual(0);
	await page.getByRole("link", { name: "Skip to main content" }).click({ force: true });
	await expect(page.locator("main#main")).toBeInViewport();
});

for (const viewport of [
	{ width: 1440, height: 1000 },
	{ width: 1024, height: 1000 },
	{ width: 768, height: 1200 },
	{ width: 390, height: 1400 }
]) {
	test(`pinned charts and captions fit without overlap at ${viewport.width}px`, async ({
		page
	}, testInfo) => {
		await page.setViewportSize(viewport);
		const story = page.locator(".guided-story");
		await expect(story).toHaveAttribute("data-story-mode", "pinned");
		for (const index of [0, 4, 3, 1, 2]) {
			await chapter(page, index, 0.5);
			if (viewport.width >= 992) {
				await story.locator(`[data-id="section-${index}"] .section-content`).evaluate((element) => {
					element.scrollIntoView({ block: "center" });
				});
			}
			await expect(story.locator(".story-progress span")).toHaveText(`Chapter ${index + 1} of 5`);
			await expect(story).toHaveAttribute("data-story-mode", "pinned");
			const graphic = (await story
				.locator(".scroller-background > .chart-container")
				.boundingBox())!;
			const caption = (await story.locator(".active-caption").boundingBox())!;
			expect(graphic.y).toBeGreaterThanOrEqual(0);
			expect(graphic.y + graphic.height).toBeLessThanOrEqual(viewport.height);
			expect(caption.y).toBeGreaterThanOrEqual(0);
			expect(caption.y + caption.height).toBeLessThanOrEqual(viewport.height);
			if (viewport.width < 992) {
				expect(graphic.y + graphic.height).toBeLessThanOrEqual(caption.y);
			} else {
				expect(caption.x + caption.width).toBeLessThanOrEqual(graphic.x);
			}
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
				true
			);
		}
		await page.screenshot({ path: testInfo.outputPath("pinned-story.png") });
	});
}

for (const viewport of [
	{ width: 390, height: 844 },
	{ width: 320, height: 800 },
	{ width: 844, height: 390 },
	{ width: 1440, height: 600 }
]) {
	test(`short screens use a complete inline story at ${viewport.width}x${viewport.height}`, async ({
		page
	}, testInfo) => {
		await page.setViewportSize(viewport);
		await expect(page.locator(".guided-story")).toHaveAttribute("data-story-mode", "inline");
		await expect(page.locator(".inline-scene")).toHaveCount(5);
		await expect(page.locator("svelte-scroller-outer")).toHaveCount(0);
		await expect(page.locator(".guided-story .year-cursor, .cursor-annotation")).toHaveCount(0);
		for (const scene of await page.locator(".inline-scene").all()) {
			const narrative = (await scene.locator(".section-content").boundingBox())!;
			const chart = (await scene.locator(":scope > .chart-container").boundingBox())!;
			expect(chart.y).toBeGreaterThanOrEqual(narrative.y + narrative.height);
			for (const lines of await scene.locator(".line-endpoints").all()) {
				await expect(lines).toHaveAttribute("data-progress", "1");
			}
		}
		await expect(page.locator(".waves-summary")).toHaveText(
			"21 countries in lowest-low fertility in 2023."
		);
		const waves = page.locator('.inline-scene[data-id="section-1"]');
		await expect(waves.locator(".count-bar")).toHaveCount(44);
		await expect(waves.locator(".country-line")).toHaveCount(0);
		await expect(waves.locator(".chart-subtitle")).toContainText("Number of countries");
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
			true
		);
		if (viewport.width === 390) {
			await page.locator('[data-id="section-3"]').scrollIntoViewIfNeeded();
			await page.screenshot({ path: testInfo.outputPath("inline-story.png") });
		}
	});
}

for (const width of [1440, 390]) {
	test(`chart 2 switches between columns and animated lines with story mode at ${width}px`, async ({
		page
	}, testInfo) => {
		const height = width < 768 ? 1400 : 1000;
		await page.setViewportSize({ width, height });
		await chapter(page, 1);
		const story = page.locator(".guided-story");
		await expect(story).toHaveAttribute("data-story-mode", "pinned");
		await expect(story.locator(".waves-chart .country-line")).toHaveCount(34);
		await expect(story.locator(".count-bar")).toHaveCount(0);
		await expect(story.locator(".chart-subtitle")).toContainText("Period total fertility rate");
		await page.emulateMedia({ reducedMotion: "reduce" });
		await expect(story).toHaveAttribute("data-story-mode", "inline");
		const waves = story.locator('.inline-scene[data-id="section-1"]');
		await expect(waves.locator(".count-bar")).toHaveCount(44);
		await expect(waves.locator(".country-line")).toHaveCount(0);
		await expect(waves.locator(".chart-subtitle")).toContainText("Number of countries");
		await expect(waves.locator(".waves-summary")).toHaveText(
			"21 countries in lowest-low fertility in 2023."
		);
		await waves.locator(".chart-container").screenshot({
			path: testInfo.outputPath("inline-columns.png")
		});
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await expect(story).toHaveAttribute("data-story-mode", "pinned");
		await expect(story.locator(".waves-chart .country-line")).toHaveCount(34);
		await expect(story.locator(".count-bar")).toHaveCount(0);
		await expect(story.locator(".chart-subtitle")).toContainText("Period total fertility rate");
		await page.setViewportSize({ width, height: 600 });
		await expect(story).toHaveAttribute("data-story-mode", "inline");
		await expect(waves.locator(".count-bar")).toHaveCount(44);
		await waves.locator("summary").click();
		await expect(waves.locator("tbody tr")).toHaveCount(44);
	});
}

test("inline orientation follows scrolling rather than a stale pinned binding", async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect(page.locator(".inline-scene")).toHaveCount(5);
	const indicator = page.locator(".guided-story .story-progress");
	const values = [];
	for (const index of [0, 3, 1]) {
		await page.locator(`.inline-scene[data-id="section-${index}"]`).evaluate((element) => {
			scrollBy(0, element.getBoundingClientRect().top - 100);
		});
		await expect(indicator.locator("span")).toHaveText(`Chapter ${index + 1} of 5`);
		values.push(await indicator.locator("progress").evaluate((e: HTMLProgressElement) => e.value));
	}
	expect(values[1]).toBeGreaterThan(values[0]);
	expect(values[2]).toBeLessThan(values[1]);
	await page.locator(".explorer-section").scrollIntoViewIfNeeded();
	const bounds = (await indicator.boundingBox())!;
	expect(bounds.y + bounds.height).toBeLessThanOrEqual(0);
});

test("live motion preference and viewport changes retain chapter context without moving focus", async ({
	page
}) => {
	const input = page.getByRole("combobox", { name: "Select an area" });
	await input.focus();
	await chapter(page, 3);
	await expect(page.locator(".guided-story .story-progress span")).toHaveText("Chapter 4 of 5");
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect(page.locator(".guided-story")).toHaveAttribute("data-story-mode", "inline");
	await expect(page.locator(".guided-story .story-progress span")).toHaveText("Chapter 4 of 5");
	await expect(input).toBeFocused();
	await expect(page.locator(".year-cursor")).toHaveCount(0);
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await expect(page.locator(".guided-story")).toHaveAttribute("data-story-mode", "pinned");
	await expect(page.locator(".guided-story .story-progress span")).toHaveText("Chapter 4 of 5");
	await page.setViewportSize({ width: 844, height: 390 });
	await expect(page.locator(".guided-story")).toHaveAttribute("data-story-mode", "inline");
	await expect(page.locator(".guided-story .story-progress span")).toHaveText("Chapter 4 of 5");
	await page.setViewportSize({ width: 1440, height: 1000 });
	await expect(page.locator(".guided-story")).toHaveAttribute("data-story-mode", "pinned");
	await expect(input).toBeFocused();
});

test("enlarged text falls back without clipping or shrinking the narrative", async ({ page }) => {
	await chapter(page, 2);
	await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
	await expect(page.locator(".guided-story")).toHaveAttribute("data-story-mode", "inline");
	await expect(page.locator(".inline-scene")).toHaveCount(5);
	const caption = page.locator('.inline-scene[data-id="section-2"] .section-content');
	expect(await caption.evaluate((element) => element.scrollHeight <= element.clientHeight)).toBe(
		true
	);
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("measured caption overflow triggers inline mode without a viewport resize", async ({
	page
}) => {
	await chapter(page, 2);
	await page.addStyleTag({
		content: '[data-id="section-2"] .section-text { font-size: 4rem !important; }'
	});
	await expect(page.locator(".guided-story")).toHaveAttribute("data-story-mode", "inline");
	await expect(page.locator(".inline-scene")).toHaveCount(5);
	await expect(page.locator(".guided-story .story-progress span")).toHaveText("Chapter 3 of 5");
	await page.locator("#conclusion").scrollIntoViewIfNeeded();
	await page.locator('.inline-scene[data-id="section-2"]').scrollIntoViewIfNeeded();
	await expect(page.locator(".guided-story")).toHaveAttribute("data-story-mode", "inline");
});

test("resizing rechecks actual chart and caption fit above the minimum height", async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 1400 });
	await chapter(page, 4);
	await expect(page.locator(".guided-story")).toHaveAttribute("data-story-mode", "pinned");
	await page.setViewportSize({ width: 390, height: 1315 });
	await expect(page.locator(".guided-story")).toHaveAttribute("data-story-mode", "inline");
	await expect(page.locator(".inline-scene")).toHaveCount(5);
});

for (const width of [1440, 390]) {
	test(`chart data is hidden while pinned and keyboard accessible inline at ${width}px`, async ({
		page
	}) => {
		await page.setViewportSize({ width, height: width < 768 ? 1400 : 1000 });
		for (const index of [0, 1, 2, 3, 4]) {
			await chapter(page, index);
			await expect(page.locator(".guided-story .story-progress span")).toHaveText(
				`Chapter ${index + 1} of 5`
			);
			await expect(page.locator(".guided-story")).toHaveAttribute("data-story-mode", "pinned");
			await expect(page.locator(".guided-story .chart-data")).toHaveCount(0);
			await expect(page.locator(".guided-story summary")).toHaveCount(0);
		}
		await expect(page.locator(".explorer-chart summary")).toHaveText("View chart data");
		await page.setViewportSize({ width, height: 600 });
		await expect(page.locator(".guided-story")).toHaveAttribute("data-story-mode", "inline");
		const tableTitle = "Early and late fertility in Sweden and Italy";
		const data = page.locator(`.chart-data[data-table-title="${tableTitle}"]`);
		await data.locator("summary").focus();
		await page.keyboard.press("Enter");
		await expect(page.locator(".guided-story")).toHaveAttribute("data-story-mode", "inline");
		const summary = data.locator("summary");
		await expect(summary).toBeFocused();
		await expect(data.locator("details")).toHaveAttribute("open", "");
		await expect(data.locator("tbody tr")).toHaveCount(296);
		const last = data.locator("tbody tr").last();
		await last.scrollIntoViewIfNeeded();
		await expect(last).toBeInViewport();
		await summary.focus();
		await page.keyboard.press("Enter");
		await expect(data.locator("details")).not.toHaveAttribute("open");
		await expect(summary).toBeFocused();
		await expect(page.locator(".inline-scene")).toHaveCount(5);
		const ids = await page.locator("[id]").evaluateAll((elements) => elements.map((e) => e.id));
		expect(new Set(ids).size).toBe(ids.length);
	});
}

test("a table opened in reduced-motion mode remains reachable when the preference changes", async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	const data = page.locator('.inline-scene[data-id="section-4"] .chart-data').first();
	await data.locator("summary").focus();
	await page.keyboard.press("Enter");
	await expect(data.locator("details")).toHaveAttribute("open", "");
	await expect(data.locator("tbody tr")).toHaveCount(280);
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await expect(page.locator(".guided-story")).toHaveAttribute("data-story-mode", "inline");
	await expect(data.locator("summary")).toBeFocused();
	await data.locator("tbody tr").last().scrollIntoViewIfNeeded();
	await expect(data.locator("tbody tr").last()).toBeInViewport();
});
