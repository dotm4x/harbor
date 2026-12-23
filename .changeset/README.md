# Changesets

Harbor uses [Changesets](https://github.com/changesets/changesets) for release notes and the
version in the root `package.json`. The internal workspace packages are ignored; every changeset
targets `harbor`, so there is one version and one `CHANGELOG.md` for the whole release.

Add a changeset for every user-facing change with `pnpm changeset`, and read
[Releasing](../CONTRIBUTING.md#releases) for the release steps.
