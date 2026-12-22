# LeoWire / OpenECraft Complete Application Blueprint (`leo.md`)

A complete architectural specification and feature inventory of **OpenECraft** (v0.1.7), structured so every subsystem, data model, engineering engine, UI workspace, and automation interface can be understood and implemented in another application.

---

## 1. System Overview & Target Platforms

OpenECraft is an EPLAN-style electrical CAE (Computer-Aided Engineering) editor written in Rust. A single codebase targets:
- **Desktop Native (Windows, Linux, macOS)**: `eframe` / `egui` (0.37) + `glow` OpenGL renderer + `egui_tiles` (0.18) docking. Custom frameless title bar on Windows/Linux hosting the Quick Access row.
- **Browser (WebAssembly, `wasm32-unknown-unknown`)**: Compiled via `trunk`, running in `<canvas>` with Web Workers (`worker.js`) for background 3D routing & project checks, and OPFS (`MirrorFs` + `opfs.js`) / IndexedDB for persistence.
- **Headless CLI & MCP Server (`openecraft-cli`)**: Command-line automation, batch processing, and a Model Context Protocol (MCP) JSON-RPC server over stdin/stdout.
- **Parts Server (`openecraft-parts-server`)**: Standalone REST data portal for manufacturer catalogs, faceted search, 3D models, datasheets, and role/directory auth (SQLite or JSON backend).
- **Project Server (`openecraft-project-server`)**: Multi-user collaboration server with per-page and project-wide locking, 3-way merge rules, and a read-only web viewer.
- **Parts Manager (`parts-manager`)**: Standalone desktop/web UI for maintaining a parts server.

---

## 2. Layered Crate / Module Architecture

A strict left-to-right dependency DAG keeps the headless core free of UI, heavy CAD/PDF dependencies, and platform-specific branches:

1. **Foundations (Zero UI, Zero Domain Model)**
   - `openecraft-base`: Geometry (`geom`), XML, ZIP, XLSX, S-expressions, QR codes, physical units (`units`), UUIDv7 (`uuid`), raster/PNG & wall-plan scanner (`raster`, `wallscan`), character-set sanitizer (`charset`), typed error kinds (`error_kind`), `fsys` (`Native`, `MemoryFs`, `MirrorFs` for WASM OPFS), TrueType font subsetting (`ttf`), typed command parameters (`params`), report `table`, parallel helpers, ISO 3098 text heights, manual `sort_key` (base-62), `item_number`, and `format_lang` (a sandboxed, step-budgeted expression & formula compiler/VM with `libm` math, dates, units, regex, and set queries).
   - `openecraft-i18n`: Catalog-based translations (`tr`, `tr_fmt!`, `tr_const!`) for 20 languages.
   - `openecraft-fonts`: Bundled Noto Sans CJK subsets.
   - `openecraft-query`: Generic incremental query/memoization engine.
   - `openecraft-jobs`: Cooperative cancellable background job runner (`Ctx`, `Handle`, `Slots`, `Runner::inline()` for single-threaded targets).
   - `openecraft-parts`: Part data model, function templates, catalog structures, EPLAN product groups, portal API types, access/RBAC rules, and 3D vector math.

2. **Project Data Model (`openecraft-model`)**
   - Pure `serde`-serializable project structures (`Project`, `Page`, `SymbolInst`, `Wire`, `Cable`, `DeviceData`, `Layout`, etc.).
   - Built-in & user symbol definitions (`symbols`, `symlib`), IEC 81346 `structure` identifiers, hidden `objectid`s, `NameTable` / `ByDevice<T>`, `properties` schema & rows, `region`s, `connection` keys, and the `engine` (typed operations & undo history).

3. **Engineering & Design Logic (`openecraft-design`)**
   - Stateless/pure engineering functions operating on the model: `netlist`, `index`, `references`, `potentials`, `wirenum`, `ops`, `placement_ops`, `routing` (2D schematic), `grips`, `arrange`, `device_boxes`, `strips`, `plugs`, `plc`, `plc_hw`, `panel` (enclosures, lineups, buildings, rooms, 19" racks), `routing3d`, `production` (drilling/NC), `electrical` (sizing, protection, short-circuit, loads), `installation`, `lighting`, `climate`, `fluid`, `electrofluid`, `harness`, `macros`, `compare`, `revision`, `review`, `simulation`, `bill`, `marking`, `forms`.

4. **Core Facade (`openecraft-core`)**
   - Re-exports `base`, `model`, and `design`.
   - Adds backend-independent rendering (`render::Draw`), SVG/DXF export, 3D scene builder (`export3d`), split-folder `storage` & `store`, `.oecz` `archive`, `collab` merge rules, `verify`, `project_copy`, `project_templates`, and code-generated `sample` projects (19 progressive levels + benchmark projects).

5. **Analysis & Heavy Exchange Formats (Outside Core)**
   - `openecraft-analysis`: Built-in `checks::builtin`, `reports::builtin`, incremental `Analysis` (`QueryDb` + `CheckQueries` + `ReportDb`), and analysis-dependent exports.
   - `openecraft-formats` + format crates (`-pdf`, `-dwg`, `-dxf`, `-step`, `-jt`, `-xt`, `-edz`, `-epr`, `-epj`, `-kicad`, `-freecad`, `-aml`, `-harness-formats`, `-integration`, `-scan`): Heavy dependencies (`acadrust`, `monstertruck`, `sevenz-rust2`, PDF fonts) isolated from servers and core.

6. **Extensibility, Views & AI (`openecraft-api`, `openecraft-view`, `openecraft-assistant`)**
   - `openecraft-api`: `Plugin` trait, `Registry`, `Plugins`, `CtxSpec` built-in command tables, external JSON plugin host, and `HOSTED` tool definitions.
   - `openecraft-view`: Read-only serializable project trees (`ProjectView`, pages/devices by structure) shared by GUI navigators and the project server web UI.
   - `openecraft-assistant`: Provider-agnostic AI agent loop (Anthropic, OpenAI, Gemini, Mistral, OpenRouter, Ollama/LM Studio, plus external CLI agents Claude Code / Codex / Gemini CLI via local MCP), tool approval gates, and per-request undo restore.

7. **Application Shell, Session & Canvas**
   - `openecraft-shell`: UI-free declarative tables for `commands`, `ribbon`, `dock` (`Pane` / `ToolPane`), `workspaces`, `shortcuts`, `gestures`, `monitors`, `page_views`, and `pane_windows`.
   - `openecraft-session`: Headless document state (`Session`, `Prj`, undo `History`, incremental `Analysis`, background `Slots`, `Simulator`, `Lighting` results).
   - `openecraft-canvas`: Interactive 2D schematic `Editor`, 2D/3D `PanelUi` (`scene3d`, `gpu3d`), `LightingUi`, and background `jobs`.
   - `openecraft-panes` & `openecraft-remote`: Dockable tool panes, autosave, updater, Vault client, and project server sync client.
   - `openecraft` (binary): Composition root (`App` struct, viewports, frameless window frame).

---

## 3. Core Data Model

### 3.1 `Project`
Top-level container holding:
- `format: FileFormat` (versioned; counted formats 0–10 and dated formats e.g. `2026.12.21` with automatic in-memory migration on open).
- `info: ProjectInfo` (name, description, creator, date, project UUID, custom properties).
- `pages: Vec<Page>` and `sections: Vec<Section>` (hierarchical page numbering/grouping).
- `parts: Vec<Part>` (project-local parts database) & `devices: ByDevice<DeviceData>` (device-level parts, descriptions, and property values).
- `layout: Layout` (enclosures, mounting plates, rails, ducts, busbars, rooms, buildings, 19" racks, 3D routing paths/reservations).
- `cables: Vec<Cable>`, `harnesses: Vec<Harness>`, `strips: ByDevice<StripData>`, `plugs: ByDevice<PlugData>`, `plc_cards: ByDevice<PlcCard>`, `plc: plc_hw::Hardware`.
- `potentials: Vec<PotentialDef>`, `wire_defaults: WireDefaults`, `connection_classes: Vec<ConnectionClass>`, `wire_numbering: WireNumbering`, `device_tags`, `numbering` (auto-allocation counters).
- `symbols: SymbolList` (project user symbols), `forms: Forms` (title blocks & report forms), `report_blocks: Vec<ReportBlock>`, `revisions: Vec<Revision>`, `config: Configuration` (configurator options/rules), `foreign_keys: ForeignKeys`.

### 3.2 `Page` & `PageKind`
Every page has `id: u64`, `name`, `description`, `section`, IEC 81346 structure fields (`assignment` `==`, `function` `=`, `installation` `++`, `location` `+`, `other` `#`, `product` `-`), `designation` (document kind `&`), `locked` (released), `generated` (configurator), `title_block`, `frame`, `scale`, `grid`, and element arrays (`symbols`, `wires`, `texts`, graphics, dimensions, regions, structure boxes).
Supported `PageKind`s:
- `Schematic` (multi-line electrical/fluid)
- `SingleLine` (single-line / overview)
- `Overview`
- `Graphics`
- `Document` (embedded external document)
- `PanelLayout` & `MountingLayout` (2D enclosure views, door front/inside, mounting faces)
- `InstallationPlan` (architectural floor-plan electrical installation)
- `ModelView` (3D projection, section, explosion, dimensions)
- `Report(ReportId)` (live or frozen report pages)

### 3.3 Device-Oriented Architecture
- **Devices & Functions**: Devices are identified by tags (e.g., `=A1+CAB1-K1`) backed by hidden object IDs (`NameTable`, `ByDevice<T>`). Multiple `SymbolInst`s sharing a tag form one device: one **main function** (e.g., contactor coil) and any number of **auxiliary functions** (contacts).
- **Hidden Object IDs**: Every `Page`, `SymbolInst`, `Wire`, `Cable`, `Core`, `Shield`, `Device`, and `StructureSegment` has a stable `(client, counter)` ID. Renaming a device (`TypedOp::RenameDevice`) or structure segment (`TypedOp::RenameSegment`) updates one row and preserves all references, undo history, and foreign keys.

---

## 4. Operation Engine, Undo/Redo & Journaling

All mutations to an open `Project` must go through `engine` (enforced by static convention tests; direct `&mut Project` mutation outside `Ctx::edit` is forbidden):
- **`Prj` & `Session`**: `Prj` exposes read-only `Deref<Target = Project>` and mutates solely via `Op::Typed(TypedOp)`.
- **`TypedOp` Variants**: `Create`, `Delete`, `SetProp`, `Update`, `Move`, `Reorder`, `Device`, `DeviceId`, `RenameDevice`, `RenameSegment`, `Allocate`, `ForeignKey`, `SetField`.
- **Interactive Edits (`CopyOnWrite`)**: During frame-by-frame canvas dragging, views read the project in-place and clone on first write; on mouse release, `engine::diff` emits minimal `TypedOp`s as one undo step.
- **Command Context (`Ctx`)**: Commands receive `Ctx` (`ctx.project()`, `ctx.set`, `ctx.create`, `ctx.delete`, `ctx.edit`), turning any change into an atomic, invertible undo step with automatic post-command fixups (device ID sync, structure box/region inheritance, cable glands, report block page updates).
- **Operation Journal (`engine::journal` & `engine::replay`)**: Transactions append as JSONL lines (`journal/<client>-<date>-<session>.jsonl`) with sequence number, client, session, UTC timestamp, front end, command name, and ops—enabling crash recovery and property-level 3-way merge replay.

---

## 5. Incremental Analysis & Background Jobs

- **`openecraft-query` & `Analysis`**: `QueryDb` caches page scans, `Index` (devices & cross-references), `Netlist`, wire ends, panel wiring, 3D routing, reports, and checks. Transactions emit `ChangeSet` keys so only affected pages and queries recompute.
- **Connectivity (`Netlist`)**: Union-Find (`Uf`) over page connection points, wires, directed T-junctions, potential points, interruption points, and internal symbol bridges. Separates electrical nets from fluid nets and flags mixed connections.
- **Cooperative Background Jobs (`openecraft-jobs`)**: `Session` runs analysis and checks in background `Slots` (cancelling stale revisions). `shape::of` hashes structural IDs/counts so position or text edits keep the previous analysis visible until the new one finishes.

---

## 6. Rendering & Interactive Canvas

- **Backend-Independent `render::Draw` Trait**: All 2D drawing (schematics, plot frames, title blocks, terminal/cable/plug diagrams, lighting plans, revision marks) targets `Draw`. The `egui` canvas, SVG exporter, PDF generator, and DXF/DWG exporter all implement `Draw`, ensuring identical screen and print output.
- **2D Canvas (`Editor`)**: Pan/zoom, `PageIndex` spatial snapping & hit-testing, window (L→R) vs. crossing (R→L) selection, grip handles, rotation/mirroring, curved Bezier wire bending (`Ctrl`-drag), keyboard cursor (`F9`), and live simulation overlays (`Opts::wire_inks`, `symbol_inks`).
- **3D View (`PanelUi` / `gpu3d.rs`)**: Retained 3D scene (`scene3d.rs`) rendered on GPU with orbit/pan/WASD navigation, raycast item picking, door opening angle animation, heat-map overlays, and bi-directional cross-selection with the 2D schematic.

---

## 7. Complete Feature Inventory

### 7.1 Schematic Editor & Symbols
- **Built-in Symbol Libraries**: ~330 IEC 60617 symbols, NFPA/JIC, GB, GOST, JIS, fluid power (ISO 1219), P&ID, installation plans, single-line, black boxes, plus national/NFPA alias mapping.
- **Symbol Editor & User Libraries**: Create/edit custom symbols with pins, bridges, graphics, attribute blocks, and import from images/SVG or EPLAN `.ema`/`.edz`.
- **Device-Oriented Engineering**: Automatic coil/contact pairing, live contact mirrors/crosses, device boxes with custom connection points, and free-text/property placement schemes.
- **Structure Identifiers (IEC 81346)**: `==` Functional assignment, `=` Function, `++` Installation site, `+` Location, `#` Other, `-` Product, `&` Document kind; page-level inheritance, structure boxes, and arbitrary-polygon `Region`s.
- **Editing Tools**: Wire, T-junction/corner/crossing, text, line, rect, circle, ellipse, arc, sector, polyline, polygon, spline, aligned/horizontal/vertical dimensions, align/distribute, multiple copy, find & replace, clipboard across projects, and drag-and-drop page copying between open project windows.

### 7.2 Connections, Cables, Potentials & Numbering
- **Potentials & Connection Classes**: Named potential definitions (e.g., `+24V`, `0V`, `PE`) with automatic wire color, cross-section, and conductor type; connection classes for reusable wire specs.
- **Cables**: Cable definition lines, core assignment (`Cable::core_rows`), spare core tracking, shields (`all`, `group`, `external`), and automatic core ordering.
- **Wire & Device Numbering**: Connection definition points (`ConnDef`), automatic wire numbering (page/column/row/potential formats) with manual fixed-number preservation, device/page renumbering, and `format_lang`-based device tag formats.

### 7.3 Terminals, Plugs, PLC & Marking
- **Terminal Strips**: Multi-level terminals (`level`, `block`), manual/natural ordering (`sort_key`), automatic jumpers (`JumperLink`), spare terminals, end brackets/plates, part-per-terminal assignment, and graphical strip diagrams.
- **Plugs & Pinouts**: Male/female mating counterparts (`mate`), two-sided pin connections, pin-count checks, flat ribbon cables, and connector face pinout views.
- **PLC Engineering**: PLC stations, bus systems (Profinet, EtherCAT, etc.), rack/slot addressing, I/O point overview, and symbol table import/export (TIA Portal, Studio 5000, TwinCAT, CODESYS, AutomationML).
- **Marking**: Configurable labeling schemes and CSV/Excel exports for device, terminal, wire, and cable markers.

### 7.4 Macros, Configurator & Bulk Tables
- **Macros**: Window & page macros with variants, placeholders, value sets, and category trees (`Motors / Star-delta`).
- **Configurator**: Project options and generation rules that instantiate/replace generated pages from macros.
- **Project Templates**: Parameterized templates with `formula` expressions and conditional pages.
- **Tabular Editing**: Bulk table editor for devices, connections, terminals, cables, plug pins, PLC points, pages, parts, and inspection results with filtering, fill-down, find/replace, and CSV round-trip.

### 7.5 Reports, Forms & Project Checks
- **Live Reports & Report Blocks**: Built-in reports (BOM, connection list, wire list, terminal diagram, cable diagram/overview, plug diagram, PLC assignment, tubing/piping list, PCT loops, routing/bundle lists, lighting report, temperature-rise report) plus custom user-defined reports (`ReportDef`) and plugin report steps (`report_step`).
- **Forms & Plot Frames**: Visual editor for custom title blocks (with `format_lang` block property formulas & replacement tables), report forms, and plot frames (paper size, columns/rows).
- **Project Check (`Messages` Pane)**: Incremental rule checks across all disciplines with severity levels, check schemes, accepted-message tracking (by object key), and scope filtering (project, page, selection, accepted).

### 7.6 Panel Layout, Rooms, Buildings & 3D Routing
- **2D/3D Panel Layout**: Real-size device placement on DIN rails, mounting plates, cable ducts, busbars, and multiple mounting planes (stand-offs), with snapping, collision/clearance checks, restricted areas, and enclosure door (front/inside) cutouts.
- **Line-Ups & Maker Models**: Bayed enclosures with inter-cabinet cable passages, plinths, lifting eyes, and 19-inch racks (U-unit snapping).
- **Enclosure Climate**: Power loss & heat-map calculation (IEC/TR 60890) and temperature-rise verification (IEC 61439-1, 10.10.4) with fan/heater/air-conditioner sizing.
- **Production & Manufacturing**: Drilling patterns, door cutouts, and NC export (DXF, DWG, CSV).
- **Rooms, Buildings & Installation**: L-shaped/arbitrary room floor plans (walls, doors, windows, floor/wall/ceiling mounting), multi-level buildings with shafts and cable trenches, plot boundaries, house connection boxes, distribution cabinets with component modules, meter cabinet wizards (grid operator rules), and final circuit installation (outlets, switches, lights, cable lengths, voltage drops).
- **3D Routing**: Grid-based 3D routing of wires, cables, and tubes through ducts, cable trays, passages, and wall penetrations; duct fill-level calculation, bundle diameters, frozen routes, and wire-processing machine exports (Komax, Schleuniger, Rittal Wire Terminal).

### 7.7 Workshop Assistants
- **Wiring Assistant**: Touch-friendly checklist workspace (`--wiring` / `#wiring`) highlighting the next wire in 3D with source/target, length, cross-section, and ferrule/end-treatment, tracking `Wired` / `Problem` status and CSV export.
- **Mounting Assistant**: Touch-friendly checklist in mounting order with 3D highlighting and `Mounted` / `Problem` tracking.

### 7.8 Electrical Calculations & Inspection
- **Sizing & Protection**: Current-carrying capacity behind protective devices (fuse links, MCBs, MCCBs), conductor sizing, voltage drop, time-current characteristic bands, let-through energy, short-circuit current/withstand, selectivity, load/diversity/phase-balance, EMC cable checks, and ISO 13849-1 safety performance level.
- **Inspection & Test Report (IEC 60364-6 / DIN VDE 0100-600)**: Origin/visual inspection checklists, circuit limits & test measurements populated from the schematic, digital signature, Excel export, and mobile/tablet entry via the project server web UI.

### 7.9 Circuit & Fluid Simulation
- **Interactive Solver**: Live electrical circuit and fluid-power (pressure/flow) simulation with push buttons, switches, relays, contactors, lamps, motors (start-up), protective device tripping, and mechanical motions/position switches.
- **PLC Execution**: Built-in Structured Text (ST) compiler/runtime wired to schematic I/O points with watch table.
- **Probes, Timing & Scenarios**: Pointer voltage/current/pressure probes, multi-channel timing diagram (SVG/PDF export), and automated test scenarios evaluated by the project check.

### 7.10 Lighting Calculation
- **Photometric Engine**: Direct + radiosity indirect illuminance calculation on working planes and room surfaces (ceilings, walls, floors) using EULUMDAT / IES luminaire distributions, furniture/task-area occlusion, UGR glare rating, emergency lighting (escape routes, open areas, high-risk areas), daylight factor, sun/sky at a moment, window blinds, and full-year daylight autonomy (8760-hour EPW weather + Perez sky + 145-patch dome).
- **2D/3D Lighting Workspace**: Iso-lux bands, isolines, luminaire field auto-arrangement, room reports (PDF/SVG), and STF / IFC 2x3 export.

### 7.11 Wire Harnesses, Fluid Power & Process Engineering
- **Harnesses**: Wire-to-harness assignment, 3D topology, bundle diameters, protections/fixings, end treatment, KBL (VDA 4964) export, JSON/3D harness interface, and nailboard drawings.
- **Fluid Power & Electro-Fluid**: Hydraulic/pneumatic hoses & pipes, media, hose configurations, fluid netlists, valve terminals, and synchronized links between solenoid coils/position switches and fluid actuators.
- **Process (P&ID) & Pre-Planning**: PCT loops, P&ID instruments, pre-planning segments/planned devices, power budgets, automatic schematic page generation, and single-line ↔ multi-line synchronization.

### 7.12 Revisions, Compare, Review & Change Management
- **Revisions & Release Workflow**: Page snapshots, revision styles, automatic change markers, page locking, and approval workflow.
- **Checkpoints & Compare**: Project baselines, structural/property diffing, and selective merge/take-over.
- **Review Layer**: Comments, redline/greenline markup, PDF annotation import, and change requests (CSV/JSON) merged lock-free.

### 7.13 Parts Management & Data Portal
- **Parts Database**: Function templates, connection points, mounting holes, 2D/3D geometry, variants, lifecycle status, and bundled manufacturer catalogs.
- **Imports**: CSV/JSON, BMEcat (ETIM / eCl@ss), EPLAN XML & `.edz` (7-Zip), SolidCraft `.sc`, STEP, IGES, Parasolid, JT, and IFC.
- **Parts Server & Data Portal**: Faceted search, part history, and one-click download into projects.

### 7.14 Output, Data Exchange & Enterprise Integration
- **2D/3D Exports**: PDF, SVG, HTML, DXF, DWG, glTF, STEP, IGES, IFC, JT, Parasolid XT, SolidCraft.
- **Program Importers**: Elektroplanung (`.epr`), EPLAN export (`.epj`), DXF/DWG as schematic pages, KiCad netlists/boards/libraries, FreeCAD macros.
- **Enterprise Connectors**: Neutral integration layer for ERP/PDM/PLM/ECAD/MCAD with configurable import schemes (`format_lang` column conversions), dry-run diff previews, foreign-key tracking, and native **Autodesk Vault** client (browse, checkout/check-in, upload, item links).

### 7.15 Internationalization
- **App UI**: 20 languages switched live at runtime; every user-facing string passes through `openecraft-i18n`.
- **Project Texts**: Multi-language project dictionary, automatic text collection, CSV round-trip for translators, and per-language PDF export.

---

## 8. Extensibility, CLI, MCP & AI Assistant

### 8.1 Unified Plugin API (`openecraft-api`)
Every built-in feature and third-party extension registers into `Registry` / `Plugins`:
- **Extension Kinds**: `Command` (`CtxSpec` with typed `params`), `Check`, `Report` / `report_source` / `report_step` (with declared `Area` read sets for query caching), `Exporter` (with `Charset` sanitization & export profiles), `Importer`, `Merger` (with foreign-key matching), `Prompt`, `RibbonButton`, and `LetterScheme`.
- **External Plugins**: Out-of-process JSON plugins loaded from folders (`plugin.json`) or `OPENECRAFT_PLUGINS`.

### 8.2 Headless Automation & AI
- **CLI & MCP**: `openecraft-cli` exposes all plugin commands + session tools (`open_project`, `save_project`, `undo`, `redo`, `batch`, `run_code`, `run_script`, `check_files`) on the command line and over MCP JSON-RPC.
- **In-App AI Assistant**: Chat pane with *Ask* (read-only) and *Agent* (write with per-tool *Allow* / *Always allow* / *Skip* approval) modes, context chips (current page, selection, check messages), and *Restore* checkpoints.

---

## 9. Persistence & Storage Formats

- **`.oec`**: Single-file JSON project.
- **`.oecproj` (Split Folder Layout 22)**: Git-friendly canonical JSON (one property per line, defaults omitted):
  - `manifest` + `project.json`
  - `pages/<id>.json` + `pages/<id>.graphics.json` (heavy graphics separated from engineering data)
  - `data/` (parts by manufacturer prefix, cables/harnesses grouped 16 per file or split >64 KB)
  - `library/general/<kind>/<stem>.json` (with hash-chained item revision history in `history/`)
  - `revisions/` (hash-addressed page/project snapshots)
  - `journal/` (append-only JSONL operation log)
  - `.cache/open-<key>.bin` (BLAKE3-stamped binary open cache for sub-second startup) & `.cache/parts-index.json`
- **`.oecz`**: Packed ZIP archive (version 16) with optional embedded PDF and 3D models.
- **Share Links**: Compressed project payload encoded in URL `#project=...` (zero server upload).

---

## 10. UI Shell, Workspaces & Multi-Window Architecture

Defined declaratively in `openecraft-shell`:
- **Ribbon & Quick Access**: File Backstage + Tabs (*Home*, *Insert*, *Edit*, *View*, *Devices*, *Connections*, *Project data*, *Tools*, *Master data*, *Plugins*, *Help*) + Context Tabs (*Layout space*, *Wiring*, *Lighting*) + Command Search (`Ctrl+Shift+P` / `F3`) + Status Bar Command Line (`Ctrl+Shift+K`).
- **8 Built-in Workspaces**: `Schematic`, `Panel`, `Wiring`, `Mounting`, `Review`, `Preplanning`, `Simulation`, `Lighting` (plus user-saved custom workspaces).
- **Dockable & Multi-Monitor Panes**: `egui_tiles` docking with edge auto-hide tabs, floating tool windows, secondary synchronized `PageView` panes, and detached OS viewports (`pane_windows`) remembering per-monitor layouts.
- **Custom Input**: Fully remappable keyboard shortcuts, mouse buttons/modifiers, and trackpad/touchscreen pinch-pan gestures.
