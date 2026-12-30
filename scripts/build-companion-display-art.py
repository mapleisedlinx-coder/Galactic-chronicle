"""Original decorative portraits of fictional droid and companion catalog families."""
from pathlib import Path
import html
ROOT=Path(__file__).resolve().parents[1]
out=ROOT/'public/art/companions'
out.mkdir(exist_ok=True)
def path(d,fill,stroke='#18232d',w=2):
 return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"/>'
def ellipse(x,y,rx,ry,fill,stroke='#18232d'):
 return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{stroke}" stroke-width="2"/>'
def rect(x,y,w,h,fill,r=3):
 return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="#18232d" stroke-width="2"/>'
def eyes(x,y,gap,fill='#b0f2ff'):
 return ellipse(x-gap,y,5,6,fill)+ellipse(x+gap,y,5,6,fill)
def lines(d,c):return path(d,'none',c,2)
A={}
A['astromech_r_series']=('Astromech','blue', '#73b5dd',
 rect(92,78,56,66,'#c9dce2',8)+path('M92 79Q92 38 120 37Q148 38 148 79Z','#87a1b7')+rect(101,53,16,15,'#285778')+ellipse(124,59,7,7,'#73d4f2')+rect(107,84,26,19,'#31688b')+rect(107,110,26,18,'#7b9db3')+path('M93 97L76 109 72 151H92L100 121Z','#b4c9d1')+path('M147 97L164 109 168 151H148L140 121Z','#b4c9d1')+rect(113,141,14,15,'#d9e9ed'))
A['protocol_3po']=('Protocol unit','gold','#e1bd64',
 path('M107 69L84 84 74 126 87 132 101 100 102 121 91 164H112L120 134 128 164H149L138 121 139 100 153 132 166 126 156 84 133 69Z','#b78c42')+ellipse(120,47,24,28,'#d3b160')+eyes(120,44,10,'#fff0a2')+rect(113,58,14,5,'#635338',1)+rect(108,76,24,35,'#e0be70')+ellipse(120,115,12,8,'#86663b')+lines('M96 89L91 116M144 89L149 116M105 145L103 160M135 145L137 160','#ecce8c'))
A['assassin_hk_ig']=('Tactical enforcer','rust','#d68a70',
 path('M104 70L80 80 73 124 88 130 99 103 105 121 94 164 113 164 120 131 127 164 146 164 135 121 141 103 152 130 167 124 160 80 136 70Z','#8d6860')+path('M97 28L143 28 147 54 137 71H103L93 54Z','#a97061')+path('M96 41H144L139 54H101Z','#252c36')+eyes(120,47,14,'#fca36b')+path('M108 75H132L139 104 120 117 101 104Z','#524e54')+rect(114,81,12,15,'#de9b7f')+lines('M108 124L117 139M132 124L123 139','#dca58d'))
A['explorer_bd_unit']=('Scout companion','teal','#83d3bd',
 path('M99 92L83 108 86 130 73 151H99L109 131 104 114H136L131 131 141 151H167L154 130 157 108 141 92Z','#bdd4d4')+rect(103,80,34,35,'#65938e')+path('M90 51L99 28H141L150 51 145 77H95Z','#bed6d3')+rect(98,44,20,22,'#354f58',5)+rect(122,44,20,22,'#354f58',5)+ellipse(108,55,7,7,'#80f3df')+ellipse(132,55,7,7,'#80f3df')+lines('M120 29V17M100 33L95 19','#94ded1')+rect(112,85,16,10,'#bce8db'))
A['med_21b_surgical']=('Medical unit','mint','#96d4d4',
 path('M101 68L81 85 71 128 85 132 102 100 105 126 96 163H113L120 145 127 163H144L135 126 138 100 155 132 169 128 159 85 139 68Z','#8caab0')+path('M103 26H137L144 62 132 76H108L96 62Z','#b0d2d0')+rect(104,42,32,14,'#2c5960')+eyes(120,49,8,'#aaf6e4')+path('M112 60H128L126 72H114Z','#416b73')+rect(108,79,24,38,'#d5e9e5')+lines('M120 83V103M113 93H127','#46a29e')+ellipse(84,132,7,9,'#9ed4cf')+ellipse(156,132,7,9,'#9ed4cf'))
A['loth_cat']=('Loth-cat','sand','#d7ad7e',
 path('M77 95Q42 92 40 69Q13 104 56 122L79 122Z','#a8754f')+ellipse(118,112,49,28,'#c39161')+path('M79 94L91 68 109 81 130 81 151 60 158 96 149 116 96 116Z','#dfb27a')+path('M95 69L103 87 91 88Z','#875a50')+path('M148 69L137 87 152 87Z','#875a50')+eyes(122,96,15,'#d4ed8f')+ellipse(122,109,5,3,'#71484a')+path('M88 132L82 153H100L104 135M138 135L143 153H161L153 130','#bd8859')+lines('M82 110L96 116M149 112L162 105','#775945'))
A['tooka']=('Tooka','lavender','#c9b3dc',
 path('M74 122Q35 110 38 82Q13 96 29 122Q45 145 84 135Z','#967ea4')+ellipse(115,128,38,24,'#a890ba')+path('M79 75L76 36 104 56Q120 48 136 56L164 36 161 75Q164 105 145 117Q120 132 95 117Q76 105 79 75Z','#bfa6cc')+path('M84 47L101 65 84 69Z','#ce92a9')+path('M156 47L139 65 156 69Z','#ce92a9')+ellipse(103,83,12,14,'#38434d')+ellipse(137,83,12,14,'#38434d')+ellipse(101,79,5,6,'#eaf3c1')+ellipse(135,79,5,6,'#eaf3c1')+ellipse(120,102,7,4,'#7d536f')+ellipse(96,148,13,7,'#bfa6cc')+ellipse(144,148,13,7,'#bfa6cc'))
A['voorpak']=('Voorpak','cream','#f0d4a9',
 ''.join(path(f'M{x} 127Q{x-12} 147 {x-17} 153L{x+2} 154L{x+12} 132Z','#bda27c') for x in [68,83,98,112,128,142,158,172])+path('M67 117L44 95 58 87 48 69 72 69 78 48 97 61 120 37 143 61 162 48 168 69 192 69 182 87 196 95 173 117 169 137 71 137Z','#dfc6a0')+ellipse(120,99,40,34,'#eed9b4')+eyes(120,94,16,'#342f33')+ellipse(120,112,8,6,'#a07b6a')+lines('M83 75L96 86M157 75L144 86M120 60V76','#b69570'))
A['massiff_tracker']=('Massiff','olive','#afbc84',
 path('M81 93L43 73 21 88 51 111 81 111Z','#7a8a64')+path('M70 103L84 75 104 62 127 73 148 59 175 75 190 103 177 136 74 136Z','#9aa579')+path('M150 90L180 75 203 85 218 107 203 121 171 118Z','#b7b995')+ellipse(188,94,5,6,'#dbc77c')+path('M88 81L92 48 111 71 124 45 139 71 151 49 160 75Z','#6c8065')+path('M88 127L78 155H100L111 129M150 129L161 155H183L175 127','#889574')+lines('M116 82L112 111M137 85L131 115M157 91L149 115','#66745e'))
A['blurrg_mount']=('Blurrg','clay','#cd9b80',
 path('M82 104Q48 107 36 82L24 91Q43 129 92 128Z','#806e65')+ellipse(116,110,54,36,'#9e8879')+path('M108 95Q101 56 126 38Q167 25 192 55L211 80Q210 106 178 115L139 102Z','#bd9a85')+ellipse(178,65,7,8,'#e1c08c')+path('M182 88L211 87 196 99Z','#6d605d')+path('M89 133L82 164H107L117 139M139 136L145 164H171L159 131','#9c7d6e')+path('M153 107L145 126 157 132 169 110Z','#8c7567')+lines('M131 48L145 61M149 43L161 55M88 102L103 111','#765e56'))
A['juvenile_rancor']=('Juvenile rancor','moss','#b4ac77',
 path('M90 83Q60 87 46 116L30 149 50 157 71 124 87 117 95 135 82 164H109L120 143 131 164H158L145 135 153 117 169 124 190 157 210 149 194 116 180 96 150 83Z','#847d51')+ellipse(120,112,34,40,'#a29a63')+path('M90 64Q87 39 105 29H135Q153 39 150 64L144 87 120 100 96 87Z','#b1a46b')+eyes(120,56,14,'#e6c27b')+path('M103 75Q120 66 137 75L131 87H109Z','#605345')+lines('M93 42L104 48M147 42L136 48M109 79L112 86M131 79L128 86','#d6c48e')+ellipse(41,151,11,7,'#b6a877')+ellipse(199,151,11,7,'#b6a877'))
for ident,(name,palette,color,shape) in A.items():
 svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 180" role="img" aria-label="{html.escape(name)} artistic portrait"><title>{html.escape(name)} artistic portrait</title>
<defs><radialGradient id="light"><stop stop-color="{color}" stop-opacity=".33"/><stop offset="1" stop-color="#0b1420" stop-opacity="0"/></radialGradient></defs>
<rect width="240" height="180" fill="#0b1420"/><rect width="240" height="180" fill="url(#light)"/><path d="M12 27V13H42M198 13H228V27M12 153V167H42M198 167H228V153" fill="none" stroke="{color}" stroke-width="1.1"/>
<ellipse cx="120" cy="164" rx="78" ry="10" fill="#050a10" opacity=".66"/>{shape}
</svg>'''
 (out/f'{ident}.svg').write_text(svg+'\n')
print(f'Created {len(A)} original companion portraits')
