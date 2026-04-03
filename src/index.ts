import { latLngToCell } from 'h3-js';
import { z } from 'zod';

const requestSchema = z.object({
	lat: z.number().min(-90).max(90),
	lng: z.number().min(-180).max(180),
});

type RequestBody = z.infer<typeof requestSchema>;

interface SuccessResponse {
	success: true;
	data: {
		h3: string;
		lat: number;
		lng: number;
		resolution: number;
	};
}

interface ErrorResponse {
	success: false;
	error: string;
	details?: string[];
}

export default {
	async fetch(request, env, ctx): Promise<Response> {
		// Only accept POST requests
		if (request.method !== 'POST') {
			const errorResponse: ErrorResponse = {
				success: false,
				error: 'Method not allowed. Use POST.',
			};
			return Response.json(errorResponse, {
				status: 405,
				headers: { Allow: 'POST' },
			});
		}

		let body: unknown;
		try {
			body = await request.json();
		} catch (e) {
			const errorResponse: ErrorResponse = {
				success: false,
				error: 'Invalid JSON in request body',
			};
			return Response.json(errorResponse, { status: 400 });
		}

		const result = requestSchema.safeParse(body);
		if (!result.success) {
			const errorResponse: ErrorResponse = {
				success: false,
				error: 'Validation failed',
				details: result.error.issues.map((issue) => issue.message),
			};
			return Response.json(errorResponse, { status: 400 });
		}

		const { lat, lng } = result.data;
		const resolution = 14;

		try {
			const h3 = latLngToCell(lat, lng, resolution);

			const successResponse: SuccessResponse = {
				success: true,
				data: {
					h3,
					lat,
					lng,
					resolution,
				},
			};

			return Response.json(successResponse);
		} catch (e) {
			const errorMessage = e instanceof Error ? e.message : 'Unknown error';
			const errorResponse: ErrorResponse = {
				success: false,
				error: 'Failed to convert lat/lng to H3 cell',
				details: [errorMessage],
			};
			return Response.json(errorResponse, { status: 500 });
		}
	},
} satisfies ExportedHandler<Env>;
