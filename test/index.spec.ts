import {
	env,
	createExecutionContext,
	waitOnExecutionContext,
	SELF,
} from "cloudflare:test";
import { describe, it, expect } from "vitest";
import worker from "../src/index";

// For now, you'll need to do something like this to get a correctly-typed
// `Request` to pass to `worker.fetch()`.
const IncomingRequest = Request<unknown, IncomingRequestCfProperties>;

describe("H3 API Worker", () => {
	describe("POST /", () => {
		it("returns H3 cell for valid lat/lng with default resolution", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ lat: 37.7749, lng: -122.4194 }),
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(200);
			const json = await response.json() as { success: boolean; data: { h3: string; lat: number; lng: number; resolution: number } };
			expect(json.success).toBe(true);
			expect(json.data.h3).toBeDefined();
			expect(typeof json.data.h3).toBe("string");
			expect(json.data.lat).toBe(37.7749);
			expect(json.data.lng).toBe(-122.4194);
			expect(json.data.resolution).toBe(10);
		});

		it("returns H3 cell with custom resolution", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ lat: 37.7749, lng: -122.4194, resolution: 7 }),
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(200);
			const json = await response.json() as { success: boolean; data: { h3: string; resolution: number } };
			expect(json.success).toBe(true);
			expect(json.data.h3).toBeDefined();
			expect(json.data.resolution).toBe(7);
		});

		it("returns error for resolution out of range (< 1)", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ lat: 37.7749, lng: -122.4194, resolution: 0 }),
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as { success: boolean; error: string };
			expect(json.success).toBe(false);
			expect(json.error).toBe("Validation failed");
		});

		it("returns error for resolution out of range (> 15)", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ lat: 37.7749, lng: -122.4194, resolution: 16 }),
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as { success: boolean; error: string };
			expect(json.success).toBe(false);
			expect(json.error).toBe("Validation failed");
		});

		it("returns error for lat out of range (> 90)", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ lat: 100, lng: -122.4194 }),
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as { success: boolean; error: string };
			expect(json.success).toBe(false);
			expect(json.error).toBe("Validation failed");
		});

		it("returns error for lat out of range (< -90)", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ lat: -100, lng: -122.4194 }),
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as { success: boolean; error: string };
			expect(json.success).toBe(false);
			expect(json.error).toBe("Validation failed");
		});

		it("returns error for lng out of range (> 180)", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ lat: 37.7749, lng: 200 }),
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as { success: boolean; error: string };
			expect(json.success).toBe(false);
			expect(json.error).toBe("Validation failed");
		});

		it("returns error for lng out of range (< -180)", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ lat: 37.7749, lng: -200 }),
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as { success: boolean; error: string };
			expect(json.success).toBe(false);
			expect(json.error).toBe("Validation failed");
		});

		it("returns error for missing lat", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ lng: -122.4194 }),
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as { success: boolean; error: string };
			expect(json.success).toBe(false);
			expect(json.error).toBe("Validation failed");
		});

		it("returns error for missing lng", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ lat: 37.7749 }),
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as { success: boolean; error: string };
			expect(json.success).toBe(false);
			expect(json.error).toBe("Validation failed");
		});

		it("returns error for non-numeric lat", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ lat: "37.7749", lng: -122.4194 }),
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as { success: boolean; error: string };
			expect(json.success).toBe(false);
			expect(json.error).toBe("Validation failed");
		});

		it("returns error for non-numeric lng", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ lat: 37.7749, lng: "-122.4194" }),
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as { success: boolean; error: string };
			expect(json.success).toBe(false);
			expect(json.error).toBe("Validation failed");
		});

		it("returns error for invalid JSON", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: "not valid json",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as { success: boolean; error: string };
			expect(json.success).toBe(false);
			expect(json.error).toBe("Invalid JSON in request body");
		});

		it("returns error for NaN values", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ lat: NaN, lng: -122.4194 }),
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(400);
			const json = await response.json() as { success: boolean; error: string };
			expect(json.success).toBe(false);
			expect(json.error).toBe("Validation failed");
		});
	});

	describe("Method validation", () => {
		it("returns 405 for GET request", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "GET",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(405);
			const json = await response.json() as { success: boolean; error: string };
			expect(json.success).toBe(false);
			expect(json.error).toBe("Method not allowed. Use POST.");
		});

		it("returns 405 for PUT request", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "PUT",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(405);
			const json = await response.json() as { success: boolean; error: string };
			expect(json.success).toBe(false);
			expect(json.error).toBe("Method not allowed. Use POST.");
		});

		it("returns 405 for DELETE request", async () => {
			const request = new IncomingRequest("http://example.com", {
				method: "DELETE",
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(405);
			const json = await response.json() as { success: boolean; error: string };
			expect(json.success).toBe(false);
			expect(json.error).toBe("Method not allowed. Use POST.");
		});
	});
});
