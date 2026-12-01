<script>
	let { progress = 0, index = 0, count = 5 } = $props();
	const bounded = $derived(Math.max(0, Math.min(1, progress)));
</script>

<div class="story-progress">
	<span>Chapter {Math.max(1, Math.min(count, index + 1))} of {count}</span>
	<progress aria-label="Progress through the fertility story" max="1" value={bounded}></progress>
</div>

<style>
	.story-progress {
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 0.75rem 0;
		background: white;
		color: #3b3b3b;
		font-size: 0.875rem;
		font-variant-numeric: tabular-nums;
	}

	span {
		white-space: nowrap;
	}

	progress {
		appearance: none;
		border: 0;
		background: #e2e2e3;
		color: #206095;
		width: 100%;
		height: 4px;
	}

	progress::-webkit-progress-bar {
		background: #e2e2e3;
	}

	progress::-webkit-progress-value {
		background: #206095;
	}

	progress::-moz-progress-bar {
		background: #206095;
	}
</style>
