# MUSTAFA AI QUANTITY SURVEYOR

An engineering quantity-takeoff workspace by **Mustafa Nasser Halim**. This repository is being built in verified phases; it is not yet a complete enterprise construction-management platform.

## Current release

The initial foundation includes:

- Arabic RTL and English LTR interface, responsive layouts, and dark/light themes.
- Project register with a project switcher.
- Auditable local quantity records for concrete volume, wall area, and theoretical reinforcement weight.
- Explicit gross, deduction, net, waste, and final quantity steps.
- A preliminary BOQ view derived from saved quantity records; rates and amounts are intentionally not fabricated.
- Browser-local persistence. Data is not synchronized to a server and is not a substitute for backups.
- JSON backup export and restore for browser-local workspace data.
- Project and quantity-record deletion controls.

Reinforcement weight uses the theoretical approximation `diameter² / 162` kg/m. The calculation requires total bar length in metres and diameter in millimetres. Confirm against approved product specifications and project rules before use.

## Run locally

```sh
cd frontend
npm install
npm run dev
```

## Validate

```sh
cd frontend
npm test
npm run build
npm run lint
```

## Scope and limitations

This is the foundation release only. Server authentication, shared databases, file uploads, drawing/CAD/BIM processing, AI extraction, pricing, procurement, inventory, progress, payment certificates, and server backup/restore have not been implemented. JSON backup restore is a manual local tool, not a substitute for managed backups. Do not use this release as a source of approved quantities or commercial pricing without engineering review.
