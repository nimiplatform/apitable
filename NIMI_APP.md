# APITable — Multidimensional Relational Datasheet Workstation

APITable is a local-first bilingual Chinese and English multidimensional relational spreadsheet workstation inspired by APITable (维格表). Organize structured records across multiple relational datasheets, switch seamlessly between synchronized **Grid**, **Kanban**, **Gallery**, and **Gantt Timeline** views, calculate live metrics with a deterministic formula engine, exchange portable CSV and JSON archives, and invoke an optional **AI Datasheet Architect** on demand.

## First Steps

1. **Explore three preloaded bilingual datasheets immediately** — APITable opens straight into a local workspace preloaded with *Product Roadmap* (`产品路线图`), *Customer Voices* (`客户反馈`), and *Editorial Calendar* (`内容排期`). No sign-in, backend server, or external database is required to edit cells, switch views, calculate formulas, filter, sort, group, or export data.
2. **Edit typed columns and formulas in Grid View** — Work across 10 typed field types (`Text`, `Number`, `Currency`, `SingleSelect`, `MultiSelect`, `Rating`, `Checkbox`, `Date`, `Link`, and `Formula`). Add new records or columns, filter, sort, or group rows, inspect live aggregations in the summary footer, and link records across datasheets.
3. **Move work across Kanban, Gallery, and Gantt views** — Switch views at any time over the exact same underlying records. Transition cards between stages with one click in **Kanban**, browse visual cards in **Gallery**, or inspect and nudge schedule timelines in the interactive SVG **Gantt Timeline**.
4. **Export and import CSV or JSON** — Export the active datasheet to RFC 4180 CSV or export the entire workspace to JSON, and import CSV rows or JSON bundles locally whenever you need portable backups.

## Optional AI Datasheet Architect (Nimi Runtime)

Click **AI Architect** in the toolbar whenever you want on-demand AI generation powered by your connected Nimi PC (`schema_architect` text generation slot):

- **Generate Records for Active Datasheet** — Describe records or milestones in natural language (or click the built-in sample brief) to generate structured rows matched to your active datasheet's typed columns, select options, dates, and numeric fields. Click **Insert Records into Datasheet** to add them directly to your live table.
- **Architect a New Datasheet** — Describe a brand-new workflow to generate a complete multidimensional schema with typed columns, formulas, and starter records, then apply it with one click.

If Nimi is not connected yet or the `schema_architect` slot is unconfigured, invoking AI opens Nimi Center to guide setup while keeping all local datasheets, views, and records intact.

## Cross-App Datasheets Integration

When connected to Nimi Runtime, APITable passively provides the local integration `io.github.nimiplatform.apitable.datasheets.v1` with operations `datasheets.list` (list local datasheets, fields, and records) and `datasheets.add_record` (insert a structured record into a local datasheet) for approved Nimi Apps.

## Data & Privacy

- All datasheets, field schemas, records, filters, and display preferences are stored locally in your browser's `localStorage` on this device.
- APITable makes no direct third-party network calls and collects no telemetry.
- Only the natural-language brief and active datasheet schema context you explicitly submit inside **AI Datasheet Architect** is sent to your configured Nimi Runtime model slot.
- Export portable CSV files or full JSON workspace backups at any time.

## Limitations

- This standalone local-first edition runs completely in the browser without the upstream Java backend, room-server realtime websocket cluster, or hosted database.
- Multi-user realtime co-editing, webhook automations, and hosted form sharing are not run locally; use CSV or JSON export/import to move data across environments.

## Help & Upstream Project

- [Nimi fork](https://github.com/nimiplatform/apitable) · [Report an issue](https://github.com/nimiplatform/nimi/issues)
- Upstream APITable project (AGPL-3.0 License): https://github.com/apitable/apitable
- APITable documentation & community: https://apitable.com
