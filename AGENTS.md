# Agent guidelines

- Follow [CONTRIBUTING.md](./CONTRIBUTING.md) for workspace-wide style, testing, and commit
  conventions. Check for more specific instructions in the directories being changed.
- Inspect existing code and preserve public behavior and unrelated work. Keep changes focused,
  use existing patterns, and update directly affected documentation and tests.
- Keep package-specific dependencies, tests, and scripts in their package.
- Run the relevant checks from [CONTRIBUTING.md](./CONTRIBUTING.md). Report any checks that
  could not be run or failures that remain.
- Do not suppress type or lint errors as a shortcut; address their cause.
- Do not add `Co-authored-by` trailers to commit messages.
- Place tests under `tests/`, next to `source/`, mirroring it: `source/foo/bar.ts` is tested in
  `tests/foo/bar.test.ts`. Add cases to the existing test file instead of creating redundant ones.
