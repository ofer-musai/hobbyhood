---
description: 'Use when creating, editing, reviewing, or refactoring client code and React components. Enforces named components and early-return rendering.'
applyTo: 'client/**'
---

# Client Code Style

Follow [the client code style guide](../../docs/CODE_STYLE.md) for every change under `client/` and its subfolders.

- Declare all React components as named, PascalCase arrow functions at module scope. Use `const Component = (...) => { ... }` and `export default Component` for default exports. Non-component utilities may use function declarations.
- Extract JSX-valued variables and render helpers into named, module-scope arrow-function components. Keep at most three components per file; move supporting UI into focused domain component files and keep route entry points in `pages/`.
- Use named props types or interfaces outside component signatures. Do not annotate parameters with inline object, intersection, or utility types.
- Keep component signatures on one line within the 120-column Prettier width. Accept `props: ComponentProps` and destructure inside the body when a destructured signature is too long.
- Use `if` with early returns instead of ternaries between JSX trees. Keep shared wrappers separate when needed.
- Keep scalar ternaries and direct inline list rendering when appropriate.
- Preserve behavior and accessibility. Run Prettier, ESLint, and the client build before submitting changes.
