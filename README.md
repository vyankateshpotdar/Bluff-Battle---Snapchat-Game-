# Bluff Battle — The Midnight Market

<p align="center">
  <img src="./Midnight%20Market%20Bluff%20Battle%202.png" alt="Bluff Battle — The Midnight Market key art showing three red-and-gold cups and a glowing gold token" width="360" />
</p>

> *Follow the gold. Beat the table.*

**Bluff Battle** is a fast-paced 5-round cup-shuffle skill game built as a **Snapchat Web Lens** (`@snap/web-lens-api`). Every UTC day gives all players the same deterministic shuffle sequence so friends can compare scores on Snapchat's native leaderboard, alongside an unranked **Practice Table** mode.

---

## Gameplay Preview

<p align="center">
  <video src="./bluff_battle_gameplay_9s.mp4" controls muted playsinline width="360">
    Your browser does not support embedded video.
    <a href="./bluff_battle_gameplay_9s.mp4">Watch the 9-second gameplay preview</a>.
  </video>
</p>

- **Cover Art:** [`Midnight Market Bluff Battle 2.png`](./Midnight%20Market%20Bluff%20Battle%202.png)
- **Gameplay Video (9s):** [`bluff_battle_gameplay_9s.mp4`](./bluff_battle_gameplay_9s.mp4)

---

## How It Plays

1. **Watch:** At the start of each round, one of three cups lifts to reveal the gold token.
2. **Track:** Follow the cup through the dealer's shuffle. Each round gets faster and adds another swap (`3 + round` shuffles, with shuffle delay tightening from `370ms` down to `190ms`).
3. **Pick:** Tap the cup hiding the gold token.
4. **Survive & Score:** You have **5 rounds** and **3 chances** (misses). A miss reveals the correct cup and resets your streak without erasing your earned points.

### Scoring

Each correct pick awards:
- **Base:** `100` points
- **Speed Bonus:** Up to `120` points (`max(0, 120 - floor(elapsed_ms / 90))`)
- **Streak Bonus:** `+20` per consecutive hit after the first, capped at `+80`

---

## Modes & Features

- **Daily Challenge:** Uses a deterministic UTC daily seed (`dayNumber(date) ^ 0x4B1D`) so every player gets the exact same 5-round sequence each day. Saves your daily best locally via `window.snapchat.storage` and submits scores to Snapchat's native leaderboard.
- **Practice Table:** Generates a fresh random sequence for unranked warm-ups without affecting your daily best or submitting to the leaderboard.
- **Procedural Audio:** Synthesized Web Audio API music and sound effects (`tap`, `peek`, `shuffle`, `correct`, `wrong`, `finish`) with independent Music (`♫`) and SFX (`✳`) toggles.

---

## Project Structure

```text
.
├── README.md
├── Midnight Market Bluff Battle 2.png   # Key art / emblem
├── bluff_battle_gameplay_9s.mp4         # 9-second gameplay preview
├── design/
│   └── game-brief.md                    # Redesign brief & council review
├── dist/
│   ├── index.html                       # Game shell & screens (Home, Play, Results)
│   ├── styles.css                       # Midnight Market styling & cup animations
│   ├── main.js                          # Game loop, seeded RNG, scoring, audio & Snap SDK
│   └── snap-api.js                      # Bundled Snap Web Lens API
├── package.json                         # @snap/web-lens-api dependency
├── package-lock.json
└── web-lens-v1.zip ... web-lens-v4.zip  # Packaged Lens builds
```

---

## Design Notes

See [`design/game-brief.md`](./design/game-brief.md) for the full game-design motivation, mechanics breakdown, and council review.
