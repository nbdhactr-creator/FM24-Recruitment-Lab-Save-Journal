# Squad Decision Centre 1.0

Open **Squad**. The current world import is the basis of the decision centre; the historical squad/checkpoint screens and Data Hub remain available in a collapsed section. Recruitment's existing standard role model, percentiles, family weights, evidence bounds, budget filters, shortlist and signed-player review are unchanged.

## Quick workflow
1. Set your in-game appointment date for the selected club and season.
2. Open player rows. Record actual ownership (including loans), availability, a decision and a short reason. Automatic recommendations remain visible. No automatic sale is triggered by a low score. A permanent-loan suggestion requires useful depth, reliable role evidence and an option fee at or below the lower exported valuation (same currency); actual terms must be checked in FM.
3. Mark departures/loan ends and confirmed permanent stays or arrivals explicitly. A sale decision by itself does not remove the player. A loanee already in the squad who will stay permanently is counted only once. External confirmed arrivals use exact FM UID; unknown future player data is reported rather than invented.
4. See full current, temporarily available and projected depth. Recruitment has a Current/Projected selector and excludes confirmed projected arrivals from the market. Planning dates are notes, not time-based automatic roster changes. Projected scores use current recorded evidence, not future ability.
5. Enter a quick match summary or paste one structured JSON match record. Optional player rows record observed minutes, rating, goals, assists, role/position changes and extra counts. Missing metrics stay missing; metric totals display their own coverage. Roles are match notes, not statistically isolated role intervals.
6. Capture an appointment baseline only if the current export really is from that in-game date and later exports cover the same competition and scope. Raw cumulative minutes/goals/assists are differenced only for a unique UID still in the current club and a different import, with monotonic totals. Import deltas can still contain other-club/competition matches if the FM export scope is broad; do not add deltas to logged minutes.
7. Revisit decisions periodically. Review suggestions are heuristics, not a predictive football model or transfer instructions.

## Storage
The new optional `save.squadDecisions` object is scoped by club, league and season within each save. Player records use unique FM UIDs. It is persisted through existing save storage, with explicit failure handling, and is included in the existing save metadata backup/restore. It does not change import rows, old checkpoint data, the shortlist or Supabase configuration. No automatic cross-season carryover; re-evaluate new-season decisions. Ambiguous/fallback identities cannot be saved as durable player records. Read-only club previews cannot write decisions.

## Match JSON
Example (team-only, optional player rows use exact FM UID):
```json
{"date":"2027-01-05","opponent":"Hull City","competition":"EFL Cup","venue":"Home","goalsFor":2,"goalsAgainst":0,"xg":2.41,"xga":0.90,"notes":"Howson at RB; Bijol at HB; Okafor switched from DLF to LW when Joseph came on.","players":[]}
```
Player row keys: uid, minutes, rating, goals, assists, role, shots, shotsOnTarget, keyPasses, xg, xa, passesAttempted, passesCompleted, crossesAttempted, crossesCompleted, tacklesAttempted, tacklesWon, headersAttempted, headersWon, dribbles. Counts, not percentages. Unknowns are omitted or null. Only players with unique UIDs in the currently imported squad can be logged. Same match identity (date/opponent/competition/venue) prompts replacement. There is no automatic screenshot or FM match-file import, no offer calculator, and no automatic transfer execution.

## Verification
Run `node tests/moneyball-focus.test.cjs` and `node tests/squad-decisions.test.cjs`. Existing 17 focus regression tests and new 18 squad tests pass in a JavaScript harness. Main inline script and modules parse; simulated rendering smoke tests cover the current squad and missing data. Real browser/mobile UI, live local IndexedDB and Supabase round-trip, actual full-world data, and real-save outcomes need user-side verification. The original custom-build head before this upgrade was cfebb353b52bbb55305b223704da3fb760303392. The staging branch retains the upgrade history.
