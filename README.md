> **Independent Nimi adaptation** of [apitable/apitable](https://github.com/apitable/apitable)
>
> Nimi maintains this unofficial fork. No upstream endorsement is implied. [Report issues with this version to Nimi](https://github.com/nimiplatform/nimi/issues).
>
> Upstream maintainers are welcome to take over the integration. We honor requests to remove it even when the license allows continued use. [Adaptation policy](https://github.com/nimiplatform/nimi/blob/main/OPEN_SOURCE_ADAPTATIONS.md) · [ecosystem@nimi.ai](mailto:ecosystem@nimi.ai)

# APITable (维格表) — Nimi Local-First Edition

Local-first multidimensional relational datasheet workstation adapted from [APITable](https://github.com/apitable/apitable) for Nimi (`managed-web` + `web`, dev port `4500`).

- **Upstream baseline**: `https://github.com/apitable/apitable` at commit `c9255a7` (`Sync/hosted (#1818)`)
- **License**: GNU AGPL-3.0 (`LICENSE`)
- **App ID**: `io.github.nimiplatform.apitable` (`public_slug: apitable`)
- **Carriers**: `managed-web`, `web` (`access_mode: guest-preview`, `surface_tone: auto`)

## Architecture

- `src/core/datasheet.ts` — Core relational datasheet engine, typed field system (`Text`, `Number`, `Currency`, `SingleSelect`, `MultiSelect`, `Rating`, `Checkbox`, `Date`, `Link`, `Formula`), filtering, sorting, grouping, summary aggregations, Kanban stage transitions, Gantt date range math, CSV/JSON serialization, and `localStorage` persistence.
- `src/core/formula.ts` — Deterministic recursive-descent formula parser & evaluator (zero `eval`: `SUM`, `AVG`, `IF`, `ROUND`, `MIN`, `MAX`, `ABS`, `LEN`, `CONCAT`, `DAYS`, arithmetic, comparisons, and `{Field}` references).
- `src/core/seed.ts` — Preloaded bilingual datasheets (*产品路线图 · Product Roadmap*, *客户反馈 · Customer Voices*, *内容排期 · Editorial Calendar*) with cross-table links.
- `src/nimi/runtime.ts` — Non-intrusive `@nimiplatform/app-shell` integration (`requireNimiRuntime`, `schema_architect` text stream with `maxTokens: 2400`, passive disconnect lifecycle retaining local workspace state).
- `src/nimi/architect.ts` — AI Datasheet Architect prompt builder, resilient JSON extractor/validator (`records[]` and `newDatasheet`), and record/datasheet materializer.
- `src/nimi/datasheets-provider.ts` — Passive cross-app integration provider `io.github.nimiplatform.apitable.datasheets.v1` exposing `datasheets.list` and `datasheets.add_record` via `scope.client.integration`.

## Development & Verification

```bash
pnpm install
pnpm exec nimi-app sync
pnpm exec tsc --noEmit
pnpm test
pnpm run build
pnpm run build:web
pnpm exec nimi-app check --json
pnpm exec nimi-app pack --target desktop-universal --json
```
