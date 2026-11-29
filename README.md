# 🐎 Cavalaria — Cavalry Chess

**Current version: 1.17** — 7-language switcher (EN / PT / ES / ZH / JA / FR / KO) in the header, on every screen; choice saved in the browser.

**A free browser chess variant where every piece is a cavalryman: a knight fused with a pawn, fighting over river terrain in real cavalry formations.**

The piece art is Henrique's own PNGs: the outline version for white pieces, the solid black version for black pieces — a classic knight with a pawn riding diagonally on the back of its neck. The white background was made transparent (`tools/process_pieces.py`: flood-fill from the edges, so enclosed white — the outline piece's fill — stays opaque) and the PNGs are embedded in `index.html` as data URIs (`PIECE_W` / `PIECE_B`), because the GitHub push path is text-only and corrupts binary files. The artwork sources live as base64 text (`tools/src-white.jpg.b64`, `tools/src-black.jpg.b64`); re-run `python3 tools/process_pieces.py` to regenerate the pieces and re-embed them. `piece.svg` is the retired hand-drawn symbol, kept for reference only.

Play it right now — no sign-up, no download, no cost. PC, mobile, and (probably not) your calculator.

## The game

Every piece on the board is the same: a **Cavalaria**. No kings, no queens, no castling, no promotion. Sixteen riders a side, arranged the way real cavalry rode.

### The piece — knight + pawn

Each Cavalaria moves **both** ways:

- **As a pawn:** 1 square forward; 2 squares forward on its first move (if the path is clear); captures 1 square diagonally forward.
- **As a knight:** 2 squares in one direction and 1 to the side, jumping over pieces, landing on an empty square or capturing an enemy.

### Board size

A **Board size** toggle sits above the play buttons and applies to **all modes** and all ways to play (room, Play Anyone, bot, local). Joining a room uses the host's board.

- **8 × 8 — Classic:** 16 pieces a side, river on ranks 4–5.
- **12 × 12 — Grand:** 28 pieces a side in four ranks, river on ranks 6–7 (files a–l).

### The river

With the river on, ranks 4–5 (8×8) or 6–7 (12×12) hold a band of water — one river square per file:

```
8x8  rank 5: _ _ . . . . _ _
     rank 4: . . _ _ _ _ . .

12x12 rank 7: ~ ~ ~ . . . . . . ~ ~ ~
      rank 6: . . . ~ ~ ~ ~ ~ ~ . . .
```

- **Only pieces already in the water are slowed by it.** The river affects a piece only while it stands on a river square. On dry land a piece jumps with full, regular Ls. No move of any kind may cross the river in a single turn — not a pawn step, not a first-move double-step, not a diagonal capture (even to kill), and not a rook or bishop slide. A move is blocked only when its destination lands on the **opposite side of the water** from where the piece stands: from the near side that means past the water in its file; from the far side it means back across to the near side — completely across the river to the other side. The path does not matter: a jump that stays on the same side of the water is fine even if it passes over a river square. A piece already past the water in its own file moves freely on its own side — and being past the river is judged file by file, against the water square in the piece's own file, so a piece can be past the water while still standing in the river's band. The river works on the way back as well. Backward jumps are full 2 + 1 — except a backward jump from past the water that would land back across it, which shrinks to a mini L — a single diagonal step backward into the water — so a piece that wants to come back steps into the water first, just as a forward jump blocked by the river shrinks to a mini L into the water. The rules look at the actual water squares, not just the ranks, because the river curves: the water square in a file can sit on either rank.
- **On dry land**, each jump is judged on where it lands. If the full L lands on a river square, it stays a full L (stepping into the water). If it would land across the water, it is blocked; a (2 + 1) in either direction may instead shrink to a **mini L** — a single diagonal step (1 + 1) into the water, when that square is water. The (1 + 2) has no mini L. A dry piece gets no free (1 + 1) diagonal steps: those steps belong to the river.
- **In the water** (standing on a river square), you can only step **out** with a single diagonal step — a piece in the water never does a full L, front or back, so you can never leap out of the river to the opposite bank. But a forward diagonal step is forbidden when it crosses the river's **bend**: the two squares it steps between are both river squares, so the step would jump over the water instead of landing in it.
- **Pawn moves obey the same rule:** a pawn step or diagonal capture that would land across the water is blocked (unless the pawn is already in the water, stepping out); a double-step that lands across the water is blocked, even on the first move; and a diagonal capture across the river's bend is banned, even to kill.
- **Slides stop at the water:** an empowered rook or bishop slide ends on the first river square it meets — entering the river is always the last square of that piece's turn. A slide cannot step across the water either, so a bishop can no longer slip diagonally *between* two staggered river squares (that gap is closed), and a piece past the river cannot slide back across to the near side.
- A pawn leaving a river square still steps 1 forward or captures 1 diagonally, but it can't double-step out of the river.
- **Look:** the river is drawn as one flowing illustrated river over the board (a smooth curve through the river squares, grass and sand banks, grass tufts on the water's edge, seaweed and ripples in the water) — it crosses square edges and meanders into neighbouring squares, while the rules still use the squares underneath. The tufts, weed and ripples are placed unevenly from the game's seed, so no two stretches of bank look alike. Selection, last-move and empowered outlines are drawn in the same overlay so they stay visible above the water.

### The formations — 16 pieces a side (8×8) in three ranks, 28 a side (12×12) in four

**Roman** — a solid block, 8 + 6 + 2 (from the player's side, nearest rank first):

```
. . . X X . . .
X . X X X X . X
X X X X X X X X
```

**Mongolian** — horns out wide, 6 + 6 + 4:

```
X X . . . . X X
X X X . . X X X
. X X X X X X .
```

On the 12×12 board the same two shapes grow a rank: Roman is 8 + 10 + 6 + 4, Mongolian is 8 + 8 + 8 + 4.

**Roman 12×12** (nearest rank at the bottom):

```
. . . . X X X X . . . .
. . . X X X X X X . . .
X . X X X X X X X X . X
. X . X X X X X X . X .
```

**Mongolian 12×12** (nearest rank at the bottom):

```
X X . . . . . . . . X X
X X X X . . . . X X X X
. X X X X . . X X X X .
. . X X X X X X X X . .
```

### The modes

| Mode | White | Black | River | Who starts |
|---|---|---|---|---|
| **1 — Choose Formations** | You pick: Roman or Mongolian | You pick: Roman or Mongolian | On (fixed) or off, you pick | White |
| **2 — Main: Mongol vs Roman** | Mongolian | Roman | On (fixed) or off, you pick | White |
| **3 — Random** | Randomly Roman or Mongolian | Randomly Roman or Mongolian | Always on, random shape | White |

**Random river, honestly random.** One river square per file, on rank 4 or 5 (8×8) or rank 6 or 7 (12×12) — so the river is always one connected band across the board, never two squares stacked in the same file (that would trap a pawn trying to step out of the river). Files may share a rank. Both the random formations and the random river come from a visible **seed**, so any setup can be reproduced and verified.

### Last unit standing gets stronger

When a side is down to its very last piece, its player picks an extra power for it: **♜ Rook** (slides along ranks and files) or **♝ Bishop** (slides along diagonals). It keeps its knight and pawn moves too. The choice is part of the game state, so it syncs to the other player in online games; the bot picks by counting enemies on shared ranks/files vs diagonals.

### Winning

- **Capture all of the other side's pieces.** There is no check and no checkmate — a piece under attack just dies if you don't save it.
- There is no promotion. But there **is en passant**: if an enemy piece jumps 2 squares forward on its first move and lands beside one of yours, you may capture it on your very next move by stepping diagonally onto the square it skipped. The chance expires after that one move — pass, play anything else, and it is gone. It also counts when the last piece makes that two-square jump with its rook power (a rook slide of exactly 2 forward on its first move). The capture obeys the river like any diagonal capture: it is banned across the river's bend, and a piece in the water may step out with it.
- **Pass.** If a side has no legal move, the turn simply passes to the other side. You can also pass on purpose with the ⏭ Pass button (only on your turn) — but if both sides pass in a row, it's a draw, so the game can never stall on passing. (A forced pass almost never happens: knight moves connect the whole board, so a side with pieces on the board always has a move — the forced-pass rule is kept as a guard and is covered by tests that verify no zero-move position ever appears in play.)

## How to play

| Button | What it does |
|---|---|
| **Create room** | Generates a 4-letter room code. Send it to a friend — they type it in and join. |
| **Join room** | Enter a friend's room code. |
| **Play anyone** | Matchmaking: you either wait in a lobby slot or join a stranger already waiting in one. |
| **Play the bot** | Solo vs a bot (Easy = random, Medium = greedy). |
| **Local 2-player** | Same screen, pass & play. |

A room link also works: open `https://<your-site>/?room=KQ7B` and the code is filled in for you.

## $0 architecture — how multiplayer is free

There is **no game server**. The whole game is one static file (`index.html`):

- **Hosting:** Cloudflare Pages (free tier) serves the static site.
- **Multiplayer:** peer-to-peer WebRTC via [PeerJS](https://peerjs.com/)'s free public broker (`0.peerjs.com`). Room codes are PeerJS peer IDs; moves travel directly between the two browsers. Nothing about your game is stored anywhere.
- **Sync that heals itself:** every move sends the full board state (not just the move), the other side acknowledges it, unacknowledged states are resent automatically, the joiner keeps asking for the board until it arrives, and both sides compare board fingerprints every few seconds — a lost message repairs itself instead of desyncing the game. Proven by `test/sync.test.js`, which runs two copies of the real page script over a fake network that drops messages, and counts only history the other side acknowledged.
- **Cost:** $0. No database, no backend to keep awake, no accounts.

Because the game is fully client-side, it also works offline for bot and local games (once loaded).

## Run it locally

```bash
# any static server works — the game is a single file
python3 -m http.server 8000
# open http://localhost:8000/
```

Tests (engine + sync + i18n, no browser needed):

```bash
node test/engine.test.js   # 98 checks: formations (8x8 + 12x12), both example boards, river, pawn/knight moves, empowerment, win, bot games
node test/sync.test.js     # 16 checks: two page copies over a fake network that drops messages (incl. a 12x12 game)
node test/i18n.test.js     # 47 checks: every key in all 7 languages, switching changes menu + in-game text, choice persists, navigator.language detection, reason translation
```

Languages: a `<select>` in the header (EN | PT | ES | ZH | JA | FR | KO), visible on the menu and in-game. Static text uses `data-i18n` attributes, dynamic strings go through `t()`; the choice is stored in `localStorage` under `lang`, else `navigator.language` is mapped to one of the 7, else English. Engine reason strings stay English in the synced game state and are translated at render time, so online play still syncs.

## Deploy to Cloudflare Pages ($0)

**Option A — dashboard (easiest, 2 minutes)**
1. Push this repo to GitHub.
2. Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git.
3. Pick this repo. Framework preset: **None**. Build command: *(empty)*. Output directory: `/` (the repo root — `index.html` is there).
4. Deploy. You get `https://cavalaria.pages.dev` free.

**Option B — CLI**
```bash
npm install -g wrangler
wrangler login
wrangler pages deploy . --project-name cavalaria
```

**Custom domain (optional):** Pages → Custom domains → add yours. Still free.

## Files

```
index.html            the whole game (engine + UI + multiplayer), single file
test/engine.test.js   engine unit tests (node)
test/sync.test.js     multiplayer sync tests over a fake dropping network (node)
test/i18n.test.js     7-language switcher tests (node, fake DOM)
README.md             this file
LICENSE               MIT
wrangler.toml         Cloudflare Pages notes (Pages needs no config)
```

## Versions

- **v1.17** — en passant is in. If an enemy piece jumps 2 squares forward on its first move and lands beside one of yours, you may capture it on your very next move by stepping diagonally onto the square it skipped — after that one move the chance is gone (a pass spends it too). It also counts when the last piece makes that two-square jump with its rook power: a rook slide of exactly 2 forward on its first move leaves the piece en passantable. The capture obeys the river like any diagonal capture (banned across the bend; a piece in the water may step out with it), and the bot values it as a capture. Rule 1 carries the rule and rule 2 drops "no en passant" in all 7 languages; engine 228/228.
- **v1.16** — the mini L now works backward too: a piece past the river whose backward (2 + 1) is blocked shrinks to a single diagonal step backward into the water, so a piece that wants to come back steps into the water first. The c7 position (seed 617898769) now offers the backward mini L to d6, while the full backward Ls to b5/d5 stay blocked. Same for every far-side piece (d8 gains e7, b7 gains c6, d5 gains c4/e4, c5 gains d4). The f8 position (seed 1615255331, curved river) is the same rule: backward mini L to e7, while the backward full L to g6 stays full because the river dips to g6 there — and on a straight river it would shrink to g7 instead. Rule 3 rewritten in all 7 languages; engine 199/199.
- **v1.15** — the far side is now judged per file, not by the whole river band: a piece past the water in its own file moves freely on its side, even if it still stands in the river's band. The b7 position (screenshot 8, same river as the d8 case) now moves forward (a9/c9/d8/b8) and can no longer jump back to a5/c5 in one round. This also reverses two v1.11 extrapolations — the c5 dry-zone piece and the d5 pawn captures are now free on their side too, since they are past the water in their files. Rule 3 rewritten in all 7 languages; engine 182/182.
- **v1.14** — the no-crossing rule is now symmetric: a piece already past the river moves freely on its own side, but it can never cross back to the near side in one turn — the river works on the way back too. The d8 position (seed 1675977937) now gets all six forward moves (9B/10C/9C/9D/10E/9F) and can no longer jump back to 6E in a single round. Same fix for the pawn and the slides, and for Black. Rule 3 rewritten in all 7 languages; engine 177/177.
- **v1.13** — a piece inside the water can only step out with a single diagonal step (the mini L), front or back — it never does a full L from inside the water. The a5 position (seed 3153760945) no longer offers the backward full Ls to b3 or to c4. Everything else is unchanged. Rule 3 rewritten in all 7 languages; engine 170/170.
- **v1.12** — the no-crossing rule is now judged per file: a move is blocked only when its destination lands past the water in its own file, so a jump that stays on the same side is a full L even if its path passes over a river square (the h2→g4 case, over the water at h4). The river's path no longer blocks anything; the on-water lateral Ls that land past the water in their file are now blocked too, and the bishop slide stops before the water in the next file. Rule 3 rewritten in all 7 languages; engine 169/169, incl. the h2 screenshot position.
- **v1.11** — the no-crossing rule now covers every move: a pawn step, a first-move double-step and a diagonal capture cannot cross the river in one turn (the double-step from e3 over the water at e4 was the case that proved it; a capture is blocked even to kill), and a forward rook/bishop slide cannot step onto the far side — the bishop's diagonal slip between staggered river squares is closed. Rule 3 rewritten in all 7 languages; engine 167/167, incl. the e3 screenshot position from seed 838240930.
- **v1.10** — the river rules rebuilt on one principle: the river affects a piece only while it is already in the water. On dry land a piece jumps with full, regular Ls and just cannot jump over the river — a forward L that lands in the water stays full, one that would land past the water is blocked (the 2 + 1 may shrink to a mini L into the water). No free 1 + 1 steps and no in-zone Ls for a dry piece. Rule 3 rewritten in all 7 languages; engine 158/158, incl. the k6 screenshot position from seed 2021622213.
- **v1.9.2** — the river rules now look at the actual water squares, not just the ranks (the river curves, so the water in a file can sit on either rank): from the bank, a forward L stays full when it lands in the water and only shrinks to a mini L when it would land on dry land past the water; a forward diagonal step across the river's bend (both squares it steps between are water) is forbidden. Backward jumps are always full 2 + 1 — retreat is never restricted. Rule 3 rewritten in all 7 languages; 12 new engine checks, incl. the two screenshot positions.
- **v1.9.1** — inside the river you can complete the L: from a river-zone square, the full 2 + 1 to another zone square is allowed (in practice the lateral Ls toward the zone's other rank); only stepping *out* of the river is a single diagonal step. Entry from the bank is unchanged (forward jumps still shrink to mini Ls). Rule 3 rewritten in all 7 languages; 3 new engine checks.
- **v1.9** — the river is a wall, not a speed bump: nothing jumps over it. On the bank, only the forward jumps shrink to a mini L (a single diagonal step into the water); sideways and backward jumps stay full. Inside the river's two ranks, every jump is a single diagonal step — including from dry squares, which used to let a piece leap straight over the water. A rook/bishop slide stops at the first river square it meets. (One gap remains on random rivers: a bishop can slip diagonally between two staggered river squares without touching water.) Rule 3 rewritten in all 7 languages; 22 new engine checks.
- **v1.8.2** — flipped river fixed (the curve was sorted by board file while its edge extensions assumed screen order, so flipping doubled the river back on itself into a loop — now sorted by display file, and decorations are seeded by board square so they don't jump when flipping); ⏭ Pass button — pass voluntarily on your turn, two passes in a row are a draw; Portuguese river strings say "Rio ativo" instead of "Rio ligado".
- **v1.8.1** — mode titles no longer show a literal `&nbsp;`: the translated strings now use a real non-breaking space (`\u00A0`), because the menu sets titles with `textContent`, which never parses HTML entities. A test pins it: no HTML entity may appear in any `data-i18n` string in any language.
- **v1.8** — 7-language switcher (EN/PT/ES/ZH/JA/FR/KO) at the top of the page, choice remembered, browser language auto-detected; formation cards show mini pictures of the real board.

## License

MIT — do what you want with it.
