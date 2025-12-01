# TRIC Dashboard App v2

TRIC Dashboard App v2 is a geospatial dashboard that visualizes treatment blocks, row geometries, and agronomic zones for specialty crop fields. It is built with React, TypeScript, Vite, Mapbox GL, and TanStack Query.

## Overview

- Centralized field data pipeline powered by `@/services/fields/fields.api`.
- Unified view registry (`@/pages/Dashboard/views`) drives sidebar and mobile widget rendering.
- Layer management centralizes all Mapbox sources/layers through the `LayerManager` context.
- Reusable dashboard widgets live under `@/pages/Dashboard/components`.

See `src/docs/ARCHITECTURE.md` for details on domains, data flow, and view composition.

## Getting Started

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Create an `.env.local` using `.env.example` as a template.
3. Run the development server:
   ```bash
   pnpm dev
   ```

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_MAPBOX_TOKEN` | ✅ | Mapbox access token used by MapView |
| `VITE_MAPBOX_STYLE_URL` | ❌ | Optional Mapbox style override |
| `VITE_TILE_URL` | ✅ | Raster tile service URL |
| `VITE_TRIC_BACKEND_API_URL` | ✅ | TRIC backend API base URL |

> The dashboard now relies exclusively on the fields API (`/api/v1/field-info`). The legacy sources service has been removed.

## Architecture Highlights

- **Services:** `@/lib/api-client` is the canonical HTTP client. Legacy `services/sources` and deprecated HTTP helpers have been removed.
- **Views:** `@/pages/Dashboard/views/registry.ts` maintains a single source of truth for sidebar/mobile widgets. View components (`FieldInfoView`, `LayerControlView`, `RowGeometriesWidget`, `TestView`) resolve through this registry.
- **Components:** Reusable widgets (e.g., `FieldInfoWidget`, `RowGeometriesWidget`, `TestView`) live under `@/pages/Dashboard/components`.
- **Layer Management:** Map sources and layers flow through `LayerManager` to keep rendering logic encapsulated and testable.

Consult `src/docs/ARCHITECTURE.md` for deeper explanations and diagrams.

## Recent Cleanup

- Removed the unused legacy sources service and deprecated HTTP client implementations.
- Consolidated dashboard view registration under `@/pages/Dashboard/views`.
- Moved reusable widgets to `@/pages/Dashboard/components`.
- Removed development debug logging added during camera movement investigation.
- Verified zero ESLint/TypeScript errors and consistent naming conventions across the codebase.

## MapView Quick Start

New to integrating maps? Start with the progressive MapView usage guide for step-by-step examples from basic setup to full state integration. See [MAP_USAGE.md](src/docs/MAP_USAGE.md) for complete examples.

## Additional Resources

- `src/docs/ARCHITECTURE.md` — architecture deep dive
- `src/docs/BACKEND_JOB_SCHEDULING_API.md` — backend job scheduling API implementation guide
- `src/docs/MAP_USAGE.md` — progressive MapView integration guide
- `src/STYLING_GUIDE.md` — design system and styling conventions

Happy mapping!
