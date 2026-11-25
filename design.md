---
name: neon-cat-neumorphic-design-system
source: extracted-from-code
character: "A quiet personal workspace with tactile neumorphic surfaces, compact information density, and a restrained teal action accent. The interface feels calm and practical across light, dark, sugar, and warm themes, while soft elevation keeps controls distinct without turning the page into decoration."
tokens: "Values live in src/design-system/feline, src/themes, and shared UI components. The application loads them through src/app/globals.css."
contrast: "Verified core pairs from the existing tokens: body 8.99:1 in light, 7.68:1 in dark, white on primary 6.59:1, and sugar body 13.95:1."
---

## Build mandate

You are a senior product designer. Every page should ship as a complete product surface inside the existing application shell. Give the user clear context, real product copy, a considered content hierarchy, and visible loading, empty, error, and recovery states where the feature needs them. Keep every element purposeful and avoid leaving a functional widget isolated in unused space.

## Character and direction

Use the existing soft neumorphic language as the defining visual move. Surfaces share the active theme background and become legible through paired light and dark shadows, modest borders, and compact rounded corners. Reserve teal for primary actions and meaningful focus, with the existing success, warning, and danger families used only for state and feedback.

Typography stays direct and readable. Use the existing system sans stack for interface content, the system monospace stack for technical values, and the signature font stack for its existing use. Motion should remain subtle and should communicate press, elevation, theme changes, or state transitions.

## Design guidelines

See the [project design guidelines](design-system/guidelines/index.md) for foundations, components, layout, and project rules.
