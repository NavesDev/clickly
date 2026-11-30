## Summary

<!-- What changes for the user, and why. One or two sentences. -->

## Changes

<!-- The main changes, one per line. -->
-

## How to test

<!-- Steps to see it working: in the UI against the mock core (npm run dev), in Clickly Test, or both. -->
1.

## Screenshots

<!-- For UI changes: before and after. Delete this section otherwise. -->

## Checklist

- [ ] The title is a Conventional Commit (`feat:`, `fix:`, `docs:`...) written for users: it becomes a line in the release notes
- [ ] `npm test` and `npm run typecheck` pass in `ui/`
- [ ] `tests\run.ahk` passes (when `src/` or `setup/` changed)
- [ ] New commands are in `messages.ts`, `Bridge.ahk`, `State` **and** the mock core
- [ ] UI text is in both `en.json` and `pt-BR.json`
- [ ] Docs updated (`docs/specification.md`, `docs/architecture.md`, README) when behavior changed

<!--
Base branch: `test`. A pull request into `test` can be squash-merged.
Promoting `test` to `main` is the "chore: promote test to main" pull request, which writes its own description; merge it with "Create a merge commit".
-->
