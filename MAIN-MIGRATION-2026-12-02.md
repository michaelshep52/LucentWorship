# Main migration verification — December 2, 2026

Migration source: `forge/local-first-reliability-20261115`, implementation commit `be0d88a2b5972e46119bbf814bd79f2cfd77a7fd`. Fetched main was `76c8cc6633e6b657e612f33e7debcbfbbc45c939`, an ancestor with 29 implementation commits to migrate. Documentation/evidence updates follow the implementation commit.

## Checks rerun before migration

- `npm test`: 229 passed, none failed or skipped.
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run build`: passed; final offline shell verified, 19 files. Existing nonfatal bundle-size and browser-data freshness warnings remain.
- `npm run test:library`: 13 browser rehearsal checks passed in an isolated Chrome profile. Covered full service assembly, song/chord pairs, Scripture/Animation libraries, concurrent-edit refusal and recovery, failed-save retention/retry, responsive layouts, live ordered countdown/motion/song/Scripture cues, library export/restore, then refresh and presentation with the test server stopped. No external requests or browser errors. Details: [machine-readable evidence](evidence/library-browser-chromium.json).
- README and display-guide local links resolve; `git diff --check` passes.
- Changed tracked files scanned for private-key blocks, GitHub token formats and AWS access-key formats: no matches. Ignored installers/model files are not part of this migration. This limited scan is not a comprehensive security audit.

## Scope and limits

[README](README.md) now includes source launch, Mac package preparation, local Docker hub operation, phone control and direct monitor connection steps. [Display setup](DISPLAY-SETUP.md) explains extended screens, the matching pair/splitter option, an independent chord output, remembered two/three-display modes, receiver pairing, placement and recovery.

No backend/SQL changes or deployments were performed. No installer release was published. The running Mac app and its user library were left alone; native checks were not rerun during this documentation/migration task. Prior native rehearsal evidence remains linked in the README. Physical displays, casting, restart and current non-Apple-Silicon package operation remain separate unverified checks.
