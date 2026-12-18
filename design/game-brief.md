# Bluff Battle — redesign brief

> “redesign game using game-dev skill”

## Motivation

**Players:** Snap friends who want a quick skill test between Snaps, and score chasers who replay a fair daily puzzle. **Main drive:** Social Influence & Relatedness (5); supporting drive: Development & Accomplishment (2). **Fun:** Challenge with a little Fellowship and satisfying Sensation. **Dynamics:** Everyone gets the same daily cup path, players learn to follow the dealer's hands, then compare their score on Snapchat's native leaderboard. **Mechanics:** Five increasingly quick rounds, three misses allowed, a capped speed bonus, a readable streak bonus, and one daily score board. Practice stays random and unranked. No purchase, countdown pressure, or lost best score. At a daily match end, submit the score to Snapchat; offer a results-screen tap to open its native board. The SDK returns no player rows, so custom global rankings and nation flags are not available to the Lens. **First minute:** Start the daily run, watch one cup lift, track the gold token through the first shuffle, choose a cup, learn from the reveal, and finish a short skill run. **Audit:** curiosity starts the first tap; mastery and social comparison sustain play. Losing a round costs one miss, not the run's whole score. A replay never deletes a personal best. Audio is original synthesis, optional, and starts after a tap.

| Mechanic | Drive and hat | Guardrail |
|---|---|---|
| Shared daily seed and native score board | Social (5), neutral | No fabricated player rows, rankings, or country flags |
| Five-round difficulty ramp and streak | Accomplishment (2), white | Best streak is feedback, not a daily login obligation |
| Gold token, cup motion, short musical cues | Sensation, depends on hardware | All sound is optional; visuals communicate every result |
| Three misses and continued scoring | Challenge, white | A miss teaches; it never erases the run's earned score |

## Core loop and first build

In each round, watch the gold token appear under one of three cups, follow the shuffled cups, and tap the cup holding the token. A correct pick adds points and a streak; a miss spends one of three chances and reveals the correct cup. The five-round daily sequence is identical for every player that UTC day; the shuffle count rises each round. Finish all five rounds or use all three chances. The local daily best persists, and only daily runs submit a score to Snapchat. Practice uses a fresh sequence and never submits.

Build order: (1) playable five-round loop and misses; (2) increasing shuffle pace and scoring feedback; (3) daily/Practice selection and saved best; (4) results and native leaderboard; (5) audio controls and portrait layout. Keep the existing Web Lens SDK integration and same Easy Lens conversation. No real-time matchmaking, chat, cosmetics, purchases, or new assets in this pass.

## Council Review

Five lenses were run inline because the session cannot run the skill's five reviewers in parallel.

- **Agrees:** The old three single-pick rounds can end with two empty rounds and a low score. A five-round run with two extra misses gives players time to learn and recover. Daily comparability is the social hook; the built-in leaderboard is the only ranking source.
- **Clashes:** More rounds add time, while shorter play is part of the Snap use case. Keep five fast rounds; do not add a second game mode or unlock ladder in this redesign.
- **Blind spots:** The shared UTC sequence must be deterministic on every device, including after the app backgrounds. The local progress read must finish before writing a save.
- **Verdict:** Replace the brittle three-guess match with a five-round skill run and three-miss buffer. Preserve daily score comparison and practice, remove the isolated three-card result as the only sense of progression, and reserve the Snapchat control zones around all actions.
- **First build:** The round state machine and safe-area play/results screens, followed by a run-through in portrait preview.
