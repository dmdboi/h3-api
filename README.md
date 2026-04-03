# H3 API

A Cloudflare Worker API that converts latitude/longitude coordinates to [H3 hexagon cell IDs](https://h3geo.org/).

## What it does

Accepts a POST request with lat/lng coordinates and returns the corresponding H3 cell ID. Optionally accepts a resolution (1-15, default: 10).

## Deploy

```bash
npm install
npx wrangler deploy
```

## Usage

### Request

```bash
# With default resolution (10)
curl -X POST https://your-worker.your-subdomain.workers.dev \
  -H "Content-Type: application/json" \
  -d '{"lat": 37.7749, "lng": -122.4194}'

# With custom resolution
curl -X POST https://your-worker.your-subdomain.workers.dev \
  -H "Content-Type: application/json" \
  -d '{"lat": 37.7749, "lng": -122.4194, "resolution": 7}'
```

### Success Response (200)

```json
{
  "success": true,
  "data": {
    "h3": "8a283082dcb7fff",
    "lat": 37.7749,
    "lng": -122.4194,
    "resolution": 10
  }
}
```

### Error Response (400)

```json
{
  "success": false,
  "error": "Validation failed",
  "details": ["Number must be greater than or equal to -90"]
}
```

## Development

```bash
npm run dev      # Local development
npm test         # Run tests
```

## Validation

- `lat`: number between -90 and 90 (required)
- `lng`: number between -180 and 180 (required)
- `resolution`: number between 1 and 15 (optional, default: 10)
