"""Original decorative fictional fleet display plates: no engineering measurements."""
import json, html
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
hulls=json.loads((ROOT/'src/data/fleet_command.json').read_text())['hulls']
personal=json.loads((ROOT/'src/data/ship_visual_catalog.json').read_text())
by_model={s['model']:s for s in personal}
# Reuse known visual families where the game design identifies the same model.
# Other entries use bespoke non-reference artistic silhouette concepts.
families={
'aurek_striker_wing':'aurek','n1_royal_flight':'n1','arc170_clone_wing':'arc170',
'xwing_rogue_squadron':'xwing','tie_interceptor_wing':'tieinterceptor',
'venator_flagship':'venator','mc80_mon_cal_cruiser':'mc80','arc170_heavy_wing':'arc170',
'bwing_assault_squadron':'bwing','dreadnought_heavy_cruiser_hull':'dreadnought',
}
# Original decorative silhouettes for non-overlapping hull families.
shapes={
'thranta_republic_corvette': 'M160 20L138 38 128 78 102 98 97 130 128 149 192 149 223 130 218 98 192 78 182 38Z',
'cr90_corellian_corvette':'M123 22Q160 4 197 22L206 44 178 53 180 100 217 109 222 151 98 151 103 109 140 100 142 53 114 44Z',
'raider_ii_corvette':'M160 15L112 66 64 109 78 150 242 150 256 109 208 66Z',
'munificent_frigate':'M160 12L135 39 117 37 90 71 113 94 78 133 104 151 216 151 242 133 207 94 230 71 203 37 185 39Z',
'nebulon_b_frigate':'M160 14L119 34 118 76 147 88 149 107 120 115 112 151 208 151 200 115 171 107 173 88 202 76 201 34Z',
'arquitens_light_cruiser':'M160 14L123 58 71 119 97 150 223 150 249 119 197 58 183 41 180 67 140 67 137 41Z',
'quasar_fire_carrier':'M160 18L110 52 84 136 100 151 220 151 236 136 210 52Z',
'acclamator_assault_ship':'M160 10L44 145 77 153 243 153 276 145Z',
'hammerhead_dreadnaught':'M104 18H216L232 46 189 61 190 97 218 134 205 151H115L102 134 130 97 131 61 88 46Z',
'imperial_star_destroyer':'M160 10L28 151H292Z',
'resurgent_battlecruiser':'M160 10L89 84 32 146 116 152 160 137 204 152 288 146 231 84Z',
'interdictor_gravity_cruiser':'M160 16L62 138 92 151 228 151 258 138Z',
}
colors=['#8DC3D9','#D6A879','#EAC66D','#CC8590','#B6D3E5','#B2ACD6']
out=[]
target=ROOT/'public/art/fleet-ships'; target.mkdir(exist_ok=True)
for i,h in enumerate(hulls):
 ident,name=h['id'],h['name']; color=colors[i%len(colors)]; family=families.get(ident)
 status='concept'
 if family:
  source=by_model[family]
  # Existing plate silhouette, with original fleet livery and title. Keep design status conservative.
  original=(ROOT/'public'/source['art'][2:]).read_text()
  import re
  shape=re.search(r'<g transform="translate\(0 -1\) scale\(1 .97\)">(.*)</g>',original).group(1)
  # A flight denotes one model family, not an exact fleet composition.
 else:
  shape=f'<path class="body" d="{shapes[ident]}"/><path class="dark" d="M160 31L136 111 160 141 184 111Z"/><ellipse class="glass" cx="160" cy="64" rx="11" ry="15"/><path class="trim" d="M125 125L145 132 139 147 116 140ZM195 125L175 132 181 147 204 140Z"/>'
 label=html.escape(name)
 kind='FLEET MODEL FAMILY · ARTISTIC DISPLAY' if family else 'FLEET CATALOG CONCEPT · ARTISTIC DISPLAY'
 svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" role="img" aria-label="{label} — fictional artistic interpretation">
<title>{label} — fictional artistic interpretation</title>
<defs><radialGradient id="halo"><stop stop-color="{color}" stop-opacity=".25"/><stop offset="1" stop-color="#07121d" stop-opacity="0"/></radialGradient><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#263544" stroke-width=".6"/></pattern></defs>
<style>.body{{fill:#2b3d50;stroke:{color};stroke-width:1.8;stroke-linejoin:round}}.dark{{fill:#0d1925;stroke:{color};stroke-width:1.4;stroke-linejoin:round}}.glass{{fill:#75c7df;fill-opacity:.65;stroke:#b6e8ff}}.trim{{fill:{color};fill-opacity:.85;stroke:{color};stroke-width:1.1}}.line{{fill:none;stroke:{color};stroke-width:1.1}}</style>
<rect width="320" height="200" fill="#07121d"/><rect width="320" height="200" fill="url(#grid)"/><rect width="320" height="200" fill="url(#halo)"/>
<path d="M14 25V13H46M274 13H306V25M14 175V187H46M274 187H306V175" fill="none" stroke="{color}" stroke-width="1.3"/>
<g transform="translate(0 15)">{shape}</g>
<text x="8" y="9" fill="{color}" font-size="6.7" font-family="monospace">{kind}</text>
<text x="160" y="190" text-anchor="middle" fill="#D8E5F0" font-size="8" font-family="sans-serif">{label}</text>
</svg>'''
 (target/f'{ident}.svg').write_text(svg+'\n')
 out.append(dict(id=ident,name=name,model=family or ident,status=status,art=f'./art/fleet-ships/{ident}.svg'))
(ROOT/'src/data/fleet_ship_visual_catalog.json').write_text(json.dumps(out,indent=2)+'\n')
print(f'Created {len(out)} fleet plates')
