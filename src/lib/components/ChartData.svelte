<script>
	import { Details, Table } from "@onsvisual/svelte-components";

	let { title, data, columns, expandedTable = null, onTableOpen = (title) => {} } = $props();
	let open = $state(false);
	$effect(() => {
		if (expandedTable === title) open = true;
	});
</script>

<div class="chart-data" data-table-title={title}>
	<Details
		title="View chart data"
		headingTag="h3"
		bind:open
		onToggle={({ open }) => {
			if (open) onTableOpen(title);
		}}
	>
		{#if open}
			<Table {title} {data} {columns} compact={true} responsive={true} />
		{/if}
	</Details>
</div>

<style>
	.chart-data {
		margin-top: 0.75rem;
	}
</style>
