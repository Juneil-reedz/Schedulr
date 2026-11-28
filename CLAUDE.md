# Notes for AI coding assistants

## Commits and pull requests

- Never add `Co-Authored-By: Claude ...`, `Claude-Session: ...` or any other line that credits Claude or Anthropic to a commit message. The owner does not want Claude listed as a contributor to this repository.
- Commit as the repository owner (`Juneil-reedz <Juneil-reedz@users.noreply.github.com>`), never as Claude.

## Website

- The website lives in `docs/` and is served by GitHub Pages from `main` (`/docs`). The build workflow ignores `docs/**`, so changes there don't rebuild the app.
- Keep `docs/privacy.html` in step with `PRIVACY.md`.
