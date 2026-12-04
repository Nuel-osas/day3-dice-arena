// Polls the arena and new round events every few seconds. Rounds are fetched once from the start,
// then only what is new, from the GraphQL cursor.
import { useEffect, useRef, useState } from 'react';
import { fetchRounds, readArena, type Arena, type Round } from './chain';

export function useArena(everyMs = 4000) {
	const [arena, setArena] = useState<Arena | null>(null);
	const [rounds, setRounds] = useState<Round[]>([]);
	const [error, setError] = useState<string | null>(null);
	const [loaded, setLoaded] = useState(false);
	const cursor = useRef<string | null>(null);
	const busy = useRef(false);

	useEffect(() => {
		let stop = false;
		let timer: ReturnType<typeof setTimeout>;
		const tick = async () => {
			if (!busy.current) {
				busy.current = true;
				try {
					const [a, page] = await Promise.all([readArena(), fetchRounds(cursor.current)]);
					cursor.current = page.cursor;
					if (page.rounds.length)
						setRounds((prev) => {
							const seen = new Set(prev.map((r) => r.round));
							return [...prev, ...page.rounds.filter((r) => !seen.has(r.round))].sort((x, y) => Number(x.round - y.round));
						});
					setArena(a);
					setError(null);
					setLoaded(true);
				} catch (e) {
					setError(e instanceof Error ? e.message : String(e));
				} finally {
					busy.current = false;
				}
			}
			if (!stop) timer = setTimeout(tick, everyMs);
		};
		tick();
		return () => {
			stop = true;
			clearTimeout(timer);
		};
	}, [everyMs]);

	return { arena, rounds, error, loaded };
}
