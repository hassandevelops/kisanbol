# KisanBol work plan

## Split

The work splits by risk. Hassan owns everything the app cannot run without (the core). Anjum owns backend features the app survives without (modules). Wilayat owns the screens, which hold no business logic. A mistake in Anjum's or Wilayat's area can break a feature, never the core flow: onboard → list → order → pay.

| | Hassan | Anjum | Wilayat |
| --- | --- | --- | --- |
| Area | Core (complex, sensitive) + lead | Backend modules (non-critical) | Buyer app + ops panel |
| Code | `apps/voice`, `apps/api/prisma`, `apps/api/src/core`, `packages/shared` | `apps/api/src/modules` | `apps/buyer`, `apps/ops` |
| Branch | `hassan/core` | `anjum/backend` | `wilayat/apps` |
| What | Voice agent on local models; DB schema; auth; farmer identity + CNIC encryption; listings; orders + state machine + jobs; payments, ledger, payouts, disputes; agent endpoints; CI, deployment, merges PRs | Catalogue browse + farmer page endpoints; crops/grades seed; mandi prices + suggested price; ratings; delivery booking (manual + Bykea); collection points; ops + field endpoints (calling core services); metrics queries | Buyer screens; ops panel + field-agent pages; Urdu + English |
| Depends on | — | Hassan's core services and schema | Hassan's and Anjum's `/v1/*` endpoints |

Milestone-by-milestone tasks are in [TECH_SPEC.md §8](TECH_SPEC.md#8-milestones); each member's checklist is in `docs/team/<name>.md`.

**Unblocking rule:** the endpoint's owner adds its Zod schema to `packages/shared` *before* implementing it (Anjum via a small PR that Hassan merges quickly). Consumers build against the schema with a local mock until the real endpoint lands, so nobody waits.

## Git workflow

```
main ◀── PR ── hassan/core
     ◀── PR ── anjum/backend
     ◀── PR ── wilayat/apps
```

- `main` always runs. Only Hassan merges into it, after review. Hassan reviews every PR that touches money, auth or CNIC code extra carefully; for core PRs Hassan writes, Anjum reads along as a second pair of eyes.
- Each member works only on their branch. For a bigger task, branch off your own branch (`hassan/core-payouts`) and merge back into it.
- Open a PR to `main` at least once per milestone task; small PRs merge faster.
- Daily: `git fetch origin && git merge origin/main` on your branch.
- `.github/CODEOWNERS` makes GitHub request review from the owner of any file a PR touches.

### First-time setup

Hassan (once, on the main laptop):
```bash
gh repo create kisanbol --private --source . --push   # or create on github.com and: git remote add origin <url>
git push -u origin main hassan/core anjum/backend wilayat/apps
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
