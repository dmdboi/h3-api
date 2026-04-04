import {
	env,
	createExecutionContext,
	waitOnExecutionContext,
} from "cloudflare:test";
import { describe, it, expect } from "vitest";
import worker from "../src/index";

const IncomingRequest = Request<unknown, IncomingRequestCfProperties>;

type SuccessResponse = {
	success: true;
	data: {
		id: string;
		resolution: number;
		parent_id: string | null;
		children: string[];
		neighbors: string[];
		k: number;
		boundary: number[][];
		lat: number;
		lon: number;
	};
};

type ErrorResponse = {
	success: false;
	error: string;
};

describe("H3 API Worker", () => {
	describe("GET / with lat/lon", () => {
		it("returns full response for valid lat/lon with default resolution", async () => {
			const request = new IncomingRequest("http://example.com/?lat=37.7749&lon=-122.4194", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(200);
			const json = await response.json() as SuccessResponse;
			expect(json.success).toBe(true);
			expect(typeof json.data.id).toBe("string");
			expect(json.data.id.length).toBe(15);
			expect(json.data.resolution).toBe(10);
			expect(typeof json.data.parent_id).toBe("string");
			expect(Array.isArray(json.data.children)).toBe(true);
			expect(json.data.children.length).toBeGreaterThan(0);
			expect(Array.isArray(json.data.neighbors)).toBe(true);
			expect(json.data.k).toBe(1);
			expect(Array.isArray(json.data.boundary)).toBe(true);
			expect(json.data.boundary.length).toBeGreaterThan(0);
			expect(typeof json.data.lat).toBe("number");
			expect(typeof json.data.lon).toBe("number");
		});

		it("uses custom resolution when provided", async () => {
			const request = new IncomingRequest("http://example.com/?lat=37.7749&lon=-122.4194&resolution=7", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(200);
			const json = await response.json() as SuccessResponse;
			expect(json.success).toBe(true);
			expect(json.data.resolution).toBe(7);
		});

		it("clamps negative resolution to 0", async () => {
			const request = new IncomingRequest("http://example.com/?lat=37.7749&lon=-122.4194&resolution=-5", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(200);
			const json = await response.json() as SuccessResponse;
			expect(json.success).toBe(true);
			expect(json.data.resolution).toBe(0);
			expect(json.data.parent_id).toBeNull();
		});

		it("clamps resolution above 15 to 15", async () => {
			const request = new IncomingRequest("http://example.com/?lat=37.7749&lon=-122.4194&resolution=20", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(200);
			const json = await response.json() as SuccessResponse;
			expect(json.success).toBe(true);
			expect(json.data.resolution).toBe(15);
			expect(json.data.children).toEqual([]);
		});

		it("defaults resolution to 10 for non-integer values", async () => {
			const request = new IncomingRequest("http://example.com/?lat=37.7749&lon=-122.4194&resolution=7.5", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(200);
			const json = await response.json() as SuccessResponse;
			expect(json.success).toBe(true);
			expect(json.data.resolution).toBe(10);
		});

		it("returns error for lat out of range (> 90)", async () => {
			const request = new IncomingRequest("http://example.com/?lat=100&lon=-122.4194", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as ErrorResponse;
			expect(json.success).toBe(false);
			expect(json.error).toBe("Invalid lat/lon values");
		});

		it("returns error for lat out of range (< -90)", async () => {
			const request = new IncomingRequest("http://example.com/?lat=-100&lon=-122.4194", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as ErrorResponse;
			expect(json.success).toBe(false);
			expect(json.error).toBe("Invalid lat/lon values");
		});

		it("returns error for lon out of range (> 180)", async () => {
			const request = new IncomingRequest("http://example.com/?lat=37.7749&lon=200", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as ErrorResponse;
			expect(json.success).toBe(false);
			expect(json.error).toBe("Invalid lat/lon values");
		});

		it("returns error for lon out of range (< -180)", async () => {
			const request = new IncomingRequest("http://example.com/?lat=37.7749&lon=-200", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as ErrorResponse;
			expect(json.success).toBe(false);
			expect(json.error).toBe("Invalid lat/lon values");
		});

		it("treats non-numeric lat as missing", async () => {
			const request = new IncomingRequest("http://example.com/?lat=abc&lon=-122.4194", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as ErrorResponse;
			expect(json.success).toBe(false);
			expect(json.error).toBe("Provide either lat/lon or cell (but not both)");
		});

		it("treats non-numeric lon as missing", async () => {
			const request = new IncomingRequest("http://example.com/?lat=37.7749&lon=abc", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as ErrorResponse;
			expect(json.success).toBe(false);
			expect(json.error).toBe("Provide either lat/lon or cell (but not both)");
		});

		it("returns correct boundary as GeoJSON [lng, lat] pairs", async () => {
			const request = new IncomingRequest("http://example.com/?lat=37.7749&lon=-122.4194", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			const json = await response.json() as SuccessResponse;
			for (const point of json.data.boundary) {
				expect(point.length).toBe(2);
				expect(typeof point[0]).toBe("number");
				expect(typeof point[1]).toBe("number");
			}
		});

		it("includes the cell itself in neighbors", async () => {
			const request = new IncomingRequest("http://example.com/?lat=37.7749&lon=-122.4194", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			const json = await response.json() as SuccessResponse;
			expect(json.data.neighbors).toContain(json.data.id);
		});
	});

	describe("GET / with cell", () => {
		it("returns full response for valid cell", async () => {
			const request = new IncomingRequest("http://example.com/?cell=8a2a1072b597fff", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(200);
			const json = await response.json() as SuccessResponse;
			expect(json.success).toBe(true);
			expect(json.data.id).toBe("8a2a1072b597fff");
			expect(json.data.resolution).toBe(10);
			expect(typeof json.data.parent_id).toBe("string");
			expect(Array.isArray(json.data.children)).toBe(true);
			expect(json.data.children.length).toBeGreaterThan(0);
			expect(Array.isArray(json.data.neighbors)).toBe(true);
			expect(json.data.k).toBe(1);
			expect(Array.isArray(json.data.boundary)).toBe(true);
			expect(typeof json.data.lat).toBe("number");
			expect(typeof json.data.lon).toBe("number");
		});

		it("ignores resolution param when cell is provided", async () => {
			const request = new IncomingRequest("http://example.com/?cell=8a2a1072b597fff&resolution=7", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(200);
			const json = await response.json() as SuccessResponse;
			expect(json.success).toBe(true);
			expect(json.data.id).toBe("8a2a1072b597fff");
			expect(json.data.resolution).toBe(10);
		});

		it("returns error for invalid cell format", async () => {
			const request = new IncomingRequest("http://example.com/?cell=not-a-valid-cell", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as ErrorResponse;
			expect(json.success).toBe(false);
			expect(json.error).toBe("Invalid H3 cell index");
		});

		it("returns error for cell that looks valid but fails validation", async () => {
			const request = new IncomingRequest("http://example.com/?cell=aaaaaaaaaaaaaaa", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as ErrorResponse;
			expect(json.success).toBe(false);
			expect(json.error).toBe("Invalid H3 cell index");
		});

		it("returns null parent for resolution 0 cell", async () => {
			const res0Cell = "801ffffffffffff";
			const request = new IncomingRequest(`http://example.com/?cell=${res0Cell}`, {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(200);
			const json = await response.json() as SuccessResponse;
			expect(json.success).toBe(true);
			expect(json.data.resolution).toBe(0);
			expect(json.data.parent_id).toBeNull();
		});

		it("returns empty children for resolution 15 cell", async () => {
			const res15Cell = "8f283082800b390";
			const request = new IncomingRequest(`http://example.com/?cell=${res15Cell}`, {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(200);
			const json = await response.json() as SuccessResponse;
			expect(json.success).toBe(true);
			expect(json.data.resolution).toBe(15);
			expect(json.data.children).toEqual([]);
		});
	});

	describe("GET / with k parameter", () => {
		it("uses default k=1 when not provided", async () => {
			const request = new IncomingRequest("http://example.com/?lat=37.7749&lon=-122.4194", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			const json = await response.json() as SuccessResponse;
			expect(json.data.k).toBe(1);
			expect(json.data.neighbors.length).toBe(7);
		});

		it("uses custom k value", async () => {
			const request = new IncomingRequest("http://example.com/?lat=37.7749&lon=-122.4194&k=2", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			const json = await response.json() as SuccessResponse;
			expect(json.data.k).toBe(2);
			expect(json.data.neighbors.length).toBeGreaterThan(7);
		});

		it("clamps k to max 10", async () => {
			const request = new IncomingRequest("http://example.com/?lat=37.7749&lon=-122.4194&k=50", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			const json = await response.json() as SuccessResponse;
			expect(json.data.k).toBe(10);
		});

		it("defaults k to 1 for negative values", async () => {
			const request = new IncomingRequest("http://example.com/?lat=37.7749&lon=-122.4194&k=-3", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			const json = await response.json() as SuccessResponse;
			expect(json.data.k).toBe(1);
		});

		it("defaults k to 1 for non-integer values", async () => {
			const request = new IncomingRequest("http://example.com/?lat=37.7749&lon=-122.4194&k=2.5", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			const json = await response.json() as SuccessResponse;
			expect(json.data.k).toBe(1);
		});
	});

	describe("GET / with both lat/lon and cell", () => {
		it("returns error when both lat/lon and cell are provided", async () => {
			const request = new IncomingRequest("http://example.com/?lat=37.7749&lon=-122.4194&cell=8a2a1072b597fff", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as ErrorResponse;
			expect(json.success).toBe(false);
			expect(json.error).toBe("Provide either lat/lon or cell (but not both)");
		});
	});

	describe("GET / with missing params", () => {
		it("returns error for missing lat", async () => {
			const request = new IncomingRequest("http://example.com/?lon=-122.4194", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as ErrorResponse;
			expect(json.success).toBe(false);
			expect(json.error).toBe("Provide either lat/lon or cell (but not both)");
		});

		it("returns error for missing lon", async () => {
			const request = new IncomingRequest("http://example.com/?lat=37.7749", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as ErrorResponse;
			expect(json.success).toBe(false);
			expect(json.error).toBe("Provide either lat/lon or cell (but not both)");
		});

		it("returns error for no params", async () => {
			const request = new IncomingRequest("http://example.com/", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as ErrorResponse;
			expect(json.success).toBe(false);
			expect(json.error).toBe("Provide either lat/lon or cell (but not both)");
		});
	});

	describe("Method validation", () => {
		it("returns 405 for POST request", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "POST",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(405);
			const json = await response.json() as ErrorResponse;
			expect(json.success).toBe(false);
			expect(json.error).toBe("Method not allowed. Use GET.");
		});

		it("returns 405 for PUT request", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "PUT",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(405);
			const json = await response.json() as ErrorResponse;
			expect(json.success).toBe(false);
			expect(json.error).toBe("Method not allowed. Use GET.");
		});

		it("returns 405 for DELETE request", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "DELETE",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(405);
			const json = await response.json() as ErrorResponse;
			expect(json.success).toBe(false);
			expect(json.error).toBe("Method not allowed. Use GET.");
		});
	});
});
