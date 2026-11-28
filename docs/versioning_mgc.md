# Versions, branches and releases

After the concept of Jonas Frey of 2026-11-28 (diploma workspace,
`04_Entwicklung/Konzept/versionierung_und_sourcecode/`). The same holds for
MicroMatic Server.

## Version: SemVer, MAJOR.MINOR.PATCH

- **MAJOR** for a change of an interface that breaks what depends on it
  (for MicroMatic Server: its HTTP API; for MicroMatic: settings, data or files
  others rely on).
- **MINOR** for new functions that keep the old ones working.
- **PATCH** for bug fixes that keep the interface.
- Until 1.0.0 the numbers are 0.y.z: the application is in its first development.

A version is an annotated git tag without a leading `v`, as in the drawing:
`git tag -a 0.3.0 -m "MicroMatic 0.3.0 …"`. The window About shows
`git describe --tags`: `0.2.0` on the tagged commit, `0.2.0-3-g4548d3c` three
commits after it, `-dirty` when files are changed and not committed
(`about.module.js`).

## Branches

- `main` stays runnable.
- One branch per task, not per version: `git switch -c feature/<name>`, commit,
  push the branch, open a pull request, merge, delete the branch.
- MicroMatic is a fork: a pull request has to go to `jonasfrey/MicroMatic`, not
  to the original (`https://github.com/jonasfrey/MicroMatic/compare/main...feature/<name>?expand=1`).

## Release

Tag the merged state on `main` and make a GitHub release from the tag. A user
test runs a released version; its protocol names the version and the commit.

## Tags set afterwards (2026-11-28)

| tag | commit | tested |
| --- | --- | --- |
| 0.1.0 | 628ebf4 | user test 1, 2026-11-19, then commit 52bc4cc |
| 0.2.0 | efae802 | user test 2, 2026-11-26, then commit 0713511 |

The tested commits were rewritten when the data server left the history
(2026-11-28); the files are the same apart from `dataserver/`.
