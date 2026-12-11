"""Compose Figure 3 (v33, live) from four unedited live screenshots: crops + 2x2 arrangement only.
Each panel = one rectangular crop of its screenshot + one rectangular crop of the footer bar of the SAME
screenshot (release label), placed below a thin rule. All crops share one scale factor."""
import json, sys, hashlib
from PIL import Image, ImageDraw, ImageFont
SRC = sys.argv[1]; OUT = sys.argv[2]
DPI = 450; WIDTH_IN = 6.9
S = 2  # device scale factor of the screenshots
panels = {  # css-px crop boxes (x0, y0, x1, y1) of main region
 'a': ('Figure_3a_Rhabdammina_Wizard.png', (0, 0, 1352, 1060)),
 'b': ('Figure_3b_Rhabdammina_WoRMS.png', (330, 0, 1320, 695)),
 'c': ('Figure_3c_ScenarioA_Ranking.png', (0, 0, 1352, 1310)),
 'd': ('Figure_3d_ScenarioA_Exclusions.png', (530, 0, 1215, 785)),
}
FOOT_X = (938, 1112); FOOT_TOP, FOOT_BOT = 50, 18  # css px; strip taken from the bottom of the same screenshot
GUT_IN, ROWGAP_IN, LABEL_IN, RULE_GAP_IN = 0.12, 0.10, 0.16, 0.035
W = int(WIDTH_IN * DPI); gut = int(GUT_IN * DPI); colw = (W - gut) // 2
scale = colw / (1352 * S)   # uniform scale: widest crop fills a column
def px(v): return int(round(v))
crops, meta = {}, {}
for k, (fn, box) in panels.items():
    im = Image.open(f'{SRC}/{fn}').convert('RGB')
    x0, y0, x1, y1 = [v * S for v in box]
    main = im.crop((x0, y0, x1, y1))
    H = im.height
    foot = im.crop((FOOT_X[0] * S, H - FOOT_TOP * S, FOOT_X[1] * S, H - FOOT_BOT * S))
    m = main.resize((px(main.width * scale), px(main.height * scale)), Image.LANCZOS)
    f = foot.resize((px(foot.width * scale), px(foot.height * scale)), Image.LANCZOS)
    crops[k] = (m, f)
    meta[k] = dict(source=fn, source_sha256=hashlib.sha256(open(f'{SRC}/{fn}', 'rb').read()).hexdigest(),
                   source_size=im.size, main_crop_px=[x0, y0, x1, y1], footer_crop_px=[FOOT_X[0]*S, H-FOOT_TOP*S, FOOT_X[1]*S, H-FOOT_BOT*S])
rule_gap = int(RULE_GAP_IN * DPI); lab = int(LABEL_IN * DPI)
def ph(k):
    m, f = crops[k]; return lab + m.height + rule_gap * 2 + f.height
row1 = max(ph('a'), ph('b')); row2 = max(ph('c'), ph('d'))
Ht = row1 + int(ROWGAP_IN * DPI) + row2
canvas = Image.new('RGB', (W, Ht), 'white'); d = ImageDraw.Draw(canvas)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf', int(9 / 72 * DPI))
except Exception: font = ImageFont.load_default()
pos = {'a': (0, 0), 'b': (colw + gut, 0), 'c': (0, row1 + int(ROWGAP_IN * DPI)), 'd': (colw + gut, row1 + int(ROWGAP_IN * DPI))}
for k, (x, y) in pos.items():
    m, f = crops[k]
    d.text((x, y), f'({k})', fill='black', font=font)
    yy = y + lab
    canvas.paste(m, (x, yy)); d.rectangle([x, yy, x + m.width - 1, yy + m.height - 1], outline=(190, 190, 190), width=2)
    yy += m.height + rule_gap
    d.line([x, yy, x + m.width - 1, yy], fill=(150, 150, 150), width=2)
    yy += rule_gap
    fx = x + m.width - f.width  # right-aligned under its panel
    canvas.paste(f, (fx, yy)); d.rectangle([fx, yy, fx + f.width - 1, yy + f.height - 1], outline=(190, 190, 190), width=2)
canvas.save(OUT + '.png', dpi=(DPI, DPI))
canvas.save(OUT + '.pdf', resolution=DPI)
info = dict(width_px=W, height_px=Ht, dpi=DPI, width_in=W / DPI, height_in=round(Ht / DPI, 3), uniform_scale=scale, panels=meta,
            method='rectangular crops of the unedited live screenshots and their own footer bar, uniform scaling (Lanczos), 2x2 arrangement; no pixel edits')
json.dump(info, open(OUT + '_receipt.json', 'w'), indent=2)
print(json.dumps({k: v for k, v in info.items() if k != 'panels'}))
