"""Deterministic original display art, not technical plans.
Shapes describe fictional craft for visual recognition, with no dimensions,
weapons layout, construction or operating instructions. Data status separates
reference-based treatments from interpretation and unverified catalog concepts.
"""
from pathlib import Path
import json,html,math
ROOT=Path(__file__).resolve().parent.parent
ships=json.loads((ROOT/'public/data/starships.json').read_text())
# Each geometry has its own silhouette; aliases share the underlying model with
# variant-specific livery, never a random generic craft photograph.
def p(d,c='body'):return f'<path class="{c}" d="{d}"/>'
def circle(x,y,r,c='body'):return f'<circle cx="{x}" cy="{y}" r="{r}" class="{c}"/>'
def ellipse(x,y,rx,ry,c='body'):return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" class="{c}"/>'
def rect(x,y,w,h,c='body',rx=2):return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" class="{c}"/>'
def mirror(shape):return shape+f'<g transform="translate(320 0) scale(-1 1)">{shape}</g>'
def fighter(wings,body='M160 18 Q168 38 171 74 L174 137 160 158 146 137 149 74 Q152 38 160 18Z'):
 return p(body)+mirror(p(wings))+ellipse(160,94,11,20,'glass')+p('M155 39 L160 28 165 39','trim')
def wedge(wide=False):
 return p('M160 10 L36 156 284 156Z' if wide else 'M160 12 L78 154 242 154Z')+p('M160 23 L160 151','line')+p('M146 81 L174 81 182 137 138 137Z','dark')
G={}
G['landspeeder']=p('M160 20 C117 20 100 54 105 108 L120 145 200 145 215 108 C220 54 203 20 160 20Z')+ellipse(160,82,34,23,'glass')+mirror(rect(83,99,24,50,'dark',9))+rect(147,133,26,18,'trim',6)
G['bike']=p('M160 17 L154 45 151 90 142 110 150 151 170 151 178 110 169 90 166 45Z')+mirror(p('M153 57 L120 22 120 16 157 34Z','dark'))+rect(151,75,18,37,'glass',6)+mirror(rect(137,116,11,27,'trim'))
G['z95']=fighter('M149 70 L69 92 50 132 139 120 149 100Z')+mirror(rect(119,95,17,45,'dark',8))
G['delta7']=p('M160 16 L107 147 213 147Z')+p('M160 22 L160 138','trim')+ellipse(160,118,14,20,'glass')+circle(142,101,7,'dark')
G['vector']=fighter('M151 80 L90 17 67 39 96 115 141 143Z','M160 10 L174 119 160 161 146 119Z')+mirror(p('M93 26 L107 69 100 100','trim'))
G['yt1300']=circle(160,103,59)+p('M112 69 L126 23 146 23 151 75ZM208 69 L194 23 174 23 169 75Z')+p('M207 85 L244 61 254 76 222 110Z')+ellipse(246,69,11,14,'glass')+circle(160,103,22,'dark')+circle(160,103,9,'trim')+p('M118 146 Q160 169 202 146','trim')
G['vcx']=p('M160 16 L99 47 69 119 103 153 217 153 251 119 221 47Z')+p('M160 21 L126 84 194 84Z','glass')+mirror(p('M101 53 L78 100 87 135 119 132 122 70Z','dark'))+rect(141,110,38,29,'trim',5)+mirror(circle(111,144,9,'glass'))
G['firespray']=p('M160 12 C128 12 116 38 115 63 L84 86 90 134 127 151 193 151 230 134 236 86 205 63 C204 38 192 12 160 12Z')+ellipse(160,42,23,20,'glass')+mirror(p('M116 72 L68 80 64 113 102 113 126 96Z','dark'))+p('M130 92 L190 92 199 136 121 136Z','trim')
G['xwing']=fighter('M151 65 L62 29 44 47 134 108 149 101Z')+mirror(p('M146 87 L56 143 74 160 154 109Z'))+mirror(circle(107,78,12,'dark')+circle(107,113,12,'dark'))+p('M157 47 L163 47 163 109 157 109Z','trim')
G['t70']=fighter('M151 65 L54 38 45 61 132 107 148 97Z')+mirror(p('M148 84 L52 140 74 153 152 109Z'))+mirror(p('M99 77 Q82 95 99 113 L114 107 114 83Z','dark'))+p('M155 38 L165 45 164 110 156 110Z','trim')
G['tieinterceptor']=mirror(p('M129 69 L64 16 38 26 64 83 38 140 67 150 129 105Z','dark')+p('M65 26 L92 78 61 140','trim')+p('M129 74 L144 80 144 96 129 102Z'))+circle(160,89,25)+circle(160,89,16,'glass')+p('M144 89H176M160 73V105','line')
G['gauntlet']=p('M160 16 L177 47 181 125 160 153 139 125 143 47Z')+mirror(p('M141 68 L68 16 41 38 80 141 135 120Z','dark')+p('M75 28 L112 83 93 123','trim'))+circle(160,85,28,'line')+ellipse(160,48,12,21,'glass')
G['naboo_yacht']=p('M160 13 C145 32 144 61 119 75 L34 101 45 116 126 107 Q141 151 160 161 Q179 151 194 107 L275 116 286 101 201 75 C176 61 175 32 160 13Z')+ellipse(160,79,18,26,'glass')+mirror(p('M115 80 L54 104 124 100','trim'))
G['fury']=p('M160 17 L181 53 207 140 160 158 113 140 139 53Z')+mirror(p('M139 58 L58 26 40 53 60 122 122 131 135 108Z','dark')+p('M59 41 L72 106 116 116','trim'))+ellipse(160,57,16,25,'glass')
G['defender']=p('M160 13 L124 29 104 63 96 114 113 152 207 152 224 114 216 63 196 29Z')+p('M160 19 L133 54 187 54Z','glass')+mirror(rect(108,111,27,42,'dark',8))+p('M160 30 V150','trim')
G['razor']=p('M160 17 Q132 20 122 59 L120 134 200 134 198 59 Q188 20 160 17Z')+ellipse(160,39,20,17,'glass')+mirror(rect(79,39,26,111,'body',13)+circle(92,46,12,'dark')+p('M105 72 L124 77 124 111 105 106Z'))+rect(137,93,46,35,'dark',3)
G['ebon']=circle(160,96,61)+p('M114 63 L99 25 121 19 150 61ZM206 63 L221 25 199 19 170 61Z')+ellipse(160,58,19,13,'glass')+mirror(rect(103,108,24,38,'dark',6))+p('M133 108L187 108 184 140 136 140Z','trim')
G['hammerhead']=p('M102 15 L218 15 230 48 189 58 182 105 209 133 199 155 121 155 111 133 138 105 131 58 90 48Z')+rect(108,25,104,17,'glass',7)+mirror(rect(123,119,23,31,'dark',8))+rect(150,58,20,73,'trim',4)
G['uwing']=p('M160 19 L190 42 204 101 190 148 130 148 116 101 130 42Z')+mirror(p('M137 70 L48 16 39 31 96 126 122 127Z')+rect(107,100,24,37,'dark',7))+ellipse(160,51,18,25,'glass')
G['tiedefender']=''.join(f'<g transform="rotate({angle} 160 90)">'+p('M148 66 L137 30 119 18 135 11 184 11 201 18 183 30 172 66Z','dark')+p('M160 18 V59','trim')+'</g>' for angle in (0,120,240))+circle(160,90,27)+circle(160,90,17,'glass')
G['silencer']=p('M160 15 L178 60 180 127 160 154 140 127 142 60Z')+mirror(p('M144 58 L61 13 34 29 78 81 34 135 61 151 144 113Z','dark')+p('M61 24 L92 78 62 139','trim'))+ellipse(160,77,12,30,'glass')
G['venator']=wedge(True)+p('M152 28 L168 28 172 151 148 151Z','trim')+mirror(rect(132,117,14,21,'glass',3))+mirror(p('M132 139L104 153H147Z','dark'))
G['mc80']=p('M160 13 C127 13 108 28 99 61 C72 71 70 115 108 137 C133 155 187 155 212 137 C250 115 248 71 221 61 C212 28 193 13 160 13Z')+ellipse(160,92,38,56,'dark')+mirror(ellipse(100,90,15,32)+ellipse(134,126,12,17,'trim'))+ellipse(160,30,20,13,'glass')
G['derriphan']=p('M160 13 L105 48 74 109 99 152 221 152 246 109 215 48Z')+mirror(p('M122 35 L79 42 50 107 79 126 103 104Z','dark'))+rect(144,40,32,86,'trim',1)+circle(160,28,10,'glass')
G['koros']=p('M160 17 L112 31 94 81 59 116 83 151 237 151 261 116 226 81 208 31Z')+rect(135,55,50,74,'dark',4)+mirror(ellipse(104,114,21,19,'trim'))+rect(150,27,20,26,'glass',5)
G['chaos']=fighter('M148 65 L85 20 62 38 97 93 134 128Z','M160 18 L183 80 178 147 142 147 137 80Z')+mirror(p('M85 31 L108 79 110 107','trim'))
G['scout']=p('M160 12 L135 39 119 124 160 153 201 124 185 39Z')+mirror(rect(93,65,21,59,'dark',8))+ellipse(160,53,25,21,'glass')+rect(139,107,42,29,'trim')
G['aurek']=fighter('M150 56 L87 18 64 32 91 126 130 139 147 105Z','M160 15 L174 56 181 134 160 156 139 134 146 56Z')+mirror(p('M87 29 L104 88 107 118','trim'))
G['interdictor']=p('M160 9 L97 42 62 130 92 153 228 153 258 130 223 42Z')+p('M160 19 L135 73 185 73Z','trim')+mirror(p('M102 53 L72 120 100 141 132 132 130 78Z','dark'))+ellipse(160,46,13,19,'glass')
G['fairwind']=p('M160 15 L132 45 91 58 76 125 109 148 211 148 244 125 229 58 188 45Z')+mirror(rect(91,88,31,45,'dark',8))+p('M160 24 L132 68 188 68Z','glass')+rect(141,110,38,28,'trim')
G['corsair']=p('M160 13 L126 37 102 91 69 112 88 151 232 151 251 112 218 91 194 37Z')+mirror(p('M116 46 L64 40 48 111 90 124 118 105Z','dark'))+p('M147 38 L173 38 183 136 137 136Z','trim')+ellipse(160,43,12,16,'glass')
G['crossfire']=fighter('M148 67 L52 35 42 56 61 99 46 133 83 150 134 112Z','M160 16 L178 60 178 129 160 156 142 129 142 60Z')+mirror(rect(104,92,16,36,'dark',7))
G['mynock']=p('M160 15 Q133 16 114 42 L75 79 73 128 122 152 198 152 247 128 245 79 206 42 Q187 16 160 15Z')+ellipse(160,38,26,14,'glass')+mirror(rect(85,89,30,39,'dark',8))+p('M134 108 H186 V144 H134Z','trim')
G['pellaeon']=p('M160 8 L111 54 24 151 296 151 209 54Z')+p('M160 18 L110 145 210 145Z','dark')+p('M146 64 H174 L182 108 H138Z','trim')+rect(139,60,42,17,'glass',3)
G['arc170']=fighter('M148 68 L40 49 35 85 136 112Z','M160 8 L176 39 183 133 160 162 137 133 144 39Z')+mirror(p('M143 96 L64 148 47 135 143 84Z')+rect(99,65,25,53,'dark',11))+ellipse(160,51,13,27,'glass')
G['n1']=p('M160 10 Q147 36 143 73 L141 120 160 166 179 120 177 73 Q173 36 160 10Z')+mirror(p('M147 70 L88 62 73 83 139 109Z')+p('M82 17 Q62 25 62 54 L72 119 82 155 92 119 102 54 Q102 25 82 17Z','trim')+ellipse(82,40,13,13,'dark'))+ellipse(160,79,14,24,'glass')+circle(160,108,7,'dark')
G['bwing']=p('M144 14 H176 L180 151 166 165 140 151Z')+circle(160,27,22)+circle(160,27,13,'glass')+rect(130,67,60,29,'dark',4)+mirror(p('M145 94 L48 99 45 111 145 115Z')+rect(49,101,20,9,'trim'))+rect(149,129,22,24,'trim')
G['phantom']=''.join(f'<g transform="rotate({a} 160 90)">'+p('M148 66 L130 30 119 17 143 15 184 21 177 43 171 67Z','dark')+p('M143 22 L163 53','trim')+'</g>' for a in (0,120,240))+p('M160 55 Q184 55 184 90 Q184 125 160 125 Q136 125 136 90 Q136 55 160 55Z')+ellipse(160,85,14,24,'glass')
G['fang']=fighter('M148 62 L78 18 64 35 101 123 141 131Z','M160 10 L172 40 179 137 160 156 141 137 148 40Z')+mirror(p('M95 39 L108 91 134 111','trim'))
G['dreadnought']=p('M160 10 Q132 12 124 32 L113 115 131 150 189 150 207 115 196 32 Q188 12 160 10Z')+mirror(p('M126 39 L94 65 95 123 120 139Z','dark')+rect(118,121,19,28,'trim',6))+p('M144 28 H176 L181 49 H139Z','glass')
# Catalog ID -> model geometry, visual continuity/status; these are depictions,
# not actual measured blueprints; obscure/custom entries are explicitly marked.
M=[
('landspeeder','reference','#D8A16C'),('bike','reference','#B99B7A'),('z95','reference','#BFC9D1'),('delta7','reference','#C65D4C'),('vector','reference','#D5B565'),
('yt1300','reference','#B5BFC9'),('vcx','reference','#D8C6A8'),('firespray','reference','#829782'),('xwing','reference','#D16D55'),('t70','reference','#62ACD7'),('tieinterceptor','reference','#9CB2C4'),
('gauntlet','reference','#6B96B8'),('naboo_yacht','reference','#D9E4EF'),('fury','legends','#D26866'),('defender','legends','#D9AC76'),('razor','reference','#B3BEC7'),('vcx','reference','#D99253'),
('naboo_yacht','reference','#BBDAE2'),('gauntlet','reference','#9EAD79'),('ebon','legends','#BB704B'),('hammerhead','reference','#CE6963'),('uwing','reference','#BFCBDB'),
('tiedefender','reference','#CC5D60'),('silencer','reference','#9A6F82'),('venator','reference','#CC5F54'),('mc80','reference','#DAB9A0'),('fury','legends','#A44A51'),('xwing','legends','#677995'),
('derriphan','legends','#B48169'),('koros','concept','#A7A9B3'),('chaos','legends','#C08566'),('scout','concept','#8AA7C3'),('aurek','legends','#D8B774'),('interdictor','legends','#AF766B'),
('ebon','legends','#A89886'),('fairwind','concept','#C2A87E'),('corsair','legends','#A77A76'),('crossfire','legends','#9FBCC3'),('mynock','legends','#9C8EA4'),('pellaeon','legends','#83A0B2'),
('arc170','reference','#D0675C'),('n1','reference','#E1BC52'),('bwing','reference','#CE7758'),('phantom','legends','#8298AF'),('fang','reference','#77A6BC'),('dreadnought','legends','#A2AFB5')
]
assert len(ships)==len(M)
out=[]
for ship,(model,status,color) in zip(ships,M):
  ident=ship['id'];name=ship['name'];shape=G[model]
  label={'reference':'LORE REFERENCE · ARTISTIC SILHOUETTE','legends':'LEGENDS · ARTISTIC INTERPRETATION','concept':'CATALOG CONCEPT · NO VERIFIED MODEL ART'}[status]
  svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" role="img" aria-label="{html.escape(name)} · {label}">
<title>{html.escape(name)} · {label}</title>
<defs><pattern id="grid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="#273848" stroke-width=".65"/></pattern><radialGradient id="glow"><stop stop-color="{color}" stop-opacity=".2"/><stop offset="1" stop-color="#07101b" stop-opacity="0"/></radialGradient></defs>
<style>.body{{fill:#213245;stroke:{color};stroke-width:1.7;stroke-linejoin:round}}.dark{{fill:#101b29;stroke:{color};stroke-width:1.4;stroke-linejoin:round}}.glass{{fill:#73cdeb;fill-opacity:.42;stroke:#c3e7fa;stroke-width:1.2}}.trim{{fill:{color};fill-opacity:.78;stroke:{color};stroke-width:1.1}}.line{{fill:none;stroke:{color};stroke-width:1.1}}</style>
<rect width="320" height="180" fill="#09121d"/><rect width="320" height="180" fill="url(#grid)"/><rect width="320" height="180" fill="url(#glow)"/>
<path d="M14 25V13H43M277 13H306V25M14 155V167H43M277 167H306V155" fill="none" stroke="{color}" stroke-width="1.3"/>
<g transform="translate(0 -1) scale(1 .97)">{shape}</g>
<text x="8" y="9" fill="{color}" font-size="6.3" font-family="monospace">{html.escape(label)}</text>
</svg>'''
  (ROOT/'public/art/ships'/f'{ident}.svg').write_text(svg+'\n')
  out.append({'id':ident,'name':name,'model':model,'status':status,'art':f'./art/ships/{ident}.svg'})
(ROOT/'src/data/ship_visual_catalog.json').write_text(json.dumps(out,indent=2)+'\n')
print('Created',len(out),'distinct catalog vehicle display illustrations.')

# Original vector drawings, based on official visual references where identified.
# Certain groups do not have a universally applicable emblem in the game's timeline;
# those receive an explicitly marked neutral game insignia instead of invented canon.
fac=json.loads((ROOT/'src/data/factions.json').read_text())
def cog(spokes,rot=0):
  # Radial hub & ring: Republic uses eight, Empire uses six.
  return '<circle cx="60" cy="60" r="50" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="60" cy="60" r="40" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="60" cy="60" r="14"/>'+''.join(f'<path d="M53 20H67L64 46H56Z" transform="rotate({rot+i*360/spokes} 60 60)"/>' for i in range(spokes))
def starbird():
 return '<path d="M60 12C54 28 49 39 40 47C37 38 29 30 18 25C27 41 29 51 28 63C27 77 35 88 43 92C30 86 11 75 11 54C11 45 14 38 18 32C-1 46 2 77 18 94C28 105 44 110 60 110C76 110 92 105 102 94C118 77 121 46 102 32C106 38 109 45 109 54C109 75 90 86 77 92C85 88 93 77 92 63C91 51 93 41 102 25C91 30 83 38 80 47C71 39 66 28 60 12ZM60 49C64 63 72 69 71 81C71 91 67 96 60 101C53 96 49 91 49 81C48 69 56 63 60 49Z" fill-rule="evenodd"/>'
def jedi():
 return '<path d="M60 8L64 46L78 53L64 60L60 106L56 60L42 53L56 46Z"/><path d="M53 72C34 64 17 40 10 20C9 44 20 67 42 82L53 85Z M52 88C34 84 20 74 13 64C16 83 31 99 52 104Z M67 72C86 64 103 40 110 20C111 44 100 67 78 82L67 85Z M68 88C86 84 100 74 107 64C104 83 89 99 68 104Z"/><path d="M60 36L63 45 72 48 63 51 60 60 57 51 48 48 57 45Z" fill="#fff"/>'
def hexagon():return '<path d="M60 8L105 34V86L60 112 15 86V34Z" fill="none" stroke="currentColor" stroke-width="5"/>'
def firstorder():return hexagon()+'<circle cx="60" cy="60" r="31" fill="none" stroke="currentColor" stroke-width="8"/>'+''.join(f'<path d="M56 24H64L62 49H58Z" transform="rotate({i*30} 60 60)"/>' for i in range(12))+'<circle cx="60" cy="60" r="9"/>'
def sith():return hexagon()+''.join(f'<path d="M60 11L72 34 62 48 60 43 58 48 48 34Z" transform="rotate({i*60} 60 60)"/>' for i in range(6))+'<path d="M60 44L73 60 60 76 47 60Z"/>'
def cis():return hexagon()+''.join(f'<path d="M60 16L77 26 64 44 60 40 56 44 43 26Z" transform="rotate({i*60} 60 60)"/>' for i in range(6))+'<path d="M60 45L73 52V68L60 75 47 68V52Z"/>'
def skull():return '<path d="M60 14Q38 14 36 38L29 62 15 85 10 104 28 101 43 80 42 65 50 73 50 102 60 114 70 102 70 73 78 65 77 80 92 101 110 104 105 85 91 62 84 38Q82 14 60 14ZM41 38L54 42 51 55 40 50ZM79 38L66 42 69 55 80 50ZM60 57L65 64 60 70 55 64Z" fill-rule="evenodd"/>'
def dawn():return '<circle cx="60" cy="60" r="47" fill="none" stroke="currentColor" stroke-width="8"/><path d="M23 72A37 37 0 0 1 97 72H23Z"/><path d="M24 78H96V87H24Z"/>'
def sun():return '<circle cx="60" cy="60" r="26"/>'+''.join(f'<path d="M60 7L68 31 60 37 52 31Z" transform="rotate({i*30} 60 60)"/>' for i in range(12))
def neutral(kind):
 shapes={
 'hutt_cartel':'<path d="M20 72Q17 32 60 32Q83 32 92 60Q99 73 109 70Q103 93 68 94H34Q22 91 20 72Z"/><circle cx="74" cy="43" r="4" fill="#10202e"/>',
 'pyke_syndicate':'<path d="M60 10L90 36 87 75 60 110 33 75 30 36Z"/><path d="M42 48L56 53 47 60 40 55ZM78 48L64 53 73 60 80 55ZM53 74H67L60 92Z" fill="#10202e"/>',
 'bounty_hunters_guild':'<path d="M60 9L101 28V69Q60 111 19 69V28Z" fill="none" stroke="currentColor" stroke-width="6"/><circle cx="60" cy="54" r="22" fill="none" stroke="currentColor" stroke-width="5"/><path d="M60 24V42M60 66V84M30 54H48M72 54H90" stroke="currentColor" stroke-width="5"/>',
 'independent_civilian':'<circle cx="60" cy="60" r="45" fill="none" stroke="currentColor" stroke-width="5"/><path d="M60 15L70 50 105 60 70 70 60 105 50 70 15 60 50 50Z"/>',
 'chiss_ascendancy':'<path d="M60 9L107 88H13Z" fill="none" stroke="currentColor" stroke-width="5"/><path d="M60 30L82 68H38Z"/><path d="M28 92H92V104H28Z"/>',
 'corporate_sector_authority':'<rect x="17" y="17" width="86" height="86" rx="6" fill="none" stroke="currentColor" stroke-width="5"/><path d="M28 83L44 57 58 70 78 38 92 83Z"/>',
 'eternal_alliance':'<circle cx="60" cy="60" r="45" fill="none" stroke="currentColor" stroke-width="5"/><path d="M60 18L75 46 104 48 82 70 90 98 60 81 30 98 38 70 16 48 45 46Z" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="60" cy="60" r="11"/>'
 }
 return shapes[kind]
F={
 'galactic_empire':(cog(6),'#D0D7DF','reference'),
 'galactic_republic':(cog(8,22.5),'#DDC377','reference'),
 'jedi_order':(jedi(),'#BCEBFA','reference'),
 'rebel_alliance':(starbird(),'#E05B52','reference'),
 'resistance':(starbird(),'#EBA26B','reference'),
 'first_order':(firstorder(),'#C5D0DB','reference'),
 'new_republic':('<circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" stroke-width="3"/><g transform="translate(12 12) scale(.8)">'+starbird()+'</g>','#7DA7EB','interpretation'),
 'cis_separatists':(cis(),'#7EAABE','reference'),
 'sith_empire':(sith(),'#CE6865','legends'),
 'mandalorians':(skull(),'#D6C1A1','reference'),
 'crimson_dawn':(dawn(),'#CF565C','interpretation'),
 'black_sun':(sun(),'#D0B37A','interpretation'),
}
for k,c in {'hutt_cartel':'#BD9E69','pyke_syndicate':'#82AC91','bounty_hunters_guild':'#D1B98C','independent_civilian':'#AABBCD','chiss_ascendancy':'#9DC3E8','corporate_sector_authority':'#75ABAA','eternal_alliance':'#CBB87E'}.items():
 F[k]=(neutral(k),c,'game-marker')
assert {f['id'] for f in fac}==set(F)
fdata=[]
for f in fac:
  ident=f['id'];geometry,color,status=F[ident]
  label={'reference':'Reference-based crest','legends':'Legends-inspired crest','interpretation':'Stylized lore interpretation','game-marker':'Unofficial game marker'}[status]
  svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="{html.escape(f["name"])} — {label}" color="{color}" fill="currentColor"><title>{html.escape(f["name"])} — {label}</title>{geometry}</svg>\n'
  (ROOT/'src/assets/factions'/f'{ident}.svg').write_text(svg)
  fdata.append({'id':ident,'name':f['name'],'status':status,'label':label})
(ROOT/'src/data/faction_visual_catalog.json').write_text(json.dumps(fdata,indent=2)+'\n')
# New launcher mark: original galactic navigation badge, never an official franchise logo.
icon='''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><title>Galactic Chronicle — independent fan game</title><defs><radialGradient id="n"><stop stop-color="#1b3445"/><stop offset="1" stop-color="#07111b"/></radialGradient></defs><rect width="512" height="512" rx="112" fill="url(#n)"/><circle cx="256" cy="256" r="165" fill="none" stroke="#d9b06a" stroke-width="8"/><circle cx="256" cy="256" r="140" fill="none" stroke="#58758a" stroke-width="3" stroke-dasharray="8 16"/><ellipse cx="256" cy="256" rx="154" ry="62" transform="rotate(-34 256 256)" fill="none" stroke="#89c7dc" stroke-width="7"/><path d="M256 84L280 225 428 256 280 282 256 428 231 282 84 256 231 225Z" fill="#d9b06a"/><circle cx="256" cy="256" r="52" fill="#132739" stroke="#e4c592" stroke-width="5"/><circle cx="256" cy="256" r="19" fill="#8ad6ea"/><circle cx="371" cy="159" r="13" fill="#c2dee9"/></svg>'''
(ROOT/'public/icon.svg').write_text(icon+'\n')
try:
 import cairosvg
 for name,size in [('apple-touch-icon.png',180),('pwa-192x192.png',192),('pwa-512x512.png',512),('pwa-maskable-512x512.png',512)]:
  # Maskable version adds safe-zone padding and retains the background.
  source=icon if 'maskable' not in name else icon.replace('<circle cx="256" cy="256" r="165"', '<g transform="translate(51 51) scale(.8)"><circle cx="256" cy="256" r="165"').replace('</svg>','</g></svg>')
  cairosvg.svg2png(bytestring=source.encode(),write_to=str(ROOT/'public'/name),output_width=size,output_height=size)
except ImportError:
 import shutil,subprocess,tempfile
 if shutil.which('inkscape'):
  for name,size in [('apple-touch-icon.png',180),('pwa-192x192.png',192),('pwa-512x512.png',512),('pwa-maskable-512x512.png',512)]:
   source=icon if 'maskable' not in name else icon.replace('<circle cx="256" cy="256" r="165"', '<g transform="translate(51 51) scale(.8)"><circle cx="256" cy="256" r="165"').replace('</svg>','</g></svg>')
   with tempfile.NamedTemporaryFile(suffix='.svg',mode='w') as tmp:
    tmp.write(source);tmp.flush()
    subprocess.run(['inkscape',tmp.name,'--export-type=png','--export-filename='+str(ROOT/'public'/name),'--export-width='+str(size),'--export-height='+str(size)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 else: print('Install cairosvg or Inkscape to rasterize the refreshed launcher assets.')
print('Created',len(F),'faction marks and original app emblem.')
