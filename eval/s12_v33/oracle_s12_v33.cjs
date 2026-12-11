const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = process.argv[2]; const OUT = process.argv[3];
const { genS12v33 } = require('./gen_s12_v33.js');
const rd = n => JSON.parse(fs.readFileSync(path.join(ROOT, 'api/data', n), 'utf8'));
const { scoreGenera } = require(path.join(ROOT, 'api/src/services/scoring'));
const D = { rules: rd('rule_chr_mapping.json'), characters: rd('characters.json').characters,
  genera: ['agglutinated', 'porcelaneous', 'hyaline'].flatMap(m => rd(`genera_${m}.json`).genera),
  paths: JSON.parse(fs.readFileSync(path.join(ROOT, 'client/src/assets/scs/revision_v33/paths.json'), 'utf8')) };
const sets = genS12v33(D);
const stable = o => Array.isArray(o) ? '[' + o.map(stable).join(',') + ']' : (o && typeof o === 'object') ? '{' + Object.keys(o).sort().map(k => JSON.stringify(k) + ':' + stable(o[k])).join(',') + '}' : JSON.stringify(o);
const H = s => crypto.createHash('sha256').update(s).digest('hex');
const setsHash = H(JSON.stringify(sets));
const levelMap = { M: 'MANDATORY', D: 'DIAGNOSTIC', S: 'SUPPORTING', C: 'CONTRADICTORY' };
const maps = {};
function gm(mod) { if (maps[mod]) return maps[mod]; const o = {};
  for (const g of D.genera) { if (mod && g.module !== mod) continue; o[g.genus] = { genus: g.genus, module: g.module, flag: g.flag || null, taxonomicReviewRequired: (g.system_flags || []).some(f => f.includes('taxonomicReviewRequired = TRUE')), rules: [] }; }
  for (const r of D.rules) { if (!o[r.genus]) continue; o[r.genus].rules.push({ rule_key: r.rule_key, matchMode: r.match_mode || 'ALL', level: levelMap[r.level] || r.level, text: r.text, mappings: (r.mappings || []).filter(m => m.chr_id && m.value).map(m => ({ chrId: m.chr_id, value: m.value, confidence: m.confidence })) }); }
  return (maps[mod] = o); }
const canon = l => String(l).replace(/\[([^\]]+)\]$/, (_, x) => '[' + x.split(',').map(s => s.trim()).sort().join(', ') + ']');
const sig = p => ({ status: p.status, identification: p.identification, sectionWarning: p.sectionWarning || null, ranking: (p.ranking || []).map(r => ({ genus: r.genus, score: r.score, matchedCount: (r.matchedEvidence || []).length, contradictionsCount: (r.contradictions || []).length })), excluded: (p.excluded || []).map(e => ({ genus: e.genus, mandatoryViolated: (e.mandatoryViolated || []).map(canon).sort() })).sort((a, b) => a.genus.localeCompare(b.genus)) });
const rows = sets.map(s => { const mod = s.observations.CHR_01 && s.observations.CHR_01.value; const r = sig(scoreGenera(s.observations, gm(mod)));
  const idx = r.ranking.findIndex(x => x.genus === s.reference); const top = r.ranking[0];
  return { id: s.id, kind: s.kind, ref: s.reference, h: H(stable(r)), status: r.status, top1alone: !!top && top.genus === s.reference && r.ranking.filter(x => x.score === top.score).length === 1,
    top3: idx >= 0 && r.ranking.filter(x => x.score > r.ranking[idx].score).length < 3, excludedRef: r.excluded.some(e => e.genus === s.reference),
    wrongConf: r.status === 'CONFIRMED_GENUS' && r.identification !== s.reference }; });
const blocks = []; for (let i = 0; i < rows.length; i += 50) blocks.push(H(rows.slice(i, i + 50).map(r => r.h).join('')));
const by = k => rows.filter(r => r.kind === k); const pct = (a, n) => +(100 * a / n).toFixed(1);
const m = {}; for (const k of ['ideal', 'mask25', 'mask50', 'mask75', 'mandatory', 'contradictory', 'wrongwall', 'path']) { const R = by(k);
  m[k] = { n: R.length, top1alone: pct(R.filter(r => r.top1alone).length, R.length), top3: pct(R.filter(r => r.top3).length, R.length), refExcluded: pct(R.filter(r => r.excludedRef).length, R.length), wrongConf: pct(R.filter(r => r.wrongConf).length, R.length), conf: pct(R.filter(r => r.status === 'CONFIRMED_GENUS').length, R.length), indet: pct(R.filter(r => r.status === 'INDETERMINATE').length, R.length), counts: { refExcluded: R.filter(r => r.excludedRef).length, wrongConf: R.filter(r => r.wrongConf).length, conf: R.filter(r => r.status === 'CONFIRMED_GENUS').length } }; }
fs.writeFileSync(OUT, JSON.stringify({ total: sets.length, setsHash, blocks, metrics: m, rows }, null, 1));
console.log(JSON.stringify({ total: sets.length, setsHash, nBlocks: blocks.length, metrics: Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { ...v, counts: undefined }])) }, null, 1));
