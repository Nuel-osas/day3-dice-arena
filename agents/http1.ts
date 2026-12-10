// Node's fetch (undici) speaks HTTP/2 to graphql.testnet.sui.io and puts every request on one
// connection. With a subscription stream open on it, later GraphQL queries from the same process
// never answer (measured 10 Dec 2026 on Node 26.4: the query timed out after 10 s; Chrome
// multiplexes the same two requests fine). So in Node the stream gets its own HTTP/1.1 connection.
import https from 'node:https';
import { Readable } from 'node:stream';
import type { Opener } from '../src/lib/live';

export const http1Opener: Opener = (url, body, signal) =>
	new Promise((resolve, reject) => {
		const req = https.request(
			url,
			{ method: 'POST', headers: { 'content-type': 'application/json', accept: 'text/event-stream', 'content-length': Buffer.byteLength(body) }, signal },
			(res) => {
				const headers = new Headers();
				for (const [k, v] of Object.entries(res.headers)) if (typeof v === 'string') headers.set(k, v);
				resolve(new Response(Readable.toWeb(res) as ReadableStream<Uint8Array>, { status: res.statusCode ?? 0, headers }));
			},
		);
		req.on('error', reject);
		req.end(body);
	});
