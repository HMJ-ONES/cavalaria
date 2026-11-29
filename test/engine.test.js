// Cavalaria engine tests — extracts the pure engine <script> from index.html
// and runs it in Node. No DOM needed.
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
// engine block is the one exporting via module.exports
const engineSrc = blocks.find(s => s.includes('module.exports'));
if (!engineSrc) { console.error('FAIL: engine script block not found'); process.exit(1); }

const sandbox = { module: { exports: {} }, console };
vm.createContext(sandbox);
vm.runInContext(engineSrc, sandbox);
const E = sandbox.module.exports;

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name + (extra ? ' — ' + extra : '')); }
}
function setOf(arr) { return new Set(arr); }
function sameSet(a, b) { const sa = setOf(a), sb = setOf(b); if (sa.size !== sb.size) return false; for (const x of sa) if (!sb.has(x)) return false; return true; }
function squaresOf(board, color) { const out = []; for (let i = 0; i < board.length; i++) if (board[i] && board[i].c === color) out.push(i); return out; }
function movesFrom(moves, from) { return moves.filter(m => m.from === from).map(m => m.to); }
function C(c, extra) { return Object.assign({ c, empowered: null, hasMoved: false }, extra || {}); }
function boardWith(list) { const b = new Array(64).fill(null); for (const [i, p] of list) b[i] = p; return b; }

console.log('Formations — exact squares (16 pieces a side):');
{
  // Roman, White: rank1 all (56-63), rank2 a,c,d,e,f,h, rank3 d,e
  const rw = [56,57,58,59,60,61,62,63,48,50,51,52,53,55,43,44];
  // Roman, Black (mirrored): rank8 all (0-7), rank7 a,c,d,e,f,h, rank6 d,e
  const rb = [0,1,2,3,4,5,6,7,8,10,11,12,13,15,19,20];
  // Mongolian, White: rank1 b-g, rank2 a,b,c,f,g,h, rank3 a,b,g,h
  const mw = [57,58,59,60,61,62,48,49,50,53,54,55,40,41,46,47];
  // Mongolian, Black: rank8 b-g, rank7 a,b,c,f,g,h, rank6 a,b,g,h
  const mb = [1,2,3,4,5,6,8,9,10,13,14,15,16,17,22,23];
  const sRR = E.genSetup('choose', 7, { whiteFormation: 'roman', blackFormation: 'roman', riverMode: 'off' });
  check('Roman/Roman: white on the exact Roman squares', sameSet(squaresOf(sRR.board, 'w'), rw));
  check('Roman/Roman: black on the exact Roman squares', sameSet(squaresOf(sRR.board, 'b'), rb));
  const sMM = E.genSetup('choose', 7, { whiteFormation: 'mongolian', blackFormation: 'mongolian', riverMode: 'off' });
  check('Mongolian/Mongolian: white on the exact Mongolian squares', sameSet(squaresOf(sMM.board, 'w'), mw));
  check('Mongolian/Mongolian: black on the exact Mongolian squares', sameSet(squaresOf(sMM.board, 'b'), mb));
  for (const s of [sRR, sMM]) {
    check('16 pieces a side', E.countPieces(s.board, 'w') === 16 && E.countPieces(s.board, 'b') === 16);
  }
}

console.log('The user\'s example board (White Roman, Black Mongolian, fixed river):');
{
  const s = E.genSetup('choose', 7, { whiteFormation: 'roman', blackFormation: 'mongolian', riverMode: 'fixed' });
  // Rows top->bottom as given: rank8 .XXXXXX. / rank7 XXX..XXX / rank6 XX....XX /
  // rank5 __....__ / rank4 ..____.. / rank3 ...XX... / rank2 X.XXXX.X / rank1 XXXXXXXX
  const expected = {};
  const put = (row, cols, color) => { for (const c of cols) expected[row * 8 + c] = color; };
  put(0, [1,2,3,4,5,6], 'b'); put(1, [0,1,2,5,6,7], 'b'); put(2, [0,1,6,7], 'b');
  put(5, [3,4], 'w'); put(6, [0,2,3,4,5,7], 'w'); put(7, [0,1,2,3,4,5,6,7], 'w');
  let ok = true;
  for (let i = 0; i < 64; i++) {
    const want = expected[i] || null;
    const got = s.board[i] ? s.board[i].c : null;
    if (want !== got) { ok = false; console.log('   square ' + i + ': want ' + want + ' got ' + got); }
  }
  check('example board pieces match exactly', ok);
  check('fixed river is ranks 5+4, a/b/g/h + c/d/e/f', JSON.stringify(s.river) === JSON.stringify([24,25,30,31,34,35,36,37]));
  check('White moves first in the example', s.turn === 'w');
}

console.log('Modes:');
{
  const main = E.genSetup('main', 7, { riverMode: 'fixed' });
  check('Main: White Mongolian, Black Roman', main.whiteFormation === 'mongolian' && main.blackFormation === 'roman');
  check('Main: river is the fixed river', JSON.stringify(main.river) === JSON.stringify(E.FIXED_RIVER));
  check('Main: Mongolian (White) moves first', main.turn === 'w');
  const mainOff = E.genSetup('main', 7, { riverMode: 'off' });
  check('Main with river off: no river squares', mainOff.river.length === 0);
  check('firstTurnFor: mongol vs roman -> w', E.firstTurnFor('mongolian', 'roman') === 'w');
  check('firstTurnFor: roman vs mongol -> w (White always first)', E.firstTurnFor('roman', 'mongolian') === 'w');
  check('firstTurnFor: same formation -> w', E.firstTurnFor('roman', 'roman') === 'w');
  check('firstTurnFor: same formation -> w', E.firstTurnFor('roman', 'roman') === 'w' && E.firstTurnFor('mongolian', 'mongolian') === 'w');
  const choose = E.genSetup('choose', 7, { whiteFormation: 'roman', blackFormation: 'mongolian', riverMode: 'off' });
  check('Choose: picks are honoured, river off', choose.whiteFormation === 'roman' && choose.blackFormation === 'mongolian' && choose.river.length === 0);
}

console.log('Fixed river:');
{
  check('FIXED_RIVER is exactly the example pattern', JSON.stringify(E.FIXED_RIVER) === JSON.stringify([24,25,30,31,34,35,36,37]));
  check('fixed river is connected', E.riverConnected(E.FIXED_RIVER));
  const perFile = {};
  for (const i of E.FIXED_RIVER) { perFile[i % 8] = (perFile[i % 8] || 0) + 1; }
  check('fixed river: exactly one square per file', Object.keys(perFile).length === 8 && Object.values(perFile).every(n => n === 1));
  check('fixed river: every square on rank 4 or 5', E.FIXED_RIVER.every(i => { const r = (i / 8) | 0; return r === 3 || r === 4; }));
}

console.log('Random mode:');
{
  let sawRomanW = false, sawMongolW = false, sawRomanB = false, sawMongolB = false, sawRiver5 = false, sawRiver4 = false;
  for (let s = 1; s <= 200; s++) {
    const g = E.genSetup('random', s);
    if (g.whiteFormation === 'roman') sawRomanW = true; else sawMongolW = true;
    if (g.blackFormation === 'roman') sawRomanB = true; else sawMongolB = true;
    if (g.river.length !== 8) throw new Error('seed ' + s + ': river has ' + g.river.length + ' squares');
    const perFile = {};
    for (const i of g.river) {
      perFile[i % 8] = (perFile[i % 8] || 0) + 1;
      const rank = 8 - ((i / 8) | 0);
      if (rank !== 4 && rank !== 5) throw new Error('seed ' + s + ': river square on rank ' + rank);
      if (rank === 4) sawRiver4 = true; else sawRiver5 = true;
    }
    if (Object.keys(perFile).length !== 8 || Object.values(perFile).some(n => n !== 1))
      throw new Error('seed ' + s + ': river is not exactly one square per file');
    if (!E.riverConnected(g.river)) throw new Error('seed ' + s + ': random river is not connected');
    if (E.countPieces(g.board, 'w') !== 16 || E.countPieces(g.board, 'b') !== 16)
      throw new Error('seed ' + s + ': piece counts wrong');
  }
  check('200 seeds: random river is always 8 squares, one per file, ranks 4/5, connected', true);
  check('random formations vary for White (saw Roman and Mongolian)', sawRomanW && sawMongolW);
  check('random formations vary for Black (saw Roman and Mongolian)', sawRomanB && sawMongolB);
  check('random river uses both ranks across seeds', sawRiver4 && sawRiver5);
  const a = JSON.stringify(E.genSetup('random', 42)), b = JSON.stringify(E.genSetup('random', 42));
  check('same seed reproduces identical random setup', a === b);
  const c = JSON.stringify(E.genSetup('random', 43));
  check('different seed gives a different setup', a !== c);
}

console.log('Pawn moves:');
{
  // White e2 (52), Black a8 (0): forward 1 + double + 6 knight moves
  const st = E.newGame('main', 1, { board: boardWith([[52, C('w')], [0, C('b')]]), river: [], turn: 'w' });
  const mv = movesFrom(E.legalMoves(st), 52);
  check('pawn+knight from e2: 8 moves (pawn 1, pawn 2, 6 knight)', mv.length === 8, 'got ' + mv.length + ': ' + mv.join(','));
  check('includes forward 1 (e3) and double (e4)', mv.includes(44) && mv.includes(36));
  check('no sideways pawn move', !mv.includes(51) && !mv.includes(53));
  // Blocked straight ahead: black on e3 (44) blocks pawn, knight still jumps
  const stB = E.newGame('main', 1, { board: boardWith([[52, C('w')], [44, C('b')]]), river: [], turn: 'w' });
  const mvB = movesFrom(E.legalMoves(stB), 52);
  check('pawn blocked straight ahead: no forward, no double, knight still jumps', !mvB.includes(44) && !mvB.includes(36) && mvB.length === 6, 'got ' + mvB.join(','));
  // Diagonal capture: black on d3 (43) is captured; straight blocked too
  const stC = E.newGame('main', 1, { board: boardWith([[52, C('w')], [43, C('b')], [44, C('b')]]), river: [], turn: 'w' });
  const mvC = movesFrom(E.legalMoves(stC), 52);
  check('diagonal pawn capture offered (d3)', mvC.includes(43));
  check('blocked pawn + capture: 7 moves (6 knight + 1 capture)', mvC.length === 7, 'got ' + mvC.length);
  // Double only on the first move: a moved pawn has no double
  const moved = E.pseudoMoves(boardWith([[44, C('w', { hasMoved: true })], [0, C('b')]]), [], 'w');
  const mvM = movesFrom(moved, 44);
  check('moved pawn: single forward yes, double no', mvM.includes(36) && !mvM.includes(28), 'got ' + mvM.join(','));
}

console.log('Knight moves + river:');
{
  // Centre d4 (35), no river: 8 knight + pawn 1 + pawn 2 = 10
  const st = E.newGame('main', 1, { board: boardWith([[35, C('w')], [0, C('b')]]), river: [], turn: 'w' });
  const mv = movesFrom(E.legalMoves(st), 35);
  check('knight in the open: 8 jumps + pawn 1 + pawn 2 = 10', mv.length === 10, 'got ' + mv.join(','));
  check('knight jumps include c6/b5/b3/c2/e2/f3/f5/e6', [18,20,25,29,41,45,50,52].every(x => mv.includes(x)));
  // Knight jumps over pieces: own pawn on d5 (27) blocks the pawn but not the jumps
  const stJ = E.newGame('main', 1, { board: boardWith([[35, C('w')], [27, C('w')], [0, C('b')]]), river: [], turn: 'w' });
  const mvJ = movesFrom(E.legalMoves(stJ), 35);
  check('knight jumps over a blocking own piece', mvJ.length === 8 && [18,20,25,29,41,45,50,52].every(x => mvJ.includes(x)), 'got ' + mvJ.join(','));
  // From a river square: only the 1+1 diagonal steps out (the mini L)
  // and the pawn step — a piece in the water never does a full L, front
  // or back (v1.13).
  const stR = E.newGame('main', 1, { board: boardWith([[35, C('w')], [0, C('b')]]), river: E.FIXED_RIVER, turn: 'w' });
  const mvR = movesFrom(E.legalMoves(stR), 35);
  check('knight from the river: 4 diagonals + pawn 1 = 5', mvR.length === 5, 'got ' + mvR.join(','));
  check('river knight diagonals are c5/e5/c3/e3', [26,28,42,44].every(x => mvR.includes(x)));
  check('river knight never does a full L from inside the water (b5/f5/b3/f3/c2/e2)', [25,29,41,45,50,52].every(x => !mvR.includes(x)));
  check('river knight has NO forward L that leaves the river', [18,20].every(x => !mvR.includes(x)));
  // Regression, Nov 27 2026 (screenshot 6, 8x8, seed 3153760945, Mongol vs
  // Romano, FIXED_RIVER): White on a5 (24, in the water), Black on c4
  // (34, in the water). The piece was offered the backward full Ls to b3
  // (41) and to c4 (34, capture) — from inside the water it may only do
  // the mini L. Expected: pawn step a6 (16) + diagonals b6 (17), b4 (33).
  const stA5 = E.newGame('main', 1, { board: boardWith([[24, C('w')], [34, C('b')], [0, C('b')]]), river: E.FIXED_RIVER, turn: 'w' });
  const mvA5 = movesFrom(E.legalMoves(stA5), 24);
  check('a5 in the water: only the mini Ls out (b6/b4) + pawn step (a6) = 3', mvA5.length === 3, 'got ' + mvA5.join(','));
  check('a5 never does a backward full L (b3) or a backward full-L capture (c4)', [41,34].every(x => !mvA5.includes(x)));
  check('no double-step out of the river', !mvR.includes(19));
  check('pawn still steps 1 forward out of the river', mvR.includes(27));
  // Entering the river is a normal move: b2 knight lands on river c4 (34)
  const stE = E.newGame('main', 1, { board: boardWith([[49, C('w')], [0, C('b')]]), river: E.FIXED_RIVER, turn: 'w' });
  const mvE = movesFrom(E.legalMoves(stE), 49);
  check('knight entering the river is a normal 2+1 jump (c4)', mvE.includes(34));
  // Pawn diagonal capture from the river still works
  const stP = E.newGame('main', 1, { board: boardWith([[35, C('w')], [26, C('b')], [0, C('b')]]), river: E.FIXED_RIVER, turn: 'w' });
  check('pawn captures diagonally out of the river (c5)', movesFrom(E.legalMoves(stP), 35).includes(26));
}

console.log('River blocks the way (v1.9 — nothing jumps over it):');
{
  // Bank, White on d3 (43, rank 3, one rank below the river zone rows 3-4):
  // forward Ls shrink to mini Ls (1+1 into the water); lateral and
  // backward Ls stay full 2+1.
  const stB = E.newGame('main', 1, { board: boardWith([[43, C('w')], [0, C('b')]]), river: E.FIXED_RIVER, turn: 'w' });
  const mvB = movesFrom(E.legalMoves(stB), 43);
  check('bank: forward Ls become mini Ls (c4/e4)', [34, 36].every(x => mvB.includes(x)), 'got ' + mvB.join(','));
  check('bank: forward 2+1 jumps over the river are gone (c5/e5)', [26, 28].every(x => !mvB.includes(x)));
  check('bank: lateral Ls stay full (b4/f4)', [33, 37].every(x => mvB.includes(x)));
  check('bank: backward Ls stay full (c1/e1, b2/f2)', [58, 60, 49, 53].every(x => mvB.includes(x)));
  check('bank: pawn step into the river is fine (d4), double-step over water to dry land is blocked (d5)', mvB.includes(35) && !mvB.includes(27));
  check('bank: 9 moves total (1 pawn + 2 mini + 2 lateral + 4 backward)', mvB.length === 9, 'got ' + mvB.join(','));
  // Bank, Black on d6 (19, rank 6, one rank above the zone): mirror image.
  const stK = E.newGame('main', 1, { board: boardWith([[19, C('b')], [63, C('w')]]), river: E.FIXED_RIVER, turn: 'b' });
  const mvK = movesFrom(E.legalMoves(stK), 19);
  check('bank (Black): forward Ls land on water, so they stay full (c4/e4)', [34, 36].every(x => mvK.includes(x)), 'got ' + mvK.join(','));
  check('bank (Black): no mini Ls when the full L lands in the water (c5/e5)', [26, 28].every(x => !mvK.includes(x)));
  check('bank (Black): lateral + backward Ls stay full', [25, 29, 2, 4, 9, 13].every(x => mvK.includes(x)));
  // Two ranks away the mini L does NOT apply: d2 (51) still jumps 2+1
  // into the river (c4/e4).
  const stF = E.newGame('main', 1, { board: boardWith([[51, C('w')], [0, C('b')]]), river: E.FIXED_RIVER, turn: 'w' });
  const mvF = movesFrom(E.legalMoves(stF), 51);
  check('two ranks away: full 2+1 jump into the river (c4/e4)', [34, 36].every(x => mvF.includes(x)));
  // Dry square past the water in its own file (c5, 26 — not a river
  // square, but north of the water at c4): it is already on the far side,
  // so it moves freely on its side — pawn step/double and forward Ls are
  // offered, and the backward Ls that would land back across the water
  // (a4/a3/e3) are blocked. Only the backward L into the water (e4) stays.
  // (This reverses the v1.11 dry-zone verdict: that was written for a
  // piece still on the near side; a piece past the water is free.)
  const stD = E.newGame('main', 1, { board: boardWith([[26, C('w')], [0, C('b')]]), river: E.FIXED_RIVER, turn: 'w' });
  const mvD = movesFrom(E.legalMoves(stD), 26);
  check('past the water in its file: pawn step/double + forward Ls offered (8 moves)', mvD.length === 8 && [18, 10, 9, 11, 16, 20, 36, 35].every(x => mvD.includes(x)), 'got ' + mvD.join(','));
  check('past the water in its file: backward Ls back across the water are blocked (a4/a3/e3)', [32, 41, 43].every(x => !mvD.includes(x)));
  check('past the water in its file: backward L into the water stays (e4)', mvD.includes(36));
  check('past the water in its file: backward mini L into the water is offered (d4)', mvD.includes(35));
  check('past the water in its file: a dry piece gets no free 1+1 diagonal steps (b6/d6/b4)', [17, 19, 33].every(x => !mvD.includes(x)));
  // Slides stop at the water: empowered rook on d2 (51) slides up the file
  // to d3, then d4 (river) is the last square — never d5+.
  const stR = E.newGame('main', 1, { board: boardWith([[51, C('w', { empowered: 'R' })], [0, C('b')]]), river: E.FIXED_RIVER, turn: 'w' });
  const mvR = movesFrom(E.legalMoves(stR), 51);
  check('rook slide stops at the first river square (d4)', mvR.includes(43) && mvR.includes(35), 'got ' + mvR.join(','));
  check('rook slide never passes the river (no d5/d6/d7/d8)', [27, 19, 11, 3].every(x => !mvR.includes(x)));
  check('rook slide along the rank is unaffected (a2..h2)', [48, 49, 50, 52, 53, 54, 55].every(x => mvR.includes(x)));
  // A slide may still capture ON the river square, then stops.
  const stRC = E.newGame('main', 1, { board: boardWith([[51, C('w', { empowered: 'R' })], [35, C('b')], [0, C('b')]]), river: E.FIXED_RIVER, turn: 'w' });
  const mvRC = movesFrom(E.legalMoves(stRC), 51);
  check('rook slide captures on the river square (d4) and stops', mvRC.includes(35) && !mvRC.includes(27));
  // Bishop diagonal stops at the water: b2 (49) -> c3, then d4 (river).
  const stBi = E.newGame('main', 1, { board: boardWith([[49, C('w', { empowered: 'B' })], [0, C('b')]]), river: E.FIXED_RIVER, turn: 'w' });
  const mvBi = movesFrom(E.legalMoves(stBi), 49);
  check('bishop slide stops at the first river square (d4)', mvBi.includes(42) && mvBi.includes(35) && !mvBi.includes(28) && !mvBi.includes(21));
  // Black rook from the far side: d7 (11) slides down to d6, d5, then d4.
  const stBR = E.newGame('main', 1, { board: boardWith([[11, C('b', { empowered: 'R' })], [63, C('w')]]), river: E.FIXED_RIVER, turn: 'b' });
  const mvBR = movesFrom(E.legalMoves(stBR), 11);
  check('rook slide from the far side stops at the river (d4)', [19, 27, 35].every(x => mvBR.includes(x)) && [43, 51, 59].every(x => !mvBR.includes(x)));
  // Pawn capture + mini L to the same square is listed once.
  const stDu = E.newGame('main', 1, { board: boardWith([[43, C('w')], [34, C('b')], [0, C('b')]]), river: E.FIXED_RIVER, turn: 'w' });
  const mvDu = movesFrom(E.legalMoves(stDu), 43);
  check('pawn capture and mini L to the same square are one move', mvDu.filter(x => x === 34).length === 1 && mvDu.length === 9, 'got ' + mvDu.join(','));
  // 12x12 bank: White on f7 (89, row 7, one rank below the zone rows 5-6).
  const st12 = E.newGame('main', 1, { board: boardWith([[89, C('w')], [0, C('b')]]), river: E.FIXED_RIVER_12, turn: 'w', size: 12 });
  const mv12 = movesFrom(E.legalMoves(st12), 89);
  check('12x12 bank: forward Ls become mini Ls (76/78)', [76, 78].every(x => mv12.includes(x)), 'got ' + mv12.join(','));
  check('12x12 bank: forward 2+1 jumps over the river are gone (64/66)', [64, 66].every(x => !mv12.includes(x)));
  check('12x12 bank: lateral Ls stay full (75/79)', [75, 79].every(x => mv12.includes(x)));
  // Regression, Nov 27 2026 (screenshot 1): White on b3 (41). The river
  // curves, so the water in file a sits on rank 5 (a5) while the water in
  // file c sits on rank 4 (c4). The left forward L lands on water (a5),
  // so it stays a full L; the right one would land on dry c5, so it
  // shrinks to the mini L (c4). The old row-based rule shrank both.
  const stB3 = E.newGame('main', 1, { board: boardWith([[41, C('w')], [0, C('b')]]), river: E.FIXED_RIVER, turn: 'w' });
  const mvB3 = movesFrom(E.legalMoves(stB3), 41);
  check('curved river, bank b3: left forward L stays full (a5)', mvB3.includes(24), 'got ' + mvB3.join(','));
  check('curved river, bank b3: no left mini L (a4)', !mvB3.includes(32));
  check('curved river, bank b3: right forward L shrinks to mini L (c4)', mvB3.includes(34) && !mvB3.includes(26));
  check('curved river, bank b3: 8 moves total', mvB3.length === 8, 'got ' + mvB3.join(','));
  // Regression, Nov 27 2026 (screenshot 2): White on g4 (38), a dry square
  // inside the zone. The forward diagonal to f5 crosses the river's bend
  // (f4 and g5 are both water), so it is forbidden; the forward diagonal
  // to h5 (water) is fine, the pawn step to g5 is fine, and the backward
  // Ls are regular full Ls (retreat is never restricted).
  const stG4 = E.newGame('main', 1, { board: boardWith([[38, C('w', { hasMoved: true })], [0, C('b')]]), river: E.FIXED_RIVER, turn: 'w' });
  const mvG4 = movesFrom(E.legalMoves(stG4), 38);
  check('curved river, g4: no free 1+1 steps for a dry piece (f5/f3/h3)', [29, 45, 47].every(x => !mvG4.includes(x)), 'got ' + mvG4.join(','));
  check('curved river, g4: blocked forward L shrinks to a mini L into the water (h5)', mvG4.includes(31));
  check('curved river, g4: blocked forward L with a dry mini L is just gone (f5)', !mvG4.includes(29));
  check('curved river, g4: no in-zone L for a dry piece (e5)', !mvG4.includes(28));
  check('curved river, g4: pawn step forward is fine (g5)', mvG4.includes(30));
  check('curved river, g4: backward Ls are regular (f2/h2/e3)', [53, 55, 44].every(x => mvG4.includes(x)));
  check('curved river, g4: no forward L leaves the river (f6/h6)', [21, 23].every(x => !mvG4.includes(x)));
  check('curved river, g4: 5 moves total', mvG4.length === 5, 'got ' + mvG4.join(','));
  // Regression, Nov 27 2026 (screenshot 3, 12x12 Random, seed 2021622213):
  // White on k6 (82), a DRY square inside the zone — the river at file k
  // sits on rank 7 (k7), so k6 is not in the water. The river is
  // a7 b7 c7 d6 e6 f6 g6 h7 i6 j6 k7 l7. A dry piece gets no free 1+1 steps
  // (so no j5/l5) and no in-zone L (so no i7, whose (1+2) path runs over
  // the water at j6/i6). Backward Ls are regular; the blocked forward L
  // to l8 shrinks to a mini L into the water at l7.
  const K6_RIVER = [60, 61, 62, 67, 70, 71, 75, 76, 77, 78, 80, 81];
  const stK6 = E.newGame('main', 1, { board: boardWith([[82, C('w', { hasMoved: true })], [0, C('b')]]), river: K6_RIVER, turn: 'w', size: 12 });
  const mvK6 = movesFrom(E.legalMoves(stK6), 82);
  check('dry zone k6: no free 1+1 steps (j5/l5)', [93, 95].every(x => !mvK6.includes(x)), 'got ' + mvK6.join(','));
  check('dry zone k6: no in-zone L over the water (i7)', !mvK6.includes(68));
  check('dry zone k6: blocked forward L shrinks to a mini L into the water (l7)', mvK6.includes(71));
  check('dry zone k6: blocked forward L with a dry mini L is just gone (j7)', !mvK6.includes(69));
  check('dry zone k6: backward Ls are regular (j4/l4/i5)', [105, 107, 92].every(x => mvK6.includes(x)));
  check('dry zone k6: pawn step into the water is fine (k7)', mvK6.includes(70));
  check('dry zone k6: 5 moves total', mvK6.length === 5, 'got ' + mvK6.join(','));
  // Regression, Nov 27 2026 (screenshot 4, 8x8 Random, seed 838240930):
  // White on e3 (44, bank, dry) — the river is a4 b4 c4 d4 e4 f5 g4 h4.
  // The pawn double-step to e5 (28) passes over the water at e4 and lands
  // on dry land, so it is blocked even on the first move.
  const E3_RIVER = [29, 32, 33, 34, 35, 36, 38, 39];
  const stE3 = E.newGame('main', 1, { board: boardWith([[44, C('w')], [0, C('b')]]), river: E3_RIVER, turn: 'w' });
  const mvE3 = movesFrom(E.legalMoves(stE3), 44);
  check('pawn double-step over water to dry land is blocked, even first move (e5)', !mvE3.includes(28), 'got ' + mvE3.join(','));
  check('pawn step into the water is fine (e4)', mvE3.includes(36));
  check('e3: 9 moves total', mvE3.length === 9, 'got ' + mvE3.join(','));
  // Regression, Nov 27 2026 (screenshot 5, 8x8, river a5 b5 c5 d5 e5 f5 g5
  // h4): White on h2 (55). The forward L to g4 (38) passes over the water
  // at h4, but g4 is NOT past the water in its file (the water at file g
  // sits on rank 5), so the jump stays on the same side and is a full L.
  // A move is blocked only when its destination lands past the water.
  const H2_RIVER = [24, 25, 26, 27, 28, 29, 30, 39];
  const stH2 = E.newGame('main', 1, { board: boardWith([[55, C('w')], [0, C('b')]]), river: H2_RIVER, turn: 'w' });
  const mvH2 = movesFrom(E.legalMoves(stH2), 55);
  check('jump over water to the same side is a full L (h2->g4)', mvH2.includes(38), 'got ' + mvH2.join(','));
  check('h2: 5 moves total', mvH2.length === 5, 'got ' + mvH2.join(','));
  // Regression, Nov 27 2026 (screenshot 7, 12x12 Random, seed 1675977937,
  // river a7 e7 f7 h7 i7 j7 k7 l7 b6 c6 d6 g6): White on d8 (51, far side,
  // hasMoved). Under the old one-sided rule the piece could only jump
  // backward into the river — every forward move was blocked because its
  // destination was "past the water", even though the piece was already
  // past it. Now a piece past the river moves freely on its own side.
  const D8_RIVER = [60, 64, 65, 67, 68, 69, 70, 71, 73, 74, 75, 78];
  const stD8 = E.newGame('random', 1, { board: boardWith([[51, C('w', { hasMoved: true })], [118, C('w')], [38, C('b')], [37, C('b')], [0, C('b')]]), river: D8_RIVER, turn: 'w', size: 12 });
  const mvD8 = movesFrom(E.legalMoves(stD8), 51);
  check('d8 past the river: all six forward moves (9B/10C/9C/9D/10E/9F)', [37, 26, 38, 39, 28, 41].every(x => mvD8.includes(x)), 'got ' + mvD8.join(','));
  check('d8 past the river: 10 moves total', mvD8.length === 10, 'got ' + mvD8.join(','));
  check('d8 past the river: never crosses back to 6E in one round', !mvD8.includes(76), 'got ' + mvD8.join(','));
  check('d8 past the river: backward Ls into the water / far side stay (b7/f7/c6)', [61, 65, 74].every(x => mvD8.includes(x)));
  check('d8 past the river: backward mini L into the water is offered (e7)', mvD8.includes(64));
  // Same rule, Black's side: Black on d5 (87, row 7, far side for Black,
  // whose forward is south). It moves freely south and never crosses back
  // north across the water (c7 is blocked; e7/b6 are water, f6 is far side).
  const stB5 = E.newGame('random', 1, { board: boardWith([[87, C('b', { hasMoved: true })], [0, C('b')], [51, C('w')], [118, C('w')]]), river: D8_RIVER, turn: 'b', size: 12 });
  const mvB5 = movesFrom(E.legalMoves(stB5), 87);
  check('black d5 past the river: forward Ls + pawn step south (c3/e3/b4/f4/d4)', [110, 112, 97, 101, 99].every(x => mvB5.includes(x)), 'got ' + mvB5.join(','));
  check('black d5 past the river: never crosses back north to c7', !mvB5.includes(62), 'got ' + mvB5.join(','));
  check('black d5 past the river: 9 moves total', mvB5.length === 9, 'got ' + mvB5.join(','));
  check('black d5 past the river: backward mini L into the water is offered (c6)', mvB5.includes(74));
  // Regression, Nov 27 2026 (screenshot 8, 12x12, river a7 e7 f7 h7 i7 j7
  // k7 l7 b6 c6 d6 g6): White on b7 (61, hasMoved) — past the water in its
  // own file (b6), but still in the top row of the river's zone. v1.14's
  // zone test missed it: it could only jump backward into the river and
  // could not move forward at all. Now the far side is judged per file:
  // it moves forward freely and can never jump back across in one round.
  const stB7 = E.newGame('random', 1, { board: boardWith([[61, C('w', { hasMoved: true })], [118, C('w')], [0, C('b')], [23, C('b')]]), river: D8_RIVER, turn: 'w', size: 12 });
  const mvB7 = movesFrom(E.legalMoves(stB7), 61);
  check('b7 past the water in its file: forward Ls + pawn step offered (a9/c9/d8/b8)', [36, 38, 51, 49].every(x => mvB7.includes(x)), 'got ' + mvB7.join(','));
  check('b7 past the water in its file: never jumps back across to the near side (a5/c5)', [84, 86].every(x => !mvB7.includes(x)), 'got ' + mvB7.join(','));
  check('b7 past the water in its file: backward L into the water stays (d6)', mvB7.includes(75));
  check('b7 past the water in its file: backward mini L into the water is offered (c6)', mvB7.includes(74));
  check('b7 past the water in its file: 6 moves total', mvB7.length === 6, 'got ' + mvB7.join(','));
  // Regression, Nov 27 2026 (screenshot 9, 12x12 Random, seed 617898769,
  // river b7 e7 f7 g7 h7 i7 j7 a6 c6 d6 k6 l6): White on c7 (62, hasMoved)
  // — past the water in its own file (c6). Its backward full L to d5 is
  // blocked (d5 is on the near side), but the backward mini L into the
  // water at d6 must be offered: a piece past the river that wants to
  // come back steps into the water first, just as a near-side piece
  // whose forward L is blocked shrinks to a mini L into the water.
  const C7_RIVER = [61, 64, 65, 66, 67, 68, 69, 72, 74, 75, 82, 83];
  const stC7 = E.newGame('random', 1, { board: boardWith([[62, C('w', { hasMoved: true })], [118, C('w')], [0, C('b')], [23, C('b')]]), river: C7_RIVER, turn: 'w', size: 12 });
  const mvC7 = movesFrom(E.legalMoves(stC7), 62);
  check('c7 coming back: backward mini L into the water is offered (d6)', mvC7.includes(75), 'got ' + mvC7.join(','));
  check('c7 coming back: backward full Ls back across stay blocked (b5/d5)', [85, 87].every(x => !mvC7.includes(x)), 'got ' + mvC7.join(','));
  check('c7 coming back: forward moves + backward L into the water stay (b9/d9/a8/e8/c8/a6)', [37, 39, 48, 52, 50, 72].every(x => mvC7.includes(x)), 'got ' + mvC7.join(','));
  check('c7 coming back: 7 moves total', mvC7.length === 7, 'got ' + mvC7.join(','));
  // Regression, Nov 28 2026 (screenshot, 12x12 Random, seed 1615255331,
  // river b7 d7 e7 f7 i7 j7 k7 l7 a6 c6 g6 h6): White on f8 (53, hasMoved)
  // — past the water in its own file (f7). Its backward full L to e6 is
  // blocked (e6 is dry land past the water at e7), so it shrinks to the
  // backward mini L into the water at e7: the same v1.16 rule as c7->d6,
  // already in the build — this pins it on a curved river. The other
  // backward L to g6 lands IN the water (the river dips to g6 in file g),
  // so it stays a full L; the mini L to g7 is dry and is NOT offered.
  // The lateral Ls to d7/h7 (both water) stay full Ls.
  const F8_RIVER = [61, 63, 64, 65, 68, 69, 70, 71, 72, 74, 78, 79];
  const stF8 = E.newGame('random', 1, { board: boardWith([[53, C('w', { hasMoved: true })], [118, C('w')], [63, C('b')], [0, C('b')]]), river: F8_RIVER, turn: 'w', size: 12 });
  const mvF8 = movesFrom(E.legalMoves(stF8), 53);
  check('f8 coming back: backward mini L into the water is offered (e7)', mvF8.includes(64), 'got ' + mvF8.join(','));
  check('f8 coming back: backward full L into the dipped water stays (g6)', mvF8.includes(78), 'got ' + mvF8.join(','));
  check('f8 coming back: mini L to dry g7 is NOT offered', !mvF8.includes(66), 'got ' + mvF8.join(','));
  check('f8 coming back: blocked backward full L to dry e6 stays blocked', !mvF8.includes(76), 'got ' + mvF8.join(','));
  check('f8 coming back: lateral Ls into the water stay (d7/h7)', [63, 67].every(x => mvF8.includes(x)), 'got ' + mvF8.join(','));
  check('f8 coming back: 9 moves total', mvF8.length === 9, 'got ' + mvF8.join(','));
  // Same position, straight river (water at g7 instead of g6): the
  // backward L to g6 now lands on dry land past the water, so it shrinks
  // to the mini L into the water at g7 instead — the same rule, no
  // special case for the bend.
  const F8_STRAIGHT = [61, 63, 64, 65, 66, 68, 69, 70, 71, 72, 74, 79];
  const stF8s = E.newGame('random', 1, { board: boardWith([[53, C('w', { hasMoved: true })], [118, C('w')], [63, C('b')], [0, C('b')]]), river: F8_STRAIGHT, turn: 'w', size: 12 });
  const mvF8s = movesFrom(E.legalMoves(stF8s), 53);
  check('f8 straight river: backward mini L into the water is offered (g7)', mvF8s.includes(66), 'got ' + mvF8s.join(','));
  check('f8 straight river: blocked backward full L to dry g6 stays blocked', !mvF8s.includes(78), 'got ' + mvF8s.join(','));
  // A pawn capture ON the far side is allowed even to kill: White on d5
  // (27, past the water at d4) with Black on c6 (18) and e6 (20) — both
  // are on the far side too, so the captures, the step to d6 (19) and the
  // double to d7 (11) are all offered. Only the backward Ls that would
  // land back across the water are blocked; the backward L into the water
  // (f4) stays. (Reverses the v1.11 verdict, which treated a far-side
  // piece as still bound by the near-side rule.)
  const stCap = E.newGame('main', 1, { board: boardWith([[27, C('w')], [56, C('w')], [18, C('b')], [20, C('b')]]), river: E.FIXED_RIVER, turn: 'w' });
  const mvCap = movesFrom(E.legalMoves(stCap), 27);
  check('pawn capture on the far side is allowed even to kill (c6/e6)', [18, 20].every(x => mvCap.includes(x)), 'got ' + mvCap.join(','));
  check('pawn step/double on the far side is allowed (d6/d7)', [19, 11].every(x => mvCap.includes(x)));
  check('pawn capture on the far side: backward Ls back across are blocked (c3/e3/b4)', [42, 44, 33].every(x => !mvCap.includes(x)), 'got ' + mvCap.join(','));
  check('pawn capture on the far side: backward L into the water stays (f4)', mvCap.includes(37));
  check('pawn capture on the far side: backward mini Ls into the water are offered (c4/e4)', [34, 36].every(x => mvCap.includes(x)), 'got ' + mvCap.join(','));
  check('pawn capture on the far side: 11 moves total', mvCap.length === 11, 'got ' + mvCap.join(','));
  // A bishop cannot slip diagonally between two staggered river squares:
  // White bishop on b5 (85, 12x12, river a7 b7 c7 d6 e6 f6 g6 h7 i6 j6 k7
  // l7) slides up-right through c6 (74) and d5 (63) — both dry zone
  // squares — but must stop before e4 (52), on the far side.
  const stBi2 = E.newGame('main', 1, { board: boardWith([[85, C('w', { empowered: 'B', hasMoved: true })], [0, C('b')]]), river: K6_RIVER, turn: 'w', size: 12 });
  const mvBi2 = movesFrom(E.legalMoves(stBi2), 85);
  check('bishop slide slips between staggered water squares but stops before the water in the next file (c6, not d5)', mvBi2.includes(74) && !mvBi2.includes(63), 'got ' + mvBi2.join(','));
  check('bishop slide never steps onto the far side (e4)', !mvBi2.includes(52));
}

console.log('Last-unit empowerment:');
{
  // White e4 (36) + a1 (56); Black d6 (19) + a8 (0). White knight 36->19 captures.
  function setup() {
    return E.newGame('main', 1, { board: boardWith([[36, C('w')], [56, C('w')], [19, C('b')], [0, C('b')]]), river: [], turn: 'w' });
  }
  const st = setup();
  const mv = E.doMove(st, { from: 36, to: 19 });
  check('knight captures, leaving Black with one piece', !!mv && E.countPieces(st.board, 'b') === 1);
  check('last unit triggers pending empowerment for Black', st.pendingEmpower === 'b' && st.turn === 'b');
  check('no moves allowed while empowerment is pending', E.doMove(st, { from: 0, to: 8 }) === null);
  check('bot empowerment choice is Rook or Bishop', ['R','B'].includes(E.botEmpowerChoice(st, 'b')));
  const okR = E.resolveEmpower(st, 'R');
  check('resolving empowerment to Rook works', okR && st.board[0].empowered === 'R' && st.pendingEmpower === null);
  const mvR = movesFrom(E.legalMoves(st), 0);
  check('empowered rook slides along rank 8 and file a', mvR.includes(1) && mvR.includes(7) && mvR.includes(8) && mvR.includes(48));
  check('empowered rook captures the white piece on a1', mvR.includes(56));
  check('empowered piece keeps its knight jumps', mvR.includes(10) && mvR.includes(17));
  check('empowered piece keeps its pawn step (a7)', mvR.includes(8));
  check('rook power does NOT slide diagonally', !mvR.includes(9));
  // Bishop variant
  const stB = setup();
  E.doMove(stB, { from: 36, to: 19 });
  E.resolveEmpower(stB, 'B');
  const mvB = movesFrom(E.legalMoves(stB), 0);
  check('empowered bishop slides diagonally (b7, e4 capture)', mvB.includes(9) && mvB.includes(36));
  check('bishop power does NOT slide along the rank', !mvB.includes(1));
  check('empowered bishop keeps its knight jumps', mvB.includes(10) && mvB.includes(17));
  check('invalid empowerment choice rejected', E.resolveEmpower(setup(), 'Q') === false);
  // Win: capture the last piece
  const stW = E.newGame('main', 1, { board: boardWith([[36, C('w')], [56, C('w')], [19, C('b')]]), river: [], turn: 'w' });
  const mvW = E.doMove(stW, { from: 36, to: 19 });
  check('capturing the last enemy piece wins the game', !!mvW && stW.over && stW.winner === 'w');
}

console.log('No stalemate: a side with pieces always has a move:');
{
  // Knight moves connect the whole board, so a side is only ever stuck if
  // its pieces form a knight-closed set — for a connected graph that means
  // the whole board, i.e. the other side is already gone and the game is
  // over. The pass rule is kept as a guard; verify it never fires in play.
  let zeroMove = 0;
  for (let s = 1; s <= 200; s++) {
    const st = E.newGame(s % 2 ? 'random' : 'main', s * 131 + 7);
    if (!st.over && E.legalMoves(st).length === 0) zeroMove++;
  }
  check('200 fresh setups: the side to move always has a move', zeroMove === 0);
  // And in the middle of bot games too (checked again below).
  const st = E.newGame('main', 1);
  E.doMove(st, E.botMove(st, 'medium'));
  check('passNote stays empty in normal play', (st.passNote || '') === '');
}

console.log('Voluntary pass (doPass):');
{
  // A pass flips the turn, is recorded in history, and notes itself.
  const st = E.newGame('main', 1, { board: boardWith([[52, C('w')], [56, C('w')], [0, C('b')], [7, C('b')]]), river: [], turn: 'w' });
  check('pass succeeds on your turn', E.doPass(st) === true);
  check('pass flips the turn', st.turn === 'b');
  check('pass is a history entry', st.history.length === 1 && st.history[0].pass === true && st.history[0].color === 'w');
  check('pass sets the pass note', st.passNote === 'White passed.');
  check('one pass does not end the game', !st.over);
  // A real move after a pass resets the chain — no draw.
  const mv = E.doMove(st, { from: 0, to: 8 });
  check('opponent can still move after a pass', !!mv);
  check('a real move resets consecPasses', st.consecPasses === 0);
  check('no draw after pass + move', !st.over);
  // Two passes in a row end the game as a draw.
  const st2 = E.newGame('main', 1, { board: boardWith([[52, C('w')], [56, C('w')], [0, C('b')], [7, C('b')]]), river: [], turn: 'w' });
  E.doPass(st2);
  check('second pass in a row ends the game', E.doPass(st2) === true && st2.over);
  check('two passes = draw, no winner', st2.winner === null && st2.reason === 'Both sides passed in a row — draw.');
  check('pass history survives serialize/deserialize', (() => {
    const s2 = E.deserializeState(E.serializeState(st2));
    return s2.consecPasses === 2 && s2.history.length === 2 && s2.history[1].pass === true && s2.over;
  })());
  // No passing while an empowerment choice is pending, or after game over.
  const stE = E.newGame('main', 1, { board: boardWith([[36, C('w')], [56, C('w')], [19, C('b')], [0, C('b')]]), river: [], turn: 'w' });
  E.doMove(stE, { from: 36, to: 19 });
  check('no pass while empowerment is pending', stE.pendingEmpower === 'b' && E.doPass(stE) === false);
  const stW = E.newGame('main', 1, { board: boardWith([[36, C('w')], [56, C('w')], [19, C('b')]]), river: [], turn: 'w' });
  E.doMove(stW, { from: 36, to: 19 });
  check('no pass after the game is over', stW.over && E.doPass(stW) === false);
}

console.log('Full bot-vs-bot games terminate sensibly:');
{
  let wins = 0, draws = 0, ongoing = 0, errors = 0, zeroMoveMid = 0;
  for (let s = 1; s <= 30; s++) {
    try {
      const st = E.newGame(s % 3 === 0 ? 'random' : s % 3 === 1 ? 'main' : 'choose', s * 7919, s % 3 === 2 ? { whiteFormation: 'roman', blackFormation: 'mongolian', riverMode: 'fixed' } : {});
      let guard = 0;
      while (!st.over && guard < 3000) {
        if (st.pendingEmpower) { E.resolveEmpower(st, E.botEmpowerChoice(st, st.pendingEmpower)); continue; }
        if (E.legalMoves(st).length === 0) { zeroMoveMid++; break; }
        const m = E.botMove(st, 'medium');
        if (!m) break;
        E.doMove(st, m); guard++;
      }
      if (st.over) { if (st.winner) wins++; else draws++; }
      else { ongoing++; }
    } catch (e) { errors++; console.log('  ERROR seed ' + s + ': ' + e.message); }
  }
  check('30 bot-vs-bot games: 0 engine errors', errors === 0);
  check('no zero-move position mid-game', zeroMoveMid === 0);
  check('bot games end in wins, draws or are still going (' + wins + ' wins, ' + draws + ' draws, ' + ongoing + ' ongoing)', wins + draws + ongoing === 30);
}

console.log('Serialization round-trip:');
{
  const st = E.newGame('random', 99);
  for (let i = 0; i < 6 && !st.over; i++) {
    if (st.pendingEmpower) { E.resolveEmpower(st, E.botEmpowerChoice(st, st.pendingEmpower)); continue; }
    const m = E.botMove(st, 'easy'); if (!m) break; E.doMove(st, m);
  }
  const s2 = E.deserializeState(E.serializeState(st));
  check('state survives serialize/deserialize', JSON.stringify(s2.board) === JSON.stringify(st.board) && s2.turn === st.turn && JSON.stringify(s2.river) === JSON.stringify(st.river) && s2.whiteFormation === st.whiteFormation && s2.pendingEmpower === st.pendingEmpower);
  check('boardKey is stable across the round-trip', E.boardKey(s2) === E.boardKey(st));
}

console.log('12x12 formations — exact squares (28 pieces a side):');
{
  // Roman 12, White (nearest rank first): row12 b,d-i,k; row11 a,c-j,l; row10 d-i; row9 e-h
  const rw = [133,135,136,137,138,139,140,142,120,122,123,124,125,126,127,128,129,131,111,112,113,114,115,116,100,101,102,103];
  // Roman 12, Black (mirrored): row1 b,d-i,k; row2 a,c-j,l; row3 d-i; row4 e-h
  const rb = [1,3,4,5,6,7,8,10,12,14,15,16,17,18,19,20,21,23,27,28,29,30,31,32,40,41,42,43];
  // Mongolian 12, White: row12 c-j; row11 b-e,h-k; row10 a-d,i-l; row9 a,b,k,l
  const mw = [134,135,136,137,138,139,140,141,121,122,123,124,127,128,129,130,108,109,110,111,116,117,118,119,96,97,106,107];
  // Mongolian 12, Black: row1 c-j; row2 b-e,h-k; row3 a-d,i-l; row4 a,b,k,l
  const mb = [2,3,4,5,6,7,8,9,13,14,15,16,19,20,21,22,24,25,26,27,32,33,34,35,36,37,46,47];
  const sRR = E.genSetup('choose', 7, { whiteFormation: 'roman', blackFormation: 'roman', riverMode: 'off', boardSize: 12 });
  check('Roman/Roman 12x12: white on the exact Roman squares', sameSet(squaresOf(sRR.board, 'w'), rw));
  check('Roman/Roman 12x12: black on the exact Roman squares', sameSet(squaresOf(sRR.board, 'b'), rb));
  const sMM = E.genSetup('choose', 7, { whiteFormation: 'mongolian', blackFormation: 'mongolian', riverMode: 'off', boardSize: 12 });
  check('Mongolian/Mongolian 12x12: white on the exact Mongolian squares', sameSet(squaresOf(sMM.board, 'w'), mw));
  check('Mongolian/Mongolian 12x12: black on the exact Mongolian squares', sameSet(squaresOf(sMM.board, 'b'), mb));
  for (const s of [sRR, sMM]) {
    check('12x12: 28 pieces a side', E.countPieces(s.board, 'w') === 28 && E.countPieces(s.board, 'b') === 28);
    check('12x12: board has 144 squares', s.board.length === 144 && s.size === 12);
  }
  const main12 = E.genSetup('main', 7, { riverMode: 'fixed', boardSize: 12 });
  check('Main 12x12: White Mongolian, Black Roman', main12.whiteFormation === 'mongolian' && main12.blackFormation === 'roman');
  check('Main 12x12: river is the fixed 12x12 river', JSON.stringify(main12.river) === JSON.stringify(E.FIXED_RIVER_12));
  check('Main 12x12: Mongolian (White) moves first', main12.turn === 'w');
  check('sqName works on 12x12 (a12, f6, l1)', E.sqName(0, 12) === 'a12' && E.sqName(77, 12) === 'f6' && E.sqName(143, 12) === 'l1');
}

console.log('The user\'s 12x12 board (White Roman, Black Mongolian, fixed river):');
{
  const s = E.genSetup('choose', 7, { whiteFormation: 'roman', blackFormation: 'mongolian', riverMode: 'fixed', boardSize: 12 });
  const expected = {};
  const put = (row, cols, color) => { for (const c of cols) expected[row * 12 + c] = color; };
  put(0, [2,3,4,5,6,7,8,9], 'b'); put(1, [1,2,3,4,7,8,9,10], 'b'); put(2, [0,1,2,3,8,9,10,11], 'b'); put(3, [0,1,10,11], 'b');
  put(8, [4,5,6,7], 'w'); put(9, [3,4,5,6,7,8], 'w'); put(10, [0,2,3,4,5,6,7,8,9,11], 'w'); put(11, [1,3,4,5,6,7,8,10], 'w');
  let ok = true;
  for (let i = 0; i < 144; i++) {
    const want = expected[i] || null;
    const got = s.board[i] ? s.board[i].c : null;
    if (want !== got) { ok = false; console.log('   square ' + i + ': want ' + want + ' got ' + got); }
  }
  check('12x12 example board pieces match exactly', ok);
  check('12x12 fixed river is ranks 7+6, a/b/c/j/k/l + d/e/f/g/h/i', JSON.stringify(s.river) === JSON.stringify([60,61,62,69,70,71,75,76,77,78,79,80]));
  check('White moves first on the 12x12 example too', s.turn === 'w');
}

console.log('12x12 fixed river:');
{
  check('FIXED_RIVER_12 is exactly the example pattern', JSON.stringify(E.FIXED_RIVER_12) === JSON.stringify([60,61,62,69,70,71,75,76,77,78,79,80]));
  check('12x12 fixed river is connected', E.riverConnected(E.FIXED_RIVER_12, 12));
  const perFile = {};
  for (const i of E.FIXED_RIVER_12) { perFile[i % 12] = (perFile[i % 12] || 0) + 1; }
  check('12x12 fixed river: exactly one square per file', Object.keys(perFile).length === 12 && Object.values(perFile).every(n => n === 1));
  check('12x12 fixed river: every square on rank 6 or 7', E.FIXED_RIVER_12.every(i => { const rank = 12 - ((i / 12) | 0); return rank === 6 || rank === 7; }));
}

console.log('12x12 random mode:');
{
  let sawRomanW = false, sawMongolW = false;
  for (let s = 1; s <= 200; s++) {
    const g = E.genSetup('random', s, { boardSize: 12 });
    if (g.whiteFormation === 'roman') sawRomanW = true; else sawMongolW = true;
    if (g.river.length !== 12) throw new Error('seed ' + s + ': river has ' + g.river.length + ' squares');
    const perFile = {};
    for (const i of g.river) {
      perFile[i % 12] = (perFile[i % 12] || 0) + 1;
      const rank = 12 - ((i / 12) | 0);
      if (rank !== 6 && rank !== 7) throw new Error('seed ' + s + ': river square on rank ' + rank);
    }
    if (Object.keys(perFile).length !== 12 || Object.values(perFile).some(n => n !== 1))
      throw new Error('seed ' + s + ': river is not exactly one square per file');
    if (!E.riverConnected(g.river, 12)) throw new Error('seed ' + s + ': random river is not connected');
    if (E.countPieces(g.board, 'w') !== 28 || E.countPieces(g.board, 'b') !== 28)
      throw new Error('seed ' + s + ': piece counts wrong');
  }
  check('200 seeds: 12x12 random river is always 12 squares, one per file, ranks 6/7, connected', true);
  check('12x12 random formations vary for White', sawRomanW && sawMongolW);
  const a = JSON.stringify(E.genSetup('random', 42, { boardSize: 12 })), b = JSON.stringify(E.genSetup('random', 42, { boardSize: 12 }));
  check('same seed reproduces identical 12x12 random setup', a === b);
}

console.log('12x12 moves:');
{
  // Centre f6 (77), no river: 8 knight + pawn 1 + pawn 2 = 10
  const st = E.newGame('main', 1, { board: boardWith([[77, C('w')], [0, C('b')]]), river: [], turn: 'w', size: 12 });
  const mv = movesFrom(E.legalMoves(st), 77);
  check('12x12 knight in the open: 8 jumps + pawn 1 + pawn 2 = 10', mv.length === 10, 'got ' + mv.join(','));
  check('12x12 knight jumps land on the right squares', [52,54,63,67,87,91,100,102].every(x => mv.includes(x)));
  // Same square IS a river square in the fixed 12x12 river: only 1+1 diagonals + pawn 1
  const stR = E.newGame('main', 1, { board: boardWith([[77, C('w')], [0, C('b')]]), river: E.FIXED_RIVER_12, turn: 'w', size: 12 });
  const mvR = movesFrom(E.legalMoves(stR), 77);
  check('12x12 knight from the river: 4 diagonals + pawn 1 = 5', mvR.length === 5, 'got ' + mvR.join(','));
  check('12x12 river knight diagonals are e7/g7/e5/g5', [64,66,88,90].every(x => mvR.includes(x)));
  check('12x12 river knight does NOT complete the L past the water in its file (d7/h7)', [63,67].every(x => !mvR.includes(x)));
  check('12x12 river knight never does a full L from inside the water (d7/h7/d5/h5/e4/g4)', [63,67,87,91,100,102].every(x => !mvR.includes(x)));
  check('12x12 river knight has NO forward L that leaves the river and no double-step', [52,54,53].every(x => !mvR.includes(x)));
}

console.log('12x12 bot games + serialization:');
{
  let wins = 0, ongoing = 0, errors = 0, zeroMoveMid = 0;
  for (let s = 1; s <= 10; s++) {
    try {
      const st = E.newGame(s % 2 ? 'random' : 'main', s * 7919, { boardSize: 12 });
      let guard = 0;
      while (!st.over && guard < 4000) {
        if (st.pendingEmpower) { E.resolveEmpower(st, E.botEmpowerChoice(st, st.pendingEmpower)); continue; }
        if (E.legalMoves(st).length === 0) { zeroMoveMid++; break; }
        const m = E.botMove(st, 'medium');
        if (!m) break;
        E.doMove(st, m); guard++;
      }
      if (st.over) { if (st.winner) wins++; }
      else { ongoing++; }
    } catch (e) { errors++; console.log('  ERROR seed ' + s + ': ' + e.message); }
  }
  check('10 bot-vs-bot 12x12 games: 0 engine errors', errors === 0);
  check('no zero-move position mid-game on 12x12', zeroMoveMid === 0);
  check('12x12 bot games end in wins or are still going (' + wins + ' wins, ' + ongoing + ' ongoing)', wins + ongoing === 10);
  const st = E.newGame('random', 99, { boardSize: 12 });
  for (let i = 0; i < 6 && !st.over; i++) {
    if (st.pendingEmpower) { E.resolveEmpower(st, E.botEmpowerChoice(st, st.pendingEmpower)); continue; }
    const m = E.botMove(st, 'easy'); if (!m) break; E.doMove(st, m);
  }
  const s2 = E.deserializeState(E.serializeState(st));
  check('12x12 state survives serialize/deserialize (size kept)', s2.size === 12 && JSON.stringify(s2.board) === JSON.stringify(st.board) && JSON.stringify(s2.river) === JSON.stringify(st.river));
}

console.log('En passant:');
{
  // Basic: White double-steps e2-e4 beside Black on d4; Black captures
  // en passant to the skipped square e3, removing the White piece.
  // 8x8 indices: e2=52, e4=36, e3=44, d4=35, a1=56, a8=0.
  const epBoard = () => boardWith([[52, C('w')], [56, C('w')], [35, C('b')], [0, C('b')]]);
  let st = E.newGame('main', 1, { board: epBoard(), river: [], turn: 'w' });
  const dbl = E.legalMoves(st).find(m => m.from === 52 && m.to === 36);
  check('en passant: double-step e2-e4 offered', !!dbl && dbl.double === true);
  check('en passant: double-step executes', !!E.doMove(st, { from: 52, to: 36 }));
  check('en passant: opportunity set {piece:e4, skipped:e3}', !!st.ep && st.ep.piece === 36 && st.ep.skipped === 44, JSON.stringify(st.ep));
  const ep = E.legalMoves(st).find(m => m.from === 35 && m.to === 44);
  check('en passant: capture d4-e3 offered with epCap', !!ep && ep.epCap === 36, JSON.stringify(ep));
  check('en passant: capture executes', !!E.doMove(st, { from: 35, to: 44 }));
  check('en passant: white piece gone from e4', st.board[36] === null);
  check('en passant: black piece lands on e3', !!st.board[44] && st.board[44].c === 'b');
  check('en passant: opportunity cleared after the capture', st.ep === null);
  // Expiry: if Black plays anything else, the chance is gone.
  st = E.newGame('main', 1, { board: epBoard(), river: [], turn: 'w' });
  E.doMove(st, { from: 52, to: 36 });
  check('en passant: opportunity live after the double-step', !!st.ep);
  check('en passant: black plays a8-b6 instead', !!E.doMove(st, { from: 0, to: 17 }));
  check('en passant: opportunity expired', st.ep === null);
  check('en passant: no ep capture after expiry', !E.legalMoves(st).some(m => m.epCap != null));
  // A pass spends the reply too.
  st = E.newGame('main', 1, { board: epBoard(), river: [], turn: 'w' });
  E.doMove(st, { from: 52, to: 36 });
  E.doPass(st);
  check('en passant: opportunity expired after a pass', st.ep === null);
  // Sync: the opportunity survives serialize/deserialize, so the guest
  // sees the capture too.
  st = E.newGame('main', 1, { board: epBoard(), river: [], turn: 'w' });
  E.doMove(st, { from: 52, to: 36 });
  const st2 = E.deserializeState(E.serializeState(st));
  check('en passant: opportunity survives serialize round-trip', !!st2.ep && st2.ep.piece === 36 && st2.ep.skipped === 44, JSON.stringify(st2.ep));
  check('en passant: guest sees the capture', !!E.legalMoves(st2).find(m => m.from === 35 && m.to === 44 && m.epCap === 36));
  // The bot values the capture (its target is the ep-captured piece).
  let botTakes = false;
  for (let k = 0; k < 200 && !botTakes; k++) { const b = E.botMove(st, 'hard'); if (b && b.epCap === 36) botTakes = true; }
  check('en passant: bot picks the capture sometimes', botTakes);
  // Rook power: the last piece, unmoved, slides 2 forward with its rook
  // power and captures on the landing square — that two-square advance
  // on its first move is en passantable too.
  st = E.newGame('main', 1, { board: boardWith([[52, C('w', { empowered: 'R' })], [36, C('b')], [35, C('b')], [0, C('b')]]), river: [], turn: 'w' });
  const slide = E.legalMoves(st).find(m => m.from === 52 && m.to === 36);
  check('en passant: rook slide capture e2-e4 offered', !!slide, JSON.stringify(slide));
  check('en passant: rook slide marked as a double advance', !!slide && slide.double === true);
  E.doMove(st, { from: 52, to: 36 });
  check('en passant: opportunity set after the rook slide', !!st.ep && st.ep.piece === 36 && st.ep.skipped === 44, JSON.stringify(st.ep));
  check('en passant: capture offered after the rook slide', !!E.legalMoves(st).find(m => m.from === 35 && m.to === 44 && m.epCap === 36));
  E.doMove(st, { from: 35, to: 44 });
  check('en passant: capturing the last piece wins', st.over === true && st.winner === 'b', st.reason);
  // First move only: the same rook slide after the piece already moved
  // is an ordinary slide — no en passant.
  st = E.newGame('main', 1, { board: boardWith([[52, C('w', { empowered: 'R', hasMoved: true })], [36, C('b')], [35, C('b')], [0, C('b')]]), river: [], turn: 'w' });
  const slide2 = E.legalMoves(st).find(m => m.from === 52 && m.to === 36);
  check('en passant: moved-piece slide still offered', !!slide2);
  check('en passant: moved-piece slide is not a double advance', !!slide2 && slide2.double === false);
  E.doMove(st, { from: 52, to: 36 });
  check('en passant: no opportunity after a moved-piece slide', st.ep === null);
  check('en passant: no capture after a moved-piece slide', !E.legalMoves(st).some(m => m.epCap != null));
  // River: the capture across the river's bend is banned, like any
  // diagonal capture (e4 and d3 both water).
  st = E.newGame('main', 1, { board: epBoard(), river: [36, 43], turn: 'w' });
  check('en passant: double-step into the water offered', !!E.legalMoves(st).find(m => m.from === 52 && m.to === 36));
  E.doMove(st, { from: 52, to: 36 });
  check('en passant: capture across the bend is banned', !E.legalMoves(st).some(m => m.epCap != null));
  // River: the capturer itself in the water steps out with the single
  // diagonal step — the en passant capture is exactly that step.
  st = E.newGame('main', 1, { board: epBoard(), river: [35], turn: 'w' });
  E.doMove(st, { from: 52, to: 36 });
  check('en passant: capture out of the water offered', !!E.legalMoves(st).find(m => m.from === 35 && m.to === 44 && m.epCap === 36));
  // The skipped square can never be water: a double-step whose middle
  // square is the water in its own file would land across the river.
  st = E.newGame('main', 1, { board: epBoard(), river: [44], turn: 'w' });
  check('en passant: double-step over its own-file water is blocked', !E.legalMoves(st).some(m => m.from === 52 && m.to === 36));
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
