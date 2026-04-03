import { latLngToCell } from 'h3-js';
import { z } from 'zod';

const schema = z.object({
	lat: z.number().min(-90).max(90),
	lng: z.number().min(-180).max(180),
	resolution: z.number().min(1).max(15).default(10),
});

export default {
	async fetch(request, _env, _ctx): Promise<Response> {
		if (request.method !== 'POST') {
			return Response.json(
				{ success: false, error: 'Method not allowed. Use POST.' },
				{ status: 405, headers: { Allow: 'POST' } }
			);
		}

		let body: unknown;
		try {
			body = await request.json();
		} catch {
			return Response.json(
				{ success: false, error: 'Invalid JSON in request body' },
				{ status: 400 }
			);
		}

		const result = schema.safeParse(body);
		if (!result.success) {
			return Response.json(
				{
					success: false,
					error: 'Validation failed',
					details: result.error.issues.map((i) => i.message),
				},
				{ status: 400 }
			);
		}

		const { lat, lng, resolution } = result.data;

		try {
			const h3 = latLngToCell(lat, lng, resolution);
			return Response.json({
				success: true,
				data: { h3, lat, lng, resolution },
			});
		} catch (e) {
			return Response.json(
				{
					success: false,
					error: 'Failed to convert lat/lng to H3 cell',
					details: [e instanceof Error ? e.message : 'Unknown error'],
				},
				{ status: 500 }
			);
		}
	},
} satisfies ExportedHandler<Env>;
