import {
	latLngToCell,
	cellToParent,
	cellToChildren,
	cellToLatLng,
	cellToBoundary,
	gridDisk,
	getResolution,
	isValidCell,
} from 'h3-js';

const MIN_RES = 0;
const MAX_RES = 15;
const DEFAULT_RES = 10;
const DEFAULT_K = 1;

const isLikelyCell = (cell: string) =>
	typeof cell === 'string' &&
	cell.length === 15 &&
	/^[0-9a-f]+$/i.test(cell);

export default {
	async fetch(request): Promise<Response> {
		if (request.method !== 'GET') {
			return jsonError('Method not allowed. Use GET.', 405, {
				Allow: 'GET',
			});
		}

		const { searchParams } = new URL(request.url);

		const lat = parseNum(searchParams.get('lat'));
		const lon = parseNum(searchParams.get('lon'));
		const cell = searchParams.get('cell');
		const resParam = parseNum(searchParams.get('resolution'));
		const kParam = parseNum(searchParams.get('k'));

		const hasCoords = lat !== null && lon !== null;
		const hasCell = !!cell;

		if (hasCoords === hasCell) {
			return jsonError(
				'Provide either lat/lon or cell (but not both)',
				400
			);
		}

		let id: string;

		// --- CELL PATH ---
		if (hasCell) {
			if (!isLikelyCell(cell!) || !isValidCell(cell!)) {
				return jsonError('Invalid H3 cell index', 400);
			}

			id = cell!;
		}
		// --- LAT/LON PATH ---
		else {
			if (!isValidLat(lat!) || !isValidLon(lon!)) {
				return jsonError('Invalid lat/lon values', 400);
			}

			const resolution = clampResolution(resParam ?? DEFAULT_RES);
			id = latLngToCell(lat!, lon!, resolution);
		}

		const cellRes = getResolution(id);

		// Safe parent/children
		const parent =
			cellRes > MIN_RES ? cellToParent(id, cellRes - 1) : null;

		const children =
			cellRes < MAX_RES ? cellToChildren(id, cellRes + 1) : [];

		// Boundary (polygon)
		const boundary = cellToBoundary(id, true); // [lat, lon] pairs

		// Grid disk (neighbours)
		const k = clampK(kParam ?? DEFAULT_K);
		const neighbors = gridDisk(id, k);

		const [cellLat, cellLon] = cellToLatLng(id);

		return Response.json({
			success: true,
			data: {
				id,
				resolution: cellRes,
				parent_id: parent,
				children,
				neighbors,
				k,
				boundary,
				lat: cellLat,
				lon: cellLon,
			},
		});
	},
} satisfies ExportedHandler<Env>;

// ----------------- helpers -----------------

function parseNum(v: string | null): number | null {
	if (v === null) return null;
	const n = Number(v);
	return Number.isFinite(n) ? n : null;
}

function clampResolution(res: number): number {
	if (!Number.isInteger(res)) return DEFAULT_RES;
	return Math.min(MAX_RES, Math.max(MIN_RES, res));
}

function clampK(k: number): number {
	if (!Number.isInteger(k) || k < 0) return DEFAULT_K;
	return Math.min(k, 10); // prevent abuse (huge disks)
}

function isValidLat(lat: number) {
	return lat >= -90 && lat <= 90;
}

function isValidLon(lon: number) {
	return lon >= -180 && lon <= 180;
}

function jsonError(
	message: string,
	status = 400,
	headers: Record<string, string> = {}
) {
	return Response.json(
		{ success: false, error: message },
		{ status, headers }
	);
}