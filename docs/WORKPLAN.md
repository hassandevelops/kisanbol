# KisanBol work plan

## Split

The work splits along the system's three natural seams, so each person owns a whole running piece and the only shared surface is the API contract.

| | Hassan | Anjum | Wilayat |
| --- | --- | --- | --- |
| Area | Core backend + integration lead | Voice agent | Buyer app + ops panel |
| Code | `apps/api`, `packages/shared` | `apps/voice` | `apps/buyer`, `apps/ops` |
| Branch | `hassan/backend` | `anjum/voice-agent` | `wilayat/apps` |
| Also | Merges PRs, owns root config, CI, deployment, DB | Vendor benchmarks (STT, TTS, LLM, telephony), call cost tracking | UI in Urdu + English, field-agent pages |
| Depends on | — | Hassan's `/internal/agent/*` endpoints | Hassan's `/v1/*` endpoints |

Milestone-by-milestone tasks are in [TECH_SPEC.md §8](TECH_SPEC.md#8-milestones); each member's checklist is in `docs/team/<name>.md`.

**Unblocking rule:** Hassan publishes the Zod schema for an endpoint in `packages/shared` *before* implementing it. Anjum and Wilayat build against the schema with a local mock until the real endpoint lands, so nobody waits.

## Git workflow

```
main ◀── PR ── hassan/backend
     ◀── PR ── anjum/voice-agent
     ◀── PR ── wilayat/apps
```

- `main` always runs. Only Hassan merges into it, after review.
- Each member works only on their branch. For a bigger task, branch off your own branch (`anjum/voice-agent-whatsapp`) and merge back into it.
- Open a PR to `main` at least once per milestone task; small PRs merge faster.
- Daily: `git fetch origin && git merge origin/main` on your branch.
- `.github/CODEOWNERS` makes GitHub request review from the owner of any file a PR touches.

### First-time setup

Hassan (once, on the main laptop):
```bash
gh repo create kisanbol --private --source . --push   # or create on github.com and: git remote add origin <url>
git push -u origin main hassan/backend anjum/voice-agent wilayat/apps
```
Then add Anjum and Wilayat as collaborators, put their GitHub usernames in `.github/CODEOWNERS`, and protect `main` (require a PR + 1 review).

Anjum / Wilayat:
```bash
git clone <repo-url> kisanbol && cd kisanbol
git switch anjum/voice-agent      # or: git switch wilayat/apps
```

## Weekly rhythm

- Monday: 20-minute sync — what merged, contract changes needed, blockers.
- Contract change needed? Open a PR on `packages/shared` early and tag the consumer.
- End of each milestone: demo the end-to-end flow on `main`.
