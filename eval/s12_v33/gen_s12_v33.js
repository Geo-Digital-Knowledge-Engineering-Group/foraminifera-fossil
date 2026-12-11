// S12-v33 seeded observation-set generator (reconstructed from the Section VIII-H description; new protocol).
// Pure function: identical source runs in Node and in the browser.
function genS12v33(D) {
  const SEED = 20261211;
  const IMPL = {"CHR_11:WELL_DEVELOPED":[["CHR_11","PRESENT"]],"CHR_11:WEAKLY_DEVELOPED":[["CHR_11","PRESENT"]],"CHR_14:STRONG":[["CHR_14","PRESENT"]],"CHR_14:WEAK":[["CHR_14","PRESENT"]],"CHR_15:WELL_DEVELOPED":[["CHR_15","PRESENT"]],"CHR_15:WEAKLY_DEVELOPED":[["CHR_15","PRESENT"]],"CHR_17:STRONG":[["CHR_17","PRESENT"]],"CHR_17:WEAK":[["CHR_17","PRESENT"]],"CHR_09:PLANISPIRAL_TO_BISERIAL":[["CHR_06","PLANISPIRAL"],["CHR_05","BISERIAL"]],"CHR_09:PLANISPIRAL_TO_UNISERIAL":[["CHR_06","PLANISPIRAL"],["CHR_05","UNISERIAL"]],"CHR_09:BISERIAL_TO_UNISERIAL":[["CHR_05","BISERIAL"],["CHR_05","UNISERIAL"]],"CHR_09:TRISERIAL_TO_BISERIAL":[["CHR_05","TRISERIAL"],["CHR_05","BISERIAL"]],"CHR_09:TRISERIAL_TO_UNISERIAL":[["CHR_05","TRISERIAL"],["CHR_05","UNISERIAL"]]};
  const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const fnv = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const NEUTRAL = new Set(['NOT_OBSERVABLE', 'UNCERTAIN', 'UNKNOWN']);
  const vocab = Object.fromEntries(D.characters.map(c => [c.id, c.values.filter(v => !NEUTRAL.has(v))]));
  const MODS = ['AGGLUTINATED', 'PORCELANEOUS', 'HYALINE'];
  const pri = { M: 0, D: 1, S: 2 };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const ideal = (g) => {
    const obs = { CHR_01: { value: g.module, state: 'PRESENT' } };
    const gr = D.rules.filter(r => r.genus === g.genus && r.level !== 'C').sort((a, b) => (pri[a.level] ?? 9) - (pri[b.level] ?? 9));
    for (const r of gr) for (const m of (r.mappings || [])) { if (!m.chr_id || !m.value || m.chr_id === 'CHR_01') continue; if (!obs[m.chr_id]) obs[m.chr_id] = { value: m.value, state: 'PRESENT' }; }
    return obs;
  };
  const sets = [];
  const add = (kind, ref, obs, tag) => sets.push({ id: kind + ':' + ref + (tag ? ':' + tag : ''), kind, reference: ref, observations: obs });
  for (const g of D.genera) add('ideal', g.genus, ideal(g));
  for (const f of [25, 50, 75]) for (const g of D.genera) for (const s of [1, 2, 3]) {
    const base = ideal(g); const chars = Object.keys(base).filter(c => c !== 'CHR_01').sort();
    const k = Math.round(chars.length * f / 100); const rnd = mulberry32(fnv(SEED + '|' + g.genus + '|' + f + '|' + s));
    const a = chars.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    const obs = clone(base); for (const c of a.slice(0, k)) obs[c] = { value: null, state: 'NOT_OBSERVABLE' };
    add('mask' + f, g.genus, obs, 's' + s);
  }
  for (const g of D.genera) {
    const r = D.rules.find(r => r.genus === g.genus && r.level === 'M' && (r.match_mode || 'ALL') !== 'ANY' && (r.mappings || []).some(m => m.chr_id && m.value && m.chr_id !== 'CHR_01'));
    if (!r) continue;
    const c = r.mappings.find(m => m.chr_id && m.value && m.chr_id !== 'CHR_01').chr_id;
    const P = new Set(r.mappings.filter(m => m.chr_id === c && m.value).map(m => m.value));
    const v = vocab[c].find(x => !P.has(x) && !(IMPL[c + ':' + x] || []).some(([cc, vv]) => cc === c && P.has(vv)));
    if (!v) continue;
    const obs = ideal(g); obs[c] = { value: v, state: 'PRESENT' }; add('mandatory', g.genus, obs, r.rule_key);
  }
  for (const g of D.genera) {
    const r = D.rules.find(r => r.genus === g.genus && r.level === 'C' && (r.mappings || []).some(m => m.chr_id && m.value && m.chr_id !== 'CHR_01'));
    if (!r) continue;
    const obs = ideal(g); const seen = new Set();
    for (const m of r.mappings) { if (!m.chr_id || !m.value || m.chr_id === 'CHR_01' || seen.has(m.chr_id)) continue; seen.add(m.chr_id); obs[m.chr_id] = { value: m.value, state: 'PRESENT' }; }
    add('contradictory', g.genus, obs, r.rule_key);
  }
  for (const g of D.genera) { const obs = ideal(g); obs.CHR_01 = { value: MODS[(MODS.indexOf(g.module) + 1) % 3], state: 'PRESENT' }; add('wrongwall', g.genus, obs); }
  D.paths.forEach((p, i) => { const obs = {}; for (const kv of p.observations.split(';')) { const [c, v] = kv.trim().split('='); if (c && v) obs[c] = { value: v, state: 'PRESENT' }; } add('path', p.leaf_genus, obs, 'P' + String(i + 1).padStart(3, '0')); });
  return sets;
}
if (typeof module !== 'undefined') module.exports = { genS12v33 };
