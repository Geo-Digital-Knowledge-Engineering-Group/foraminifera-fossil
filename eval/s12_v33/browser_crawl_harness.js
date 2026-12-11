// GeoKnow v33 live black-box crawl, run in the author's Chrome (Claude in Chrome javascript_tool)
// on a tab at https://geoknow.asrlab.cloud/tani, December 11, 2026, 16:55-17:04 UTC.
// Mirrors eval/crawl_v33_api.cjs (--with-probe-a2) and adds 70 repeated requests and a 75-genus WoRMS check.
// Master files are fetched from GitHub at the pinned commit and hashed in the browser (must equal /api/health dataSha256).
// The oracle comparison of probe_A2 is done by SHA-256 of key-sorted compact signatures (see oracle_ideal_profiles_v33.cjs).
(() => {
const BASE = 'https://foraminifera-fossil.onrender.com';
const COMMIT = '00be0a7376faeb662629dc2d5e99f7df0697068b';
const RAW = 'https://raw.githubusercontent.com/datkanber/foraminifera-fossil/' + COMMIT + '/api/data/';
const FILES = ["characters.json","decision_tree_agglutinated.json","decision_tree_hyaline.json","decision_tree_porcelaneous.json","expert_validation_schema.json","genera_agglutinated.json","genera_hyaline.json","genera_porcelaneous.json","rule_chr_mapping.json","taxon_environment.json","taxonomic_validation.json"];
const G = window.__geo = { startedAt: new Date().toISOString(), status: 'running', phase: 'boot', reqs: [], checks: {}, errors: [], userAgent: navigator.userAgent, origin: location.origin, masterCommit: COMMIT };
let seq = 0;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function boot() {
  const enc = new TextEncoder(); const parts = []; const data = {};
  for (const f of FILES) { const r = await fetch(RAW + f, { cache: 'no-store' }); const buf = new Uint8Array(await r.arrayBuffer()); data[f] = JSON.parse(new TextDecoder().decode(buf)); parts.push(enc.encode(f), new Uint8Array([0]), buf, new Uint8Array([0])); }
  let n = 0; for (const p of parts) n += p.length; const all = new Uint8Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  G.masterSha256 = hex(await crypto.subtle.digest('SHA-256', all));
  const rules = data['rule_chr_mapping.json']; const allG = ['agglutinated', 'porcelaneous', 'hyaline'].flatMap(m => data['genera_' + m + '.json'].genera);
  const pri = { M: 0, D: 1, S: 2 }; const profiles = [];
  for (const g of allG) { const obs = { CHR_01: { value: g.module, state: 'PRESENT' } }; const gr = rules.filter(r => r.genus === g.genus && r.level !== 'C').sort((a, b) => (pri[a.level] ?? 9) - (pri[b.level] ?? 9));
    for (const r of gr) for (const m of (r.mappings || [])) { if (!m.chr_id || !m.value || m.chr_id === 'CHR_01') continue; if (!obs[m.chr_id]) obs[m.chr_id] = { value: m.value, state: 'PRESENT' }; }
    profiles.push({ genus: g.genus, module: g.module, observations: obs }); }
  G.profilesSha256 = hex(await crypto.subtle.digest('SHA-256', enc.encode(JSON.stringify(profiles))));
  G.PROFILES = profiles; G.GENERA = allG.map(g => g.genus);
}
async function call(phase, method, path, body, raw) {
  const t0 = performance.now(); const i = seq++; const opts = { method, cache: 'no-store', headers: {} };
  if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = raw ? body : JSON.stringify(body); }
  let status = 0, ctype = '', text = '', err = null;
  try { const r = await fetch(BASE + path, opts); status = r.status; ctype = r.headers.get('content-type') || ''; text = await r.text(); } catch (e) { err = String(e); }
  const ms = performance.now() - t0; let json = null; try { json = JSON.parse(text); } catch {}
  G.reqs.push({ i, phase, method, path, body: body === undefined ? null : (raw ? body : JSON.stringify(body)), status, ctype, ms: Math.round(ms * 10) / 10, at: new Date().toISOString(), text, err });
  return { status, ctype, text, json, ms, err };
}
function canon(line) { return String(line).replace(/\[([^\]]+)\]$/, (_, x) => '[' + x.split(',').map(s => s.trim()).sort().join(', ') + ']'); }
function sig(p) { return { status: p.status, identification: p.identification, sectionWarning: p.sectionWarning || null, ranking: (p.ranking || []).map(r => ({ genus: r.genus, score: r.score, matchedCount: (r.matchedEvidence || []).length, contradictionsCount: (r.contradictions || []).length })), excluded: (p.excluded || []).map(e => ({ genus: e.genus, mandatoryViolated: (e.mandatoryViolated || []).map(canon).sort() })).sort((a, b) => a.genus.localeCompare(b.genus)) }; }
function check(name, ok, detail) { G.checks[name] = { ok: !!ok, detail: detail === undefined ? null : detail }; }
async function run() {
  await boot();
  G.phase = 'health';
  const h = await call('health', 'GET', '/api/health');
  check('health', h.status === 200 && h.json && h.json.status === 'ok' && h.json.release.tag === 'v33' && h.json.api.dataSha256 === h.json.graph.dataSha256 && h.json.api.dataSha256 === G.masterSha256, h.json);
  G.phase = 'crawl';
  const visited = new Set(), genera = new Set(), outcomes = new Set(); const queue = []; let edges = 0, edgeFail = 0, coiled = null, uncoiled = null, missingKey = 0;
  for (const m of ['AGGLUTINATED', 'PORCELANEOUS', 'HYALINE']) { const e = await call('crawl', 'POST', '/api/diagnose/question/entry', { module: m }); if (e.status !== 200 || !e.json || e.json.nodeType !== 'question') { edgeFail++; continue; } if (!visited.has(e.json.node.id)) { visited.add(e.json.node.id); queue.push(e.json.node); } }
  while (queue.length) { const qn = queue.shift(); for (const a of (qn.answers || [])) { if (!a.answerKey) { missingKey++; continue; } const s = await call('crawl', 'POST', '/api/diagnose/question', { nodeId: qn.id, answerKey: a.answerKey }); edges++; if (s.status !== 200 || !s.json) { edgeFail++; continue; }
      if (qn.id === 'AGG_Q2A' && a.answerKey === 'AGG_Q2A.TUBULAR_COILED') coiled = s.json.node && s.json.node.id; if (qn.id === 'AGG_Q2A' && a.answerKey === 'AGG_Q2A.TUBULAR_UNCOILED') uncoiled = s.json.node && s.json.node.id;
      if (s.json.nodeType === 'question') { if (!visited.has(s.json.node.id)) { visited.add(s.json.node.id); queue.push(s.json.node); } } else if (s.json.nodeType === 'genus') genera.add(s.json.node.name); else if (s.json.nodeType === 'outcome') outcomes.add(s.json.node.id); else edgeFail++; } }
  G.crawl = { questions: visited.size, genera: genera.size, outcomes: outcomes.size, edges, edgeFail, missingKey, coiled, uncoiled, hasAGG_Q3C: visited.has('AGG_Q3C'), ammodiscus: genera.has('Ammodiscus'), glomospira: genera.has('Glomospira'), questionIds: [...visited].sort(), generaReached: [...genera].sort() };
  check('crawl_78_75', visited.size === 78 && genera.size === 75 && edgeFail === 0 && missingKey === 0 && coiled === 'AGG_Q3C' && uncoiled === 'AGG_Q3B');
  const c409 = await call('crawl', 'POST', '/api/diagnose/question', { nodeId: 'AGG_Q2A', answerValue: 'TUBULAR' });
  check('legacy_409', c409.status === 409 && JSON.stringify(((c409.json || {}).matchingAnswerKeys || []).slice().sort()) === JSON.stringify(['AGG_Q2A.TUBULAR_COILED', 'AGG_Q2A.TUBULAR_UNCOILED']), { status: c409.status, keys: (c409.json || {}).matchingAnswerKeys });
  G.phase = 'neutral'; let nPass = 0; const nFail = [];
  for (const qid of ['START', ...[...visited].sort()]) { const pair = {}; for (const st of ['NOT_OBSERVABLE', 'UNCERTAIN']) { const r = await call('neutral', 'POST', '/api/diagnose/question', { nodeId: qid, answerValue: st });
      const ok = r.status === 200 && r.json && r.json.nodeType === 'outcome' && r.json.neutralState === st && r.json.node && (r.json.node.reachableGenera || []).length > 0 && (r.json.node.availableBranches || []).length > 0 && (qid === 'START' || r.json.node.reachableGenera.every(g => !!g.module));
      if (ok) nPass++; else nFail.push([qid, st, r.status]); pair[st] = r.json; }
    if (pair.NOT_OBSERVABLE && pair.UNCERTAIN && pair.NOT_OBSERVABLE.node && pair.UNCERTAIN.node && (JSON.stringify(pair.NOT_OBSERVABLE.node.reachableGenera) !== JSON.stringify(pair.UNCERTAIN.node.reachableGenera) || JSON.stringify(pair.NOT_OBSERVABLE.node.availableBranches) !== JSON.stringify(pair.UNCERTAIN.node.availableBranches))) nFail.push([qid, 'pair-differs']); }
  G.neutral = { pass: nPass, total: 2 * (visited.size + 1), fail: nFail }; check('neutral_158', nPass === 158 && nFail.length === 0, G.neutral);
  G.phase = 'validation'; const S = (b, raw) => call('validation', 'POST', '/api/diagnose/score', b, raw); const V = {};
  let r = await S({ observations: {} }); V.N06 = { status: r.status, active: r.json && r.json.ranking && r.json.ranking.length, excluded: r.json && r.json.excluded && r.json.excluded.length }; V.N06.ok = r.status === 200 && V.N06.active === 75 && V.N06.excluded === 0;
  const bad = { N07: { observations: { CHR_999: { value: 'YES', state: 'PRESENT' } } }, N08: { observations: { CHR_01: { value: 'PLANISPIRAL', state: 'PRESENT' } } }, N09: { observations: { CHR_01: { value: 'HYALINE', state: 'MAYBE' } } }, N10: { observations: ['CHR_01'] }, N11: { observations: {}, module: 'PLANKTIC' }, N12: { observations: { CHR_11: { value: 'PRESENT', state: 'ABSENT' } } } };
  for (const [k, b] of Object.entries(bad)) { r = await S(b); V[k] = { status: r.status, field: r.json && r.json.field, json: /application\/json/i.test(r.ctype), ok: r.status === 400 && !!(r.json && r.json.field) }; }
  r = await S({ observations: { CHR_01: { value: 'AGGLUTINATED', state: 'PRESENT' }, CHR_02: { value: 'STELLATE', state: 'PRESENT' }, CHR_03: { value: 'PRESENT', state: 'PRESENT' }, CHR_04: { value: 'UNDIVIDED', state: 'PRESENT' }, CHR_05: { value: 'ANNULAR', state: 'PRESENT' } } });
  V.N13 = { status: r.status, outcome: r.json && r.json.status, ok: r.status === 200 && r.json && r.json.status === 'NO_MATCH_WITHIN_CORE_TAXA' };
  const a1 = await S({ observations: { CHR_01: { value: 'UNCERTAIN', state: 'PRESENT' } } }); const b1 = await S({ observations: { CHR_01: { value: 'UNCERTAIN' } } });
  V.N14 = { forms: [a1, b1].map(x => ({ status: x.status, module: x.json && x.json.module, active: x.json && x.json.ranking && x.json.ranking.length, excluded: x.json && x.json.excluded && x.json.excluded.length })) }; V.N14.ok = V.N14.forms.every(f => f.status === 200 && f.module === null && f.active === 75 && f.excluded === 0);
  r = await S('{bad json', true); V.N15 = { status: r.status, ctype: r.ctype, ok: r.status === 400 && /application\/json/i.test(r.ctype) && !!r.json && r.json.success === false };
  G.validation = V; check('N06_N15', Object.values(V).every(v => v.ok), V);
  G.phase = 'probeA2'; G.probeA2 = [];
  for (const p of G.PROFILES) { const x = await call('probeA2', 'POST', '/api/diagnose/score', { observations: p.observations }); G.probeA2.push({ genus: p.genus, module: p.module, status: x.status, sig: x.json ? sig(x.json) : null }); }
  G.phase = 'repeat';
  const scenA = { observations: { CHR_01: { value: 'AGGLUTINATED', state: 'PRESENT' }, CHR_03: { value: 'ABSENT', state: 'PRESENT' }, CHR_04: { value: 'UNDIVIDED', state: 'PRESENT' }, CHR_06: { value: 'PLANISPIRAL', state: 'PRESENT' }, CHR_07: { value: 'SINGLE_PLANE', state: 'PRESENT' } } };
  const bodies = new Set(); const times = [];
  for (let k = 0; k < 70; k++) { const x = await call('repeat', 'POST', '/api/diagnose/score', scenA); bodies.add(x.text); times.push(x.ms); }
  const st = times.slice().sort((p, q) => p - q); const last = G.reqs[G.reqs.length - 1]; let sa = null; try { sa = JSON.parse(last.text); } catch {}
  G.repeat = { n: 70, distinctBodies: bodies.size, medianMs: Math.round((st[34] + st[35]) / 2), minMs: Math.round(st[0]), maxMs: Math.round(st[69]), scenarioA: sa ? { status: sa.status, top: sa.ranking[0].genus, score: sa.ranking[0].score, runnerUp: sa.ranking[1] && [sa.ranking[1].genus, sa.ranking[1].score], excluded: sa.excluded.length } : null };
  check('repeat_70', bodies.size === 1, G.repeat);
  G.phase = 'worms'; G.worms = [];
  for (const g of G.GENERA) { const x = await call('worms', 'GET', '/api/taxa/profile?name=' + encodeURIComponent(g)); G.worms.push({ genus: g, http: x.status, availability: x.json && x.json.availability, taxonomy: x.json && x.json.taxonomy }); }
  G.phase = 'health_end'; const h2 = await call('health_end', 'GET', '/api/health'); G.healthEnd = h2.json;
  G.phase = 'done'; G.status = 'done'; G.finishedAt = new Date().toISOString();
}
run().catch(e => { G.status = 'error'; G.errors.push(String(e && e.stack || e)); });
return 'started ' + G.startedAt;
})()
// Post-run (separate javascript_tool call): per-genus SHA-256 of stable(sig) compared with the offline oracle hashes
// in oracle_ideal_profiles_v33_offline.json -> 75/75 exact matches; WoRMS rows hashed and compared with
// eval/results/v33_worms_verification.json -> identical.
