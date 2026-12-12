# KisanBol work plan

## Split

The work splits along the system's three natural seams, so each person owns a whole running piece and the only shared surface is the API contract.

| | Anjum | Hassan | Wilayat |
| --- | --- | --- | --- |
| Area | Core backend | Voice agent + integration lead | Buyer app + ops panel |
| Code | `apps/api`, `packages/shared` | `apps/voice` | `apps/buyer`, `apps/ops` |
| Branch | `anjum/backend` | `hassan/voice-agent` | `wilayat/apps` |
| Also | DB, CI, deployment of the API | Runs the voice models locally on his machine; model benchmarks (STT, TTS, LLM, telephony), call cost tracking; merges PRs, owns root config and docs | UI in Urdu + English, field-agent pages |
| Depends on | — | Anjum's `/internal/agent/*` endpoints | Anjum's `/v1/*` endpoints |

Milestone-by-milestone tasks are in [TECH_SPEC.md §8](TECH_SPEC.md#8-milestones); each member's checklist is in `docs/team/<name>.md`.

**Unblocking rule:** Anjum publishes the Zod schema for an endpoint in `packages/shared` *before* implementing it. Hassan and Wilayat build against the schema with a local mock until the real endpoint lands, so nobody waits.

## Git workflow

```
main ◀── PR ── anjum/backend
     ◀── PR ── hassan/voice-agent
     ◀── PR ── wilayat/apps
```

- `main` always runs. Only Hassan merges into it, after review.
- Each member works only on their branch. For a bigger task, branch off your own branch (`hassan/voice-agent-whatsapp`) and merge back into it.
- Open a PR to `main` at least once per milestone task; small PRs merge faster.
- Daily: `git fetch origin && git merge origin/main` on your branch.
- `.github/CODEOWNERS` makes GitHub request review from the owner of any file a PR touches.

### First-time setup

Hassan (once, on the main laptop):
```bash
gh repo create kisanbol --private --source . --push   # or create on github.com and: git remote add origin <url>
git push -u origin main anjum/backend hassan/voice-agent wilayat/apps
```
Then add Anjum and Wilayat as collaborators, put their GitHub usernames in `.github/CODEOWNERS`, and protect `main` (require a PR + 1 review).

Anjum / Wilayat:
```bash
git clone <repo-url> kisanbol && cd kisanbol
git switch anjum/backend      # or: git switch wilayat/apps
```

## Weekly rhythm

- Monday: 20-minute sync — what merged, contract changes needed, blockers.
- Contract change needed? Open a PR on `packages/shared` early and tag the consumer.
- End of each milestone: demo the end-to-end flow on `main`.
