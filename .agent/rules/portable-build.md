# LeoWire Portable Windows Build Rule

When building a portable Windows release of LeoWire:

1. **Output Directory:** Every revision must create its own subfolder `Portable/v<revision>/` inside `Portable/` (for example `Portable/v1.0.0/`).
2. **Naming Convention:** Always name the executable `LeoWire_v<revision>_<yyyymmdd>.exe` inside `Portable/v<revision>/`, using the local date (`YYYYMMDD`) and the revision from `package.json` `version` (or `--rev <rev>` / `LEOWIRE_REV`).
3. **Zero Admin / Plug-and-Play:** Always build with `requestedExecutionLevel: "asInvoker"` under `build.win` in `package.json` and the `portable` target so the executable runs standalone with no UAC/admin prompts or external dependencies.
4. **Command:** Use `npm run build:portable` (which runs `scripts/build-portable.mjs`).
