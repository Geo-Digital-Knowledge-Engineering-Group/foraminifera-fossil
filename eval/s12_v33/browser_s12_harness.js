// GeoKnow v33 live S12 rerun (reconstructed generator, see gen_s12_v33.js), run in the author's Chrome
// (Claude in Chrome javascript_tool) on a tab at https://geoknow.asrlab.cloud, December 11, 2026, from 17:18 UTC.
// The generator source below is identical to gen_s12_v33.js; the generated set list was verified in the browser
// by SHA-256 (84b4c9d8356c1cb0079515f0d5bc7428cc93f4a2bbeeb9ec0fbe6f5efc731c16 = Node output of oracle_s12_v33.cjs).
// Each set is POSTed to /api/diagnose/score (3 concurrent workers); the live response is reduced to the compact
// signature of eval/crawl_v33_api.cjs, key-sorted, hashed, and the per-set hashes are compared in blocks of 50 with
// the offline oracle block hashes in oracle_s12_v33_offline.json ("blocks"). In the run, BLOCKS was a placeholder,
// so the block comparison was executed in a separate javascript_tool call after the run with the 22 oracle block
// hashes (result recorded in s12_live_v33_summary.json).
(() => {
/* genS12v33: identical to harness/gen_s12_v33.js (inlined in the run) */
const COMMIT = '00be0a7376faeb662629dc2d5e99f7df0697068b'; const RAW = 'https://raw.githubusercontent.com/datkanber/foraminifera-fossil/' + COMMIT + '/';
const BASE = 'https://foraminifera-fossil.onrender.com';
const BLOCKS = ["__B__"];
const G2 = window.__s12 = { startedAt: new Date().toISOString(), status: 'running', reqs: [], errors: [] };
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const stable = o => Array.isArray(o) ? '[' + o.map(stable).join(',') + ']' : (o && typeof o === 'object') ? '{' + Object.keys(o).sort().map(k => JSON.stringify(k) + ':' + stable(o[k])).join(',') + '}' : JSON.stringify(o);
const canon = l => String(l).replace(/\[([^\]]+)\]$/, (_, x) => '[' + x.split(',').map(s => s.trim()).sort().join(', ') + ']');
const sig = p => ({ status: p.status, identification: p.identification, sectionWarning: p.sectionWarning || null, ranking: (p.ranking || []).map(r => ({ genus: r.genus, score: r.score, matchedCount: (r.matchedEvidence || []).length, contradictionsCount: (r.contradictions || []).length })), excluded: (p.excluded || []).map(e => ({ genus: e.genus, mandatoryViolated: (e.mandatoryViolated || []).map(canon).sort() })).sort((a, b) => a.genus.localeCompare(b.genus)) });
async function run() {
  const j = async p => (await fetch(RAW + p, { cache: 'no-store' })).json();
  const D = { rules: await j('api/data/rule_chr_mapping.json'), characters: (await j('api/data/characters.json')).characters,
    genera: (await Promise.all(['agglutinated', 'porcelaneous', 'hyaline'].map(m => j('api/data/genera_' + m + '.json')))).flatMap(x => x.genera),
    paths: await j('client/src/assets/scs/revision_v33/paths.json') };
  const sets = genS12v33(D); G2.n = sets.length; G2.setsHash = await sha(JSON.stringify(sets));
  if (G2.setsHash !== '84b4c9d8356c1cb0079515f0d5bc7428cc93f4a2bbeeb9ec0fbe6f5efc731c16') { G2.status = 'sets-hash-mismatch'; return; }
  G2.h = new Array(sets.length); G2.http = new Array(sets.length); let next = 0;
  async function worker() { while (true) { const i = next++; if (i >= sets.length) return; const s = sets[i]; const body = JSON.stringify({ observations: s.observations }); const t0 = performance.now();
      let status = 0, text = ''; try { const r = await fetch(BASE + '/api/diagnose/score', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body }); status = r.status; text = await r.text(); } catch (e) { G2.errors.push(String(e)); }
      const ms = Math.round((performance.now() - t0) * 10) / 10; let js = null; try { js = JSON.parse(text); } catch {}
      G2.http[i] = status; G2.h[i] = js && status === 200 ? await sha(stable(sig(js))) : 'ERR';
      G2.reqs.push({ i, id: s.id, kind: s.kind, reference: s.reference, method: 'POST', path: '/api/diagnose/score', body, status, ms, at: new Date().toISOString(), text }); } }
  await Promise.all([worker(), worker(), worker()]);
  const blocks = []; for (let i = 0; i < G2.h.length; i += 50) blocks.push(await sha(G2.h.slice(i, i + 50).join('')));
  G2.blockMatch = blocks.map((b, k) => b === BLOCKS[k]); G2.allMatch = G2.blockMatch.every(x => x) && blocks.length === BLOCKS.length;
  G2.non200 = G2.http.filter(s => s !== 200).length; G2.status = 'done'; G2.finishedAt = new Date().toISOString();
}
run().catch(e => { G2.status = 'error'; G2.errors.push(String(e && e.stack || e)); });
return 'started';
})()
