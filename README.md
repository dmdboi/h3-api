# H3 API

A Cloudflare Worker API for [H3 hexagonal geospatial indexing](https://h3geo.org/). Look up cells by lat/lon or by cell ID and get parent, children, neighbors, and boundary data.

## Deploy

```bash
npm install
npx wrangler deploy
```

## Usage

### Query Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `lat` | number | Yes* | — | Latitude (-90 to 90) |
| `lon` | number | Yes* | — | Longitude (-180 to 180) |
| `cell` | string | Yes* | — | H3 cell index (15-char hex) |
| `resolution` | integer | No | 10 | H3 resolution (0–15, clamped) |
| `k` | integer | No | 1 | Grid disk radius (0–10, clamped) |

*Either `lat`/`lon` or `cell` is required, but not both.

### Request

```bash
# By lat/lon
curl "https://your-worker.your-subdomain.workers.dev/?lat=37.7749&lon=-122.4194"

# By cell
curl "https://your-worker.your-subdomain.workers.dev/?cell=8a2a1072b597fff"

# With custom resolution and k
curl "https://your-worker.your-subdomain.workers.dev/?lat=37.7749&lon=-122.4194&resolution=7&k=2"
```

### Success Response (200)

```json
{
  "success": true,
  "data": {
    "id": "8a283082dcb7fff",
    "resolution": 10,
    "parent_id": "88283082dcbffff",
    "children": ["8b283082dcb77ff", "8b283082dcb7fff", "..."],
    "neighbors": ["8a283082dcb7fff", "8a283082dcb77ff", "..."],
    "k": 1,
    "boundary": [[-122.42, 37.77], [-122.42, 37.78], "..."],
    "lat": 37.7749,
    "lon": -122.4194
  }
}
```

### Response Fields

| Field | Type | Description |
|-------|------|-------------|
| `id` | string | The H3 cell index |
| `resolution` | number | Resolution of the cell (0–15) |
| `parent_id` | string \| null | Parent cell at resolution-1 (null at res 0) |
| `children` | string[] | Child cells at resolution+1 (empty at res 15) |
| `neighbors` | string[] | Grid disk of radius `k` (includes the cell itself) |
| `k` | number | Actual grid disk radius used |
| `boundary` | number[][] | Cell boundary as `[lng, lat]` pairs (GeoJSON-style) |
| `lat` | number | Cell center latitude |
| `lon` | number | Cell center longitude |

### Error Response (400)

```json
{
  "success": false,
  "error": "Provide either lat/lon or cell (but not both)"
}
```

## Development

```bash
npm run dev      # Local development
npm test         # Run tests
```

## Notes

- Resolution values outside 0–15 are clamped (not rejected)
- `k` values above 10 are clamped to prevent abuse
- Non-integer resolution or `k` values fall back to defaults
- Boundary coordinates are `[lng, lat]` pairs (GeoJSON convention)
