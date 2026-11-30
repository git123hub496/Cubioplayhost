// Runs the REAL mashupService for several simulated players against an in-memory Firestore.
//   npx tsx scripts/test-mashup.ts
import { build } from 'esbuild';
import path from 'path';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
const mock = (f: string) => path.join(root, 'scripts/_mock', f);

async function bundleFor(id: string) {
  const out = await build({
    entryPoints: [path.join(root, 'src/services/mashupService.ts')],
    bundle: true, write: false, format: 'cjs', platform: 'node',
    define: { __ME__: JSON.stringify(id) },
    plugins: [{ name: 'mocks', setup(b) {
      b.onResolve({ filter: /^firebase\/firestore$/ }, () => ({ path: mock('fakeFirestore.js') }));
      b.onResolve({ filter: /\/firebase$/ }, () => ({ path: mock('fakeDb.js') }));
      b.onResolve({ filter: /\/partyService$/ }, () => ({ path: mock('fakeParty.js') }));
    } }],
  });
  return out.outputFiles[0].text;
}

(globalThis as any).window = { addEventListener() {}, setInterval, clearInterval, setTimeout, clearTimeout };
async function player(id: string) {
  const code = await bundleFor(id);
  const mod: any = { exports: {} };
  new Function('module', 'exports', 'require', code)(mod, mod.exports, require);
  const api = mod.exports;
  return { id, api, start: api.startMashupSearch, rematch: api.requestRematch, leave: api.leaveMashup, state: () => api.getMashupState() };
}
const av = (n: string) => ({ name: n, color: '#fff', eyeStyle: 'normal', hat: 'none', trail: 'none' });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let fails = 0; const ok = (c: boolean, m: string) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const waitFor = async (fn: () => boolean, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return true; await sleep(50); } return false; };

// Matching happens inside the service; make `getPartyPlayerId` follow whoever is running right now.
const A = await player('A'), B = await player('B'), C = await player('C');

console.log('--- 1. A and B search at the same moment, C searches too');
await Promise.all([A.start(av('Alice')), B.start(av('Bob'))]);
await C.start(av('Cara'));
ok(await waitFor(() => A.state().matchId && B.state().matchId), 'A and B both got matched');
ok(A.state().matchId === B.state().matchId, 'they share the same match id (no double match)');
const roles = [A.state().role, B.state().role].sort();
ok(roles[0] === 'guest' && roles[1] === 'host', `exactly one host and one guest (${roles})`);
ok(A.state().map?.id === B.state().map?.id, `same map for both (${A.state().map?.id})`);
ok(A.state().opponent?.name === 'Bob' && B.state().opponent?.name === 'Alice', 'each sees the other as the opponent');
await sleep(2500);
ok(C.state().phase === 'searching' && !C.state().matchId, 'C (3rd player) is still waiting, not stolen into a match');

console.log('--- 2. race starts');
ok(await waitFor(() => A.state().phase === 'playing' && B.state().phase === 'playing', 15000), 'both reached phase "playing"');
ok(A.state().round === 1 && B.state().round === 1, 'round 1');

console.log('--- 3. one-sided rematch does NOT start a race');
const guest = A.state().role === 'guest' ? A : B; const host = guest === A ? B : A;
guest.rematch(); await sleep(600);
ok(guest.state().rematch.me && host.state().rematch.them, 'host sees that the guest wants a rematch');
ok(host.state().round === 1, 'no new round yet (host has not agreed)');

console.log('--- 4. both agree -> rematch starts');
host.rematch();
ok(await waitFor(() => A.state().round === 2 && B.state().round === 2, 6000), 'both moved to round 2');
ok(!A.state().rematch.me && !A.state().rematch.them && !B.state().rematch.me, 'rematch votes reset for the new round');

console.log('--- 5. opponent leaves');
guest.leave(); await sleep(600);
ok(host.state().opponentLeft, 'host is told the opponent left');
ok(guest.state().phase === 'idle', 'leaver is back to idle');

console.log('--- 6. play someone new: host re-queues and pairs with the waiting C');
await host.start(av(host === A ? 'Alice' : 'Bob'));
ok(await waitFor(() => C.state().matchId && host.state().matchId && C.state().matchId === host.state().matchId, 8000), 'host and C matched each other');

for (const p of [A, B, C]) await p.leave();
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
