# Mesh Classification Reference

This document describes how meshes are classified in `components/three/product-3d-viewer.tsx`.

## Main print area meshes

Meshes in `MAIN_PRINT_AREA_NAMES` are treated as the **main label/print area**:

- `cgab1-10mlv3002`
- `cgab1-10mlv3.002`
- `plane002`
- `plane`
- `plane001`
- `cylinder003`
- `cylinder`
- `cube002`
- `cylinder001`
- `cylinder004`

### Additional main print-area hints

A mesh can also be considered a main print candidate if the name includes:

- print hints: `label`, `print`, `decal`, `target`, `uv`
- surface hints: `plane`, `cylinder`

---

## Cap print-surface meshes (top label surface)

Meshes in `CAP_PRINT_SURFACE_NAMES` are treated as **cap print surfaces**:

- `circle001`
- `circle.001`
- `circle 001`
- `circle`

### Additional cap print-surface heuristic

A mesh is treated as cap print-surface when:

- name is cap-like: contains `cap`, `lid`, `cover`, or `top`
- **and** also contains one of:
  - print hints (`label`, `print`, `decal`, `target`, `uv`)
  - `plane`, `circle`, or `disc`

---

## Top cap body meshes

A mesh is treated as **top cap (cap body geometry)** in `isCapMesh(...)` when its name is exactly one of:

- `cap`
- `cap-top`
- `cap_top`
- `captop`
- `top cap`
- `topcap`
- `lid`
- `lid-top`
- `cover`
- `top`
- `top-mesh`
- `top_mesh`

### Additional top-cap heuristics

Also treated as top cap if:

- name contains `cap`
- or name contains `top` (unless it also contains `body` or `bottle`)

### Exclusions

A mesh is **not** treated as top cap if it is:

- in `MAIN_PRINT_AREA_NAMES`
- or classified by `isCapPrintSurfaceMesh(...)`

---

## Notes

- Main label target selection is finalized by `resolveMainLabelMesh(...)` using explicit override + scoring heuristics.
- Cap label target selection uses first match from `isCapPrintSurfaceMesh(...)`.
- Cap body target selection uses first match from `isCapMesh(...)`.
