# Codex workflows

Short, honest notes on how Rene Turcios uses ChatGPT and Codex in his day to day build work. This is a working setup, not a course. Everything here is drawn from how the projects in his GitHub org actually get built.

## The loop

1. Plan in chat. The shape of a feature, the tradeoffs, and the acceptance checks get talked through in ChatGPT first, in plain language.
2. Build with Codex in the repo. Implementation passes run inside the real codebase, with the repo's own instructions file setting the conventions.
3. Verify by reading the diff and running the tests. Nothing counts as done until the test suite or a live check at the destination says so.
4. Ship small. One focused change at a time, committed with a message that says what changed and why.

## What this looks like in practice

- Xod, his desktop agent app, is built this way: planned in chat, implemented with AI assistance in the repo, and released through a gated pipeline where the built artifact has to cold launch clean before it counts as shipped.
- A fleet of small, single purpose tools lives under his GitHub org and on npm. Each one exists because a repeated manual check got turned into a tool: reading CI results, checking pull request readiness, verifying published packages. The tools get used on his own work first.
- Building in public is part of the workflow. Progress, receipts, and verified numbers get posted; claims that cannot be checked do not get posted.

## Instructions files

Repos carry an instructions file (AGENTS.md style) so any AI session in the repo starts from the same rules. The shape that works:

```md
# How we work in this repo

- Read the existing code before writing new code, and match its style.
- Run the full test suite before calling anything done.
- Keep changes small and reversible.
- Write commit messages that say what changed and why.
- Never invent a number, a test result, or a citation.
```

## What is not here

No prompts pack, no growth hacks, and no claims about productivity multipliers. The workflow is ordinary on purpose: plan, build, verify, ship, and keep the receipts.
