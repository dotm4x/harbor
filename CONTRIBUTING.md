# Contributing

These guidelines apply across the workspace. Follow any additional guidance in the directory or
package you are changing.

## Setup and checks

Use Node.js 22 and the pnpm version specified in [package.json](./package.json). Install workspace
dependencies with `pnpm install`.

Before submitting changes, run the workspace quality checks:

```sh
pnpm format:check
pnpm lint
pnpm typecheck
```

Run the relevant project's tests and build when its code or configuration changes. Use
`pnpm --filter <project-name> <script>` and check that project's `package.json` for the available
scripts. Add or update tests for behavior changes and cover relevant edge cases.

`pnpm format` formats the workspace and `pnpm lint:fix` applies available Oxlint fixes. Review automated changes before
submitting them. To check specific files, pass paths to `pnpm format:files <paths>` and
`pnpm lint:files <paths>`.

## Code style

- Write clear, descriptive names. Use PascalCase for types, camelCase for variables, functions,
  methods, and properties. Name a type for what it is, such as `ToolOptions`, with no prefix; only
  generic parameters take a `T`, such as `TValue`. Do not prefix interface names with `I`.
- Prefer natural boolean names such as `active`, `visible`, and `enabled` over redundant
  prefixes such as `is`, `has`, `can`, or `should`.
- Prefer immutable values and `readonly` properties where practical. Declare class member
  accessibility and field types explicitly, and specify return types at module boundaries.
- Prefix private class fields, including constructor parameter properties, with `_` followed by
  camelCase; for example, `_handler`. Private methods remain camelCase without the prefix.
- Keep modules cohesive: declare dependencies where they are used, import only what you need,
  use type-only imports where appropriate, and avoid circular dependencies.
- Preserve type safety: avoid `any`, unsafe assertions, non-null assertions, and unhandled
  promises. Handle errors explicitly and throw `Error` objects.
- Keep APIs predictable and changes focused. Prefer simple functions or composition over
  abstractions and inheritance that do not provide a clear benefit.
- Document public behavior, parameters, return values, and relevant edge cases. Keep comments
  useful and avoid duplicating inherited documentation.

[.oxlintrc.json](./.oxlintrc.json) is the authoritative source for lint rules and
[.prettierrc.json](./.prettierrc.json) for formatting. Prettier owns token-level formatting;
Oxlint enforces structure and quality, and its stylistic rules only manage blank lines, so the
two tools never format the same text. Do not add lint rules that duplicate Prettier. Omit
optional semicolons in JavaScript and TypeScript; Prettier retains them where needed for correct
parsing. `TODO` and `FIXME` comments are reported as warnings, so use them deliberately.

## Code organization

The conventions below are enforced by Oxlint and applied with `pnpm lint:fix`. `.editorconfig`
mirrors the formatting settings for editors, and the checked-in VS Code settings format with
Prettier and apply Oxlint fixes on save.

### Imports and exports

Imports are sorted into groups separated by one blank line:

1. Node.js built-in modules
2. External packages
3. Internal modules: aliases declared by the project and workspace packages
4. Parent-directory imports (`../`)
5. Sibling and index imports (`./`)

Named imports and exports are sorted, type-only imports stay inline with value imports, and
re-export statements are sorted by module path. Side-effect imports keep their position.

### Class members

Classes declare members in this order, preserving declaration order within each group:

1. Index signatures and static blocks
2. Static fields
3. Instance fields
4. Constructors
5. Getters and setters
6. Static methods
7. Public methods
8. Protected methods
9. Private methods

Separate multi-line members with a blank line, but keep consecutive single-line fields compact.

### Interfaces, types, and objects

Interface and object type members list required members before optional members, preserving
declaration order within each group. Object literals keep their authored order because option
objects mirror the constructor or function they configure; only type declarations are reordered.

### Blank lines

Use a single blank line between logical sections: after a multi-line `if`, `for`, `while`,
`switch`, or `try` block, after a multi-line function declaration, and between multi-line class
members. Do not stack blank lines; Prettier keeps at most one. Single-line guard clauses stay next
to the statement they protect.

## Workspace layout

Keep dependencies and scripts in the project that uses them, and do not commit generated output,
dependencies, or secrets.

Workspace projects follow the same layout: TypeScript sources live under `source/`, tests under
`tests/` in the same tree as the sources they cover, and each project owns its type-check and build configuration
next to its `package.json`. In a package that emits, use `.js` extensions in relative imports so
the emitted ESM resolves at runtime. In one that runs its sources as they are, import the file by
its real name, `.ts` or `.tsx`.

## Releases

Releases use [Changesets](https://github.com/changesets/changesets) and follow the same path as
changes: everything starts on `develop` and reaches `main` through a pull request.

1. A change that people who use Harbor will notice needs a changeset. Run `pnpm changeset`, select
   `harbor` (the internal workspace packages are ignored), choose the bump, and commit the generated
   file with the change.
2. To release, run `pnpm release:version` on `develop`. It sets the next version in the root
   `package.json`, updates [CHANGELOG.md](./CHANGELOG.md), and removes the released changeset files.
   Commit and push the result.
3. Open a pull request from `develop` to `main` and merge it once the checks pass.

The merge runs [release.yml](./.github/workflows/release.yml). When `v<version>` has no release
yet, it runs the quality checks, builds, tags the commit, and creates the GitHub release from the
changelog. Turn it on with the repository variable `RELEASE_ENABLED` set to `true`. Run the
workflow again by hand if it fails halfway; work already done is left as it is.
`pnpm release:github` creates the release by hand and needs `gh` signed in with write access.

Deploying a Worker is separate from a release: each user deploys Harbor to their own Cloudflare
account. The optional [deploy.yml](./.github/workflows/deploy.yml) workflow runs by hand with the
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets in a fork.

Stable releases (`1.0.0` and later) follow semantic versioning. To enter prerelease mode
(`x.y.z-alpha.n`), run `pnpm changeset pre enter alpha`, and leave it with
`pnpm changeset pre exit`.

## Writing changesets

A changeset is the release note of one change. Write it for the person using Harbor, not for the
maintainers.

- **`patch`**: a fix. Something worked as the documentation says it should, and now it does.
- **`minor`**: anything new or changed while the version is `0.x`, including breaking changes.
  Start a breaking change with `**Breaking:**` and say what to use instead.
- **`major`**: only after `1.0.0`, for a breaking change.

Write one to three sentences in the present tense describing what the user can now do or what
behaves differently. Describe the outcome, not the code: no file names, internal functions, or
"refactored". One change per changeset. Changes that do not reach users, such as tests, CI, or
internal refactors, need no changeset.

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/) messages, for example
`feat: add input validation` or `fix: handle empty input`. The pre-commit hook formats and lints
staged files, without the lint rules that need type information (CI runs those), and the commit-message hook checks the message with Commitlint. Keep each commit
focused on one logical change; do not combine unrelated changes in the same commit.
