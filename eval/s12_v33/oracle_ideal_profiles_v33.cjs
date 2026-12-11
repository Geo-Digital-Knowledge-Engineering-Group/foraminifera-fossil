// Offline v33 oracle signatures for the 75 ideal profiles (same construction as eval/crawl_v33_api.cjs)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = process.argv[2];
const DATA = path.join(ROOT, 'api', 'data');
const { scoreGenera } = require(path.join(ROOT, 'api', 'src', 'services', 'scoring'));
const { buildIdealProfiles } = require(path.join(ROOT, 'eval', 'crawl_v33_api.cjs'));
const rd = n => JSON.parse(fs.readFileSync(path.join(DATA, n), 'utf8'));
function buildLocalGeneraMap(moduleFilter) {
  const rules = rd('rule_chr_mapping.json');
  const allGenera = ['agglutinated', 'porcelaneous', 'hyaline'].flatMap(m => rd(`genera_${m}.json`).genera);
  const gm = {};
  for (const g of allGenera) { if (moduleFilter && g.module !== moduleFilter) continue;
    gm[g.genus] = { genus: g.genus, module: g.module, flag: g.flag || null, taxonomicReviewRequired: (g.system_flags || []).some(f => f.includes('taxonomicReviewRequired = TRUE')), rules: [] }; }
  const levelMap = { M: 'MANDATORY', D: 'DIAGNOSTIC', S: 'SUPPORTING', C: 'CONTRADICTORY' };
  for (const r of rules) { if (!gm[r.genus]) continue;
    gm[r.genus].rules.push({ rule_key: r.rule_key, matchMode: r.match_mode || 'ALL', level: levelMap[r.level] || r.level, text: r.text,
      mappings: (r.mappings || []).filter(m => m.chr_id && m.value).map(m => ({ chrId: m.chr_id, value: m.value, confidence: m.confidence })) }); }
  return gm;
}
const canon = l => String(l).replace(/\[([^\]]+)\]$/, (_, x) => '[' + x.split(',').map(s => s.trim()).sort().join(', ') + ']');
const sig = p => ({ status: p.status, identification: p.identification, sectionWarning: p.sectionWarning || null,
  ranking: (p.ranking || []).map(r => ({ genus: r.genus, score: r.score, matchedCount: (r.matchedEvidence || []).length, contradictionsCount: (r.contradictions || []).length })),
  excluded: (p.excluded || []).map(e => ({ genus: e.genus, mandatoryViolated: (e.mandatoryViolated || []).map(canon).sort() })).sort((a, b) => a.genus.localeCompare(b.genus)) });
const stable = o => Array.isArray(o) ? '[' + o.map(stable).join(',') + ']' : (o && typeof o === 'object') ? '{' + Object.keys(o).sort().map(k => JSON.stringify(k) + ':' + stable(o[k])).join(',') + '}' : JSON.stringify(o);
const maps = Object.fromEntries(['AGGLUTINATED', 'PORCELANEOUS', 'HYALINE'].map(m => [m, buildLocalGeneraMap(m)]));
const out = buildIdealProfiles().map(p => { const s = sig(scoreGenera(p.observations, maps[p.module]));
  const rank = s.ranking.findIndex(r => r.genus === p.genus); const top = s.ranking[0];
  const tied = top ? s.ranking.filter(r => r.score === top.score).map(r => r.genus) : [];
  return { genus: p.genus, module: p.module, h: crypto.createHash('sha256').update(stable(s)).digest('hex'), status: s.status,
    first_alone: !!top && top.genus === p.genus && tied.length === 1,
    top3_shared: rank >= 0 && s.ranking.filter(r => r.score > s.ranking[rank].score).length < 3,
    excluded_self: s.excluded.some(e => e.genus === p.genus) }; });
fs.writeFileSync(process.argv[3], JSON.stringify(out));
console.log(out.length, 'first_alone', out.filter(x => x.first_alone).length, 'top3', out.filter(x => x.top3_shared).length, 'self-excl', out.filter(x => x.excluded_self).length);
