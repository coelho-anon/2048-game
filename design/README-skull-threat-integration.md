# Skull Threat Integration

This branch applies the three original skull identities directly to the live Impact Edition rivalry alerts.

## Live identities
- **WAR-BORN** — grouped rival threats, aged bone, scorched steel and ember eyes.
- **NULL SAINT** — Top 10 alert, chrome cybernetic shell and cyan optical core.
- **THE SOVEREIGN** — Top 3 and Top 1 alerts, aged gold, crown silhouette and engraved details.

## Runtime approach
- Three standalone SVG assets in `assets/skulls/`; no image library or runtime dependency.
- Existing ranking thresholds and alert timing remain unchanged.
- SVG assets are requested when the rivalry overlay is first created and reused by the browser cache.
- Short event-triggered reveal animations use opacity and transforms; there is no continuous JavaScript animation loop.
- SVG artwork stays static between alerts; the only motion is the brief event-triggered reveal. Reduced-motion preferences disable that reveal.
- Existing hacker-rain and ranking behavior remain untouched.

## Review checklist
- [ ] Confirm each identity at its actual ranking threshold.
- [ ] Check desktop and narrow mobile layouts.
- [ ] Check that the first alert loads all three SVGs and subsequent alerts reuse cache.
- [ ] Confirm reduced-motion behavior.
- [ ] Compare mobile frame pacing with the previous branch.

## Quick visual review
Open the game preview with one of these query parameters, then choose windowed mode:
- `?skullPreview=group` — WAR-BORN
- `?skullPreview=top10` — NULL SAINT
- `?skullPreview=top3` — THE SOVEREIGN / podium
- `?skullPreview=top1` — THE SOVEREIGN / throne

Without the query parameter, gameplay is unchanged. The preview only invokes the existing alert renderer after the player starts a run.
