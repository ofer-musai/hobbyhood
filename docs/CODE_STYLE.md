# Code Style

## Server Code Style

These rules apply to all code under `server/`.

- Follow **Controller -> Service -> Repository -> Database**. Controllers must not inject or use `CommunityDbContext`, execute EF Core queries, mutate tracked entities, or manage database transactions directly.
- Controllers handle HTTP concerns: request binding, model validation, authorization attributes, rate limits, cookies, headers, and status codes. Delegate business rules and application operations to services.
- Services own domain validation, permissions, and business workflows. Access application data through repository interfaces; use ASP.NET Core Identity services for password checks and security-stamp updates.
- Repositories own EF Core queries, persistence, and database transactions. Do not move HTTP concerns into services or repositories.
- Add a concise XML summary above each controller explaining its responsibility.
- Preserve existing routes, response shapes, authorization, rate limits, and transactional behavior when refactoring layers. Add targeted regression checks and run the server build and relevant checks.

## Client Code Style

These rules are required for all contributors and coding assistants working anywhere under `client/`, including every subfolder. Reviewers must reject new violations.

### React Components

- Do not store JSX elements, fragments, or mapped JSX lists in local variables such as `const details = (...)`. Render them directly or extract a named component.
- Declare every React component as a named, PascalCase arrow function at module scope: `const GroupCard = (...) => { ... }`. Do not use function declarations or function expressions for components. Ordinary non-component utilities may remain function declarations.
- Do not use local render helpers such as `const renderItem = (...) => (...)`. Extract a named arrow-function component at module scope and render it with JSX. A component arrow function is allowed; a variable holding an already-created JSX element is not.
- Keep at most three components per file. Split larger component collections into focused files under their domain folder, such as `components/groups/`. Keep route entry points in `pages/`; move supporting UI out of page files instead of inventing routes for it. Never define components inside another component.
- Define component props in a named type or interface outside the component, such as `type PanelRailButtonProps = { ... }`. Do not put object, intersection, or utility types directly in parameter annotations. Define compositions as named aliases instead.
- Keep the entire component declaration signature on one line: `const PanelRailButton = ({ label, title, Icon, onClick, expanded, panelId }: PanelRailButtonProps) => {`. If it exceeds the print width, accept `props: ComponentProps` and destructure inside the function body rather than wrapping the signature.
- Do not choose between JSX trees with a ternary. Extract the branches into named components and select them with `if` and early returns.
- Keep common wrappers in one component rather than duplicating layout, event handlers, or accessibility behavior. Add a small content selector component when needed.
- Scalar ternaries for labels, props, styles, and numeric values are allowed. Inline `.map()` callbacks and `condition && <Component />` are allowed when rendered directly, not assigned to variables.
- Preserve behavior, accessibility, responsive layouts, and existing component APIs during extraction. Give extracted components explicit, narrowly scoped prop types.

```tsx
const GroupCardContent = ({ group, compact }: ContentProps) => {
    if (compact) {
        return <CompactGroupContent group={group} />
    }

    return <GroupContent group={group} />
}

export default GroupCardContent
```

### Formatting And Checks

Use the client Prettier configuration: four-space indentation, single quotes, no semicolons, and a 120-column print width. Do not manually compress JSX. Prettier wraps long signatures; ESLint requires using a shorter `props` parameter when a signature cannot fit on one line.

VS Code uses Prettier for format-on-save and ESLint for fixable code issues. Install the workspace's recommended extensions. ESLint requires arrow-function components, named props types, single-line signatures, and at most three components per file. It also reports prohibited JSX variables, render helpers, nested components, and JSX ternaries; these structural changes must be fixed manually.

Run these commands from the repository root before submitting client changes:

```sh
npm --prefix client run format:check
npm --prefix client run lint
npm --prefix client test
npm --prefix client run test:style
npm --prefix client run build
```
