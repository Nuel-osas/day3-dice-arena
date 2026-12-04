// One die face as SVG. Pip positions on a 3x3 grid.
const PIPS: Record<number, [number, number][]> = {
	1: [[1, 1]],
	2: [[0, 0], [2, 2]],
	3: [[0, 0], [1, 1], [2, 2]],
	4: [[0, 0], [2, 0], [0, 2], [2, 2]],
	5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
	6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
};

export function Die({ value, size = 48, tone = 'plain' }: { value: number; size?: number; tone?: 'plain' | 'win' | 'loss' }) {
	return (
		<svg className={`die die-${tone}`} width={size} height={size} viewBox="0 0 60 60" role="img" aria-label={`a ${value}`}>
			<rect x="2" y="2" width="56" height="56" rx="12" />
			{(PIPS[value] ?? []).map(([cx, cy], i) => (
				<circle key={i} cx={14 + cx * 16} cy={14 + cy * 16} r="5.5" />
			))}
		</svg>
	);
}
