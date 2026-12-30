#!/usr/bin/env python3
"""Render original, non-technical inventory display illustrations from the Life catalog.
No downloads or generative provider: reusable object silhouettes + authored item profiles.
The exact existing illustrations take precedence; the SVG remains an offline fallback."""
import hashlib, json, math
from pathlib import Path
from xml.sax.saxutils import escape

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'public/art/inventory'
OUT.mkdir(parents=True,exist_ok=True)
COLORS={
 'sand':('#b68a62','#e7be82','#78e3f4'),'steel':('#718b9b','#e2edeb','#7edbf0'),
 'gold':('#a77d37','#ffe4a2','#eec872'),'red':('#8e3a38','#e89971','#ff676b'),
 'blue':('#406e9a','#a8d2ef','#58d9ff'),'green':('#426f69','#a0d3b4','#75efa6'),
 'purple':('#655084','#c5b3e9','#d99bff'),'black':('#394352','#9ba8b5','#6ad8f2'),
 'white':('#9fabb0','#f4f2df','#94e6ee'),'rust':('#88543d','#d7a36d','#83e6e3'),
 'ice':('#527f9c','#d2f4f9','#bdf5ff'),'jade':('#446b5b','#d3e4c9','#91edce'),
}
# Every catalog item has an explicitly chosen visual family and material.
# Deliberate variants within a chassis family use unique color, panels,
# proportions, markings and accessories; unlike unrelated items, they may share a silhouette.
PROFILES={
 # Housing (all owned life assets, not the separate residence/deed catalog)
 'spaceport_bunk':('bunk','steel'), 'lower_level_apt':('apartment','blue'),
 'core_lake_estate':('villa','white'), 'tatooine_moisture_farm':('farm','sand'),
 'corellian_harbor_loft':('harbor','steel'), 'coruscant_senate_penthouse':('spire','gold'),
 'bespin_cloud_suite':('cloud','white'), 'alderaan_mountain_chateau':('chateau','ice'),
 'cantina_franchise':('cantina','sand'), 'outer_rim_mining_claim':('refinery','rust'),
 'housing_mustafar_bastion':('bastion','red'), 'housing_csilla_citadel':('cave','ice'),
 'housing_etti_skyhook':('orbital','gold'), 'housing_odessen_sanctuary':('sanctuary','jade'),
 'housing_kuat_orbital_penthouse':('dock','steel'), 'housing_cantonica_palazzo':('villa','gold'),
 'housing_jedha_sanctuary_quarters':('courtyard','sand'), 'housing_nevarro_magistrate_manor':('manor','black'),
 'housing_yavin_jungle_bastion':('temple','green'), 'housing_manaan_floating_villa':('aquatic','ice'),
 'estate_cinnagar_foundry':('foundry','purple'), 'estate_ruusan_sanctuary':('sanctuary','green'),
 'estate_dac_orbital_penthouse':('orbital','blue'), 'estate_socorro_pirate_berth':('bunker','black'),
 'estate_ahto_hydro_palace':('aquatic','blue'), 'estate_orbital_drydock_penthouse':('dock','purple'),
 'estate_beskar_citadel_vault':('citadel','steel'), 'estate_senatorial_spire_suite':('spire','ice'),
 'estate_underground_starfighter_hangar':('bunker','rust'),'estate_holocron_sanctum_archive':('temple','gold'),
 'estate_cloud_sky_pavilion':('cloud','gold'),
 # Civilian craft/mounts
 'landspeeder_x34':('speeder','sand'), 'barc_speeder_bike':('bike','rust'),
 'custom_podracer':('podracer','gold'), 'coruscant_air_limo':('limousine','blue'),
 'at_rt_walker_surplus':('walker','green'), 'veh_basilisk_war_droid':('mount','black'),
 'veh_barc_speeder_custom':('bike','blue'), 'veh_jawa_sandcrawler_mobile':('crawler','rust'),
 'veh_coruscant_senate_limo':('limousine','gold'), 'veh_v35_courier_speeder':('speeder','rust'),
 'veh_atrt_scout_walker':('walker','steel'), 'veh_ubrikkian_luxury_skiff':('skiff','gold'),
 'vehicle_manaan_submersible':('submersible','ice'), 'vehicle_canderous_skiff':('mount','sand'),
 'vehicle_fel_diplomatic_barge':('barge','steel'), 'biz_cantina_franchise_barge':('barge','purple'),
 # Starships and business fleet assets
 'yt_light_freighter':('freighter','white'), 'collect_star_yacht_berth':('yacht','gold'),
 'asset_freight_convoy':('convoy','steel'), 'ship_lambda_shuttle':('shuttle','white'),
 'ship_firespray_patrol':('patrol','green'), 'ship_ebon_hawk_replica':('hawk','rust'),
 'ship_mon_cala_liner':('liner','jade'), 'ship_n1_naboo_starfighter':('fighter','gold'),
 'ship_delta7_aethersprite':('delta','red'), 'ship_sorosuub_luxury_yacht':('yacht','ice'),
 'biz_armored_convoy_wing':('convoy','dark' if False else 'black'),
 'biz_luxury_starliner_franchise':('liner','gold'), 'biz_kuat_subcontract_tugs':('tugs','rust'),
 # Droid chassis
 'droid_astromech_r2':('astromech','blue'), 'droid_protocol_3po':('protocol','gold'),
 'droid_med_21b':('medic','white'), 'droid_assassin_ig':('sentinel','steel'),
 'droid_gonk_power':('gonk','rust'), 'droid_hk_assassin':('hunter','rust'),
 'droid_magnaguard_bodyguard':('guard','black'), 'droid_t3_utility_astromech':('utility','steel'),
 'droid_medical_21b_suite':('medsuite','ice'), 'droid_bd1_explorer':('explorer','white'),
 'droid_kx_security_enforcer':('enforcer','black'), 'droid_gnk_fusion_companion':('gonk','blue'),
 'droid_t3_utility_slicer':('utility','gold'), 'droid_j9_counselor':('insectoid','jade'),
 'droid_war_behemoth_m1':('behemoth','red'), 'droid_bd_explorer_unit':('explorer','jade'),
 'droid_k2_security_enforcer':('enforcer','steel'), 'droid_bx_commando_escort':('commando','rust'),
 'droid_21b_surgical_suite':('medsuite','blue'), 'droid_c1_rebel_astromech':('chopper','rust'),
 'droid_l3_protocol_navigator':('navigator','jade'),
 # Personal cybernetics and gear
 'gear_beskar_cuirass':('cuirass','steel'), 'cyber_ocular_implant':('eye','blue'),
 'cyber_neural_deck':('neural','steel'), 'gear_mandalorian_jetpack':('jetpack','steel'),
 'gear_stealth_field_belt':('belt','black'), 'cyber_cardio_regulator':('cardio','red'),
 'cyber_beskar_vambraces':('vambrace','steel'), 'cyber_cortosis_mesh':('mesh','gold'),
 'cyber_chiss_ocular_implant':('eye','ice'), 'cyber_slicer_neural_jack':('neural','green'),
 'cyber_combat_reflex_boosters':('reflex','red'), 'cyber_rebreather_synth_lungs':('lungs','ice'),
 'gear_massassi_warplate':('cuirass','red'), 'cyber_genoharadan_visor':('visor','jade'),
 'gear_apatros_cortosis_weave':('cuirass','gold'), 'gear_dxun_orbalisk_carapace':('carapace','amber' if False else 'rust'),
 'gear_imperial_knight_panoply':('panoply','red'), 'cyber_yuuzhan_vong_biograft':('bioguard','jade'),
 'cyber_neural_tac_processor':('processor','blue'), 'cyber_ocular_targeting_suite':('eye','purple'),
 'cyber_adrenal_reflex_reg':('reflex','gold'), 'cyber_cortical_slicer_jack':('neural','purple'),
 'gear_cortosis_officer_coat':('coat','black'), 'gear_jet_thruster_harness':('jetpack','rust'),
 'cyber_subdermal_armor_weave':('mesh','steel'), 'gear_commando_carbine_kit':('gearcase','black'),
 # Collectibles / physical and documentary assets
 'collect_ancient_holocron':('holocron','blue'), 'collect_corellian_cellar':('cellar','gold'),
 'collect_gold_sabacc_deck':('gameboard','gold'), 'collect_kyber_sculpture':('crystal','ice'),
 'collect_krayt_pearl':('pearl','white'), 'asset_private_cantina_band':('orchestra','purple'),
 'asset_holo_art_gallery':('gallery','jade'), 'collect_sith_wayfinder':('pyramid','red'),
 'collect_rakatan_mind_vault':('star-map','jade'), 'collect_thyferra_bacta_stake':('certificate','green'),
 'collect_beskar_spear_relic':('spear','steel'), 'collect_boonta_trophy':('trophy','gold'),
 'collect_jedi_astrolabe':('astrolabe','gold'), 'collect_manaan_kolto_bond':('certificate','ice'),
 'collect_sith_lanvarok':('disc','red'), 'collect_odan_urr_scroll':('scroll','sand'),
 'collect_revanite_saber_hilt':('hilt','purple'), 'collect_pazaak_champion_deck':('deck','blue'),
 'collect_bane_rule_holocron':('holocron','red'), 'collect_rawk_special_blaster':('reliccase','rust'),
 'collect_naga_sadow_talisman':('talisman','red'), 'collect_rakatan_mind_box':('mind-vault','jade'),
 'biz_droid_foundry_charter':('certificate','steel'),
}
VENUES={
 'spaceport_cantina':('cantina','gold'),'nar_shaddaa_casino':('casino','purple'),
 'corellian_drydock':('dock','steel'),'spice_bacta_refinery':('refinery','jade')
}
# Reuse an existing image only where the item actually represents that type.
EXISTING={
 'droid_astromech_r2':'./art/job-portraits/astromech_droid.webp',
 'droid_protocol_3po':'./art/job-portraits/protocol_droid.webp',
 'landspeeder_x34':'./art/ship-renders/ship_x34_landspeeder.webp',
 'barc_speeder_bike':'./art/ship-renders/ship_74z_speeder_bike.webp',
 'yt_light_freighter':'./art/ship-renders/ship_yt1300_freighter.webp',
 'ship_firespray_patrol':'./art/ship-renders/ship_firespray_31.webp',
 'ship_ebon_hawk_replica':'./art/ship-renders/ship_ebon_hawk_dynamic.webp',
 'ship_n1_naboo_starfighter':'./art/ship-renders/ship_naboo_n1_starfighter.webp',
 'ship_delta7_aethersprite':'./art/ship-renders/ship_delta7_aethersprite.webp',
}

# Design language: illuminated display bay, polished floor/stand, warm/neutral
# shadow materials, hand-shaped forms. This is not a technical or scale drawing.
def rect(x,y,w,h,f,rx=0,extra=''):return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{f}" {extra}/>'
def circle(x,y,r,f,extra=''):return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}" {extra}/>'
def ellipse(x,y,rx,ry,f,extra=''):return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{f}" {extra}/>'
def path(d,f,extra=''):return f'<path d="{d}" fill="{f}" {extra}/>'
def line(x1,y1,x2,y2,c,w=1,extra=''):return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{c}" stroke-width="{w}" stroke-linecap="round" {extra}/>'
def outline(d,f='none',c='#1d2d38',w=1.3):return path(d,f,f'stroke="{c}" stroke-width="{w}" stroke-linejoin="round"')
MET='url(#metal)'
FACE='url(#face)'
DARK='url(#dark)'
LIGHT='url(#light)'
GLASS='url(#glass)'
GLOW='var(--accent)'
def group(s,x=0,y=0,scale=1,rotate=0):return f'<g transform="translate({x} {y}) rotate({rotate}) scale({scale})">{s}</g>'

def panels(x,y,w,h,n=4,vertical=False):
    return ''.join(rect(x+i*(w/n),y,w/n-2,h,GLASS,1) if not vertical else rect(x,y+i*(h/n),w,h/n-2,GLASS,1) for i in range(n))
def lights(x,y,n=3,gap=8):
    return ''.join(circle(x+i*gap,y,1.6,GLOW,extra='opacity=".85"') for i in range(n))
def rivets(coords):return ''.join(circle(x,y,1.5,'#d2dce1',extra='stroke="#425968" stroke-width=".6"') for x,y in coords)
def baseplate(x=70,y=145,w=116):
    return ellipse(128,153,76,11,'#02080e',extra='opacity=".66"')+outline(f'M{x} {y} L{x+15} {y-9} H{x+w-15} L{x+w} {y} L{x+w-18} {y+8} H{x+18}Z',DARK)+line(x+12,y,x+w-12,y,GLOW,1.1,extra='opacity=".65"')

def droid(f,v):
    # Chassis silhouettes: dome/canister, rectangular walking power pod,
    # low explorer, medical torso, and distinct humanoid configurations.
    a=baseplate(81,146,94)
    if f in ('astromech','chopper','utility','gonk','explorer'):
      if f=='gonk':
        a+=outline('M83 63 L92 48 H163 L177 65 V116 L170 125 H87 L81 110Z',MET)
        a+=rect(90,65,77,43,DARK,4)+rect(98,72,61,8,FACE,2)+panels(100,88,53,13,5)+rect(115,54,24,5,GLASS,1)+lights(104,113,4,12)
        for x in (95,151):a+=outline(f'M{x} 122 h16 v16 l8 7 h-31 l7-7Z',MET)+rect(x+2,124,12,6,DARK,1)
        return a
      if f=='explorer':
        a+=outline('M108 87 L149 87 L160 101 L146 119 H110 L96 101Z',MET)
        a+=outline('M111 112 L98 125 L100 139 L86 145 H112 L120 137 L116 125Z',MET)+outline('M143 112 L158 125 L156 139 L171 145 H144 L136 137 L140 125Z',MET)
        a+=rect(123,76,9,16,MET,3)+outline('M81 52 L101 40 H151 L177 52 V78 L160 87 H96 L81 76Z',FACE)
        a+=ellipse(109,64,14,10,DARK)+ellipse(152,64,12,9,DARK)+circle(109,64,7,GLASS)+circle(152,64,5,GLOW)+rect(119,72,18,3,DARK)+line(163,47,178,27,'#b4d0d8',2)+circle(178,27,3,GLOW)+lights(115,100,3,10)
        return a
      if f=='utility':
        a+=outline('M89 81 L111 71 H146 L170 86 V112 L158 125 H89Z',MET)
        a+=outline('M80 121 H176 L185 137H70Z',DARK)+rect(80,128,34,8,FACE,3)+rect(142,128,34,8,FACE,3)
        a+=path('M102 76 V60 Q102 42 127 42 Q153 42 153 60 V76Z',FACE)+rect(111,55,23,12,DARK,3)+circle(124,61,5,GLOW)+rect(141,57,8,14,GLASS,2)+panels(104,89,46,12,3)
        a+=rect(97,104,61,10,DARK,2)+lights(109,109,5,8)+line(154,50,162,28,'#a4d9db',2)+circle(162,28,2.7,GLOW)
        return a
      # astromech and chopper: upright barrel and different head/body.
      a+=outline('M91 76 H165 V122 Q165 136 153 140 H101 Q91 137 91 122Z',MET)
      a+=outline('M91 75 Q92 40 128 37 Q164 40 165 75 L165 80 H91Z' if f=='astromech' else 'M94 72 L101 52 L117 44 H145 L159 58 L163 78H94Z',FACE)
      a+=path('M92 72 Q123 59 165 72 V78 H92Z',DARK)+rect(111,52,26,15,DARK,3)+circle(125,57,5,GLASS)+circle(149,60,3,GLOW)
      a+=rect(107,91,42,34,FACE,2)+panels(113,96,30,8,3)+rect(113,108,30,11,DARK,1)+lights(119,114,3,8)+rivets([(103,88),(153,88),(103,126),(153,126)])
      for x in (78,163):a+=outline(f'M{x} 81 h12 v45 l8 12 h-28 l8-12Z',MET)+rect(x+2,93,8,25,DARK,3)
      if f=='chopper':a+=line(144,43,151,25,'#d9cbb2',2)+circle(151,25,3,GLOW)+rect(100,77,9,45,FACE,2)
      return a
    # Humanoid/specialized chassis, with individually selected head, torso,
    # shoulder, leg and arm shapes rather than one placeholder outline.
    widths={'protocol':(33,34),'medic':(39,46),'medsuite':(41,48),'sentinel':(19,31),'hunter':(31,46),'guard':(31,45),'enforcer':(39,54),'insectoid':(45,36),'behemoth':(52,72),'commando':(25,37),'navigator':(35,45)}
    hw,bw=widths[f]
    if f=='medsuite':
      a+=outline('M180 44 L208 55 V133 L190 146 H168 V60Z',MET)+rect(177,60,22,58,GLASS,5)+rect(174,126,27,7,DARK,2)+lights(180,132,3,7)
    x=128-hw/2
    head={'protocol':f'M{x} 52 Q{x} 33 128 30 Q{128+hw/2} 33 {128+hw/2} 52 L{137} 67 H119Z',
          'sentinel':f'M{x} 33 H{x+hw}V63 L135 69H121Z',
          'insectoid':f'M{x} 48 L115 32 H141 L{x+hw} 48 L146 65 H110Z',
          'behemoth':f'M{x} 41 L110 29 H146 L{x+hw} 41 L149 65H107Z'}.get(f,f'M{x} 43 L116 32 H140 L{x+hw} 43 V58 L139 68 H117 L{x} 58Z')
    a+=outline(head,FACE)+rect(114,46,28,9,DARK,3)
    a+=circle(119,50,2.7,GLOW)+circle(137,50,2.7,GLOW)+rect(123,60,10,3,DARK,1)
    if f in ('sentinel','insectoid'):a+=line(143,42,153,25,'#b5d8de',2)+circle(153,25,2.7,GLOW)
    a+=rect(122,67,12,9,DARK,2)
    x=128-bw/2; y=76
    a+=outline(f'M{x} {y} L116 71 H140 L{x+bw} {y} L{x+bw-5} 111 H{x+5}Z',MET)
    a+=outline(f'M{114 if bw>34 else 118} 77 H{142 if bw>34 else 138} L141 98 H115Z',FACE)
    a+=rect(117,82,22,7,GLASS,1)+lights(119,99,3,9)+rect(117,111,22,8,DARK,2)
    for sign in (-1,1):
      sx=128+sign*(bw/2+7)
      a+=circle(sx,80,8,MET,extra='stroke="#1e3441" stroke-width="1"')
      a+=outline(f'M{sx-6} 83 L{sx+6} 83 L{sx+sign*9+4} 103 L{sx+sign*9-5} 106Z',MET)
      a+=circle(sx+sign*9,106,5,DARK)+rect(sx+sign*9-5,109,10,17,FACE,3)
      a+=path(f'M{sx+sign*9-5} 126 v5 l3 4 h4 l3-4 v-5Z',MET)
      hip=128+sign*11
      a+=outline(f'M{hip-7} 116 H{hip+7} L{hip+sign*5+5} 134 H{hip+sign*5-6}Z',MET)
      a+=circle(hip+sign*5,135,4,DARK)+outline(f'M{hip+sign*5-6} 138 H{hip+sign*5+6} L{hip+sign*5+10} 146 H{hip+sign*5-9}Z',FACE)
    if f in ('medic','medsuite'):a+=rect(122,82,12,12,FACE,2)+rect(127,84,2,8,GLOW)+rect(124,87,8,2,GLOW)
    if f=='guard':a+=path('M105 72 Q85 91 86 130 L115 137 L111 91Z',DARK)+line(106,74,89,124,'#9fadb0',1)
    if f=='behemoth':a+=outline('M87 66 L105 72 V92 L81 82Z',FACE)+outline('M169 66 L151 72V92 L175 82Z',FACE)
    return a

def gear(f,v):
    a=baseplate()
    if f in ('cuirass','panoply','carapace','coat','mesh'):
      coat=f=='coat';car=f=='carapace';mesh=f=='mesh'
      a+=outline('M89 51 L115 38 H141 L167 51 L188 73 L171 90 L162 76 L162 124 L174 143 H82 L94 124 V76 L85 90 L68 73Z' if coat else 'M81 55 L111 39 H145 L175 55 L170 77 L154 82 L152 117 L137 137 H119 L104 117 L102 82 L86 77Z',DARK if coat else MET)
      a+=outline('M115 42 L128 55 L141 42 L150 64 L144 88 L162 124 L151 139 H105L94 122L112 86L106 64Z' if coat else 'M111 47 L128 57 L145 47 L155 66 L144 94 H112 L101 66Z',FACE)
      a+=outline('M112 99 H144 L149 111 L139 124 H117 L107 111Z',MET)+rect(118,72,20,8,GLASS,2)+lights(122,76,3,6)
      if mesh:
        for n in range(10):a+=line(105,65+n*6,151,65+n*6,'#627f88',.9)
        for n in range(9):a+=line(108+n*5,63,108+n*5,119,'#c0cbca',.7)
      if car:
        for n in range(5):a+=ellipse(111+n*9,78,8,16,MET,extra='stroke="#5c4931" stroke-width="1" opacity=".82"')
      if f=='panoply':a+=group(outline('M-7 -24H7L6 19H-6Z',FACE)+rect(-3,-19,6,27,DARK,1)+rect(-2,-15,4,8,GLOW),187,105,1,-16)
      return a
    if f in ('eye','visor','neural','processor'):
      if f=='eye':
        a+=ellipse(128,87,58,49,DARK,extra='stroke="#526976" stroke-width="2"')
        a+=circle(128,84,41,MET)+circle(128,84,31,DARK)+circle(128,84,23,GLASS)+circle(128,84,13,'#07161e')+circle(121,77,5,GLOW)+ellipse(120,73,8,3,'#dffcff',extra='opacity=".7"')
        for i in range(10):
          q=i*math.tau/10;a+=line(128+math.cos(q)*31,84+math.sin(q)*31,128+math.cos(q)*40,84+math.sin(q)*40,'#b4d1d9',1.5)
        a+=rect(76,108,20,11,FACE,2)+rect(160,108,20,11,FACE,2)
      elif f=='visor':
        a+=outline('M56 72 Q128 41 200 72 L190 104 Q128 117 66 104Z',MET)+outline('M66 77 L128 66 L190 77 L181 97 H75Z',GLASS)
        a+=rect(110,73,36,19,DARK,3)+line(120,80,139,80,GLOW,2)+line(120,86,143,86,GLOW,1)+rivets([(70,74),(185,74),(72,100),(184,100)])
        a+=outline('M57 79 L44 87 L49 104 L72 106Z',DARK)+outline('M199 79 L212 87 L207 104L184 106Z',DARK)
      else:
        a+=outline('M75 48 L101 37 H155 L181 48 V122 L155 135 H101 L75 122Z',MET)
        a+=rect(86,54,84,65,DARK,6)+rect(110,68,36,36,FACE,5)+rect(116,74,24,24,GLASS,4)+circle(128,86,7,GLOW)
        for n in range(6):
          a+=line(90,61+n*10,106,61+n*10,GLOW,1)+line(150,61+n*10,165,61+n*10,'#b8d5de',1)
          a+=rect(83+n*16,46,9,7,FACE,1)+rect(83+n*16,120,9,7,FACE,1)
        if f=='neural':a+=outline('M83 57 Q53 53 56 84 L72 109 L83 101Z',DARK)+outline('M173 57 Q203 53 200 84 L184 109 L173 101Z',DARK)
        if f=='processor':a+=rect(112,45,32,11,FACE,2)+lights(119,50,3,9)
      return a
    if f in ('jetpack','belt','vambrace','bioguard','gearcase'):
      if f=='jetpack':
        a+=outline('M104 45 Q128 28 152 45 L160 119 L141 140 H115 L96 119Z',MET)+rect(114,47,28,68,FACE,5)+rect(119,60,18,13,GLASS,3)
        for x in (78,154):
          a+=outline(f'M{x} 56 l12 -13 12 13 v70 l-6 12 h-12 l-6-12Z',MET)+rect(x+6,65,12,47,DARK,3)+ellipse(x+12,134,10,5,GLOW)
        a+=panels(112,91,32,17,3)+lights(114,124,4,9)
      elif f=='belt':
        a+=ellipse(128,82,75,36,MET)+ellipse(128,80,58,23,DARK)+ellipse(128,85,70,31,'none',extra='stroke="#bccdd4" stroke-width="2" opacity=".65"')
        for x in (77,100,144,167):a+=rect(x,98,17,15,FACE,3)+rect(x+3,102,11,3,GLASS,1)
        a+=outline('M112 95 H145 L151 103 L145 117 H112 L105 103Z',MET)+circle(128,106,8,GLOW)
      elif f in ('vambrace','bioguard'):
        for x,t in ((91,-11),(165,11)):
          shape=outline('M-19 -39 Q0 -50 19 -39 L26 33 L15 47 H-15 L-26 33Z',MET)+outline('M-13 -33 H13 L17 21 H-17Z',FACE)+rect(-11,-25,22,15,GLASS,3)+lights(-9,-20,3,9)+rect(-14,11,28,7,DARK,2)
          if f=='bioguard':shape+=outline('M-16 -39 Q-37 -10 -21 25 Q9 39 22 0 Q7 -5 15 -27Z',FACE)+ellipse(1,-4,13,25,GLASS,extra='opacity=".55"')
          a+=group(shape,x,91,1,t)
      else:
        a+=outline('M59 72 L73 56 H183 L197 72 V125 H59Z',DARK)+rect(68,75,120,42,FACE,3)+rect(76,81,104,31,DARK,2)
        a+=outline('M89 87 H163 L178 96 L164 103 H133 L129 111 H119 L121 101H89Z',MET)+rect(82,86,10,17,FACE,3)+rect(103,87,34,3,GLOW,1)+circle(165,97,2.5,GLASS)
      return a
    if f in ('cardio','lungs','reflex'):
      a+=outline('M88 45 H168 L182 62 V124L168 138H88L74 124V62Z',MET)+rect(84,56,88,72,DARK,5)
      if f=='lungs':
        for x in (106,150):
          a+=outline(f'M{x-5} 77 Q{x-30} 58 {x-30} 99 Q{x-30} 121 {x} 122 L{x+15} 111 V81Z',FACE)+ellipse(x-4,96,12,22,GLASS)
        a+=path('M122 60 H134 V78 L150 87 L145 96 L128 85 L111 96 L106 87 L122 78Z',MET)
      elif f=='cardio':
        a+=path('M128 114 C90 92 94 69 112 68 Q123 68 128 83 Q133 68 145 68 Q163 70 163 86 Q164 99 128 114Z',FACE,extra='stroke="#7fa9b9" stroke-width="2"')+ellipse(128,88,13,9,GLASS)+line(96,96,115,96,GLOW,2)+line(141,96,160,96,GLOW,2)
      else:
        for x in (100,128,156):a+=outline(f'M{x-9} 68 L{x+9} 68 L{x+12} 75 V112 L{x+6} 120 H{x-6}L{x-12}112 V75Z',FACE)+rect(x-6,81,12,24,GLASS,2)+rect(x-3,72,6,5,GLOW,1)
      a+=lights(96,63,4,15)+rivets([(91,60),(166,60),(91,123),(166,123)])
      return a
    raise ValueError('gear '+f)

def collectible(f,v):
    a=baseplate()
    if f in ('holocron','mind-vault','star-map','pyramid','crystal'):
      if f=='pyramid':
        a+=outline('M128 31 L194 125 L128 141 L62 125Z',DARK)+outline('M128 31 L128 141 L62 125Z',MET)+outline('M128 31 L194 125 L128 141Z',FACE)+outline('M128 54 L174 116 L128 128 L82 116Z','none',GLOW,2)+line(128,57,128,128,GLOW,1.4)
      elif f=='crystal':
        a+=outline('M128 29 L151 51 L160 102 L128 133 L96 102 L104 55Z',GLASS)+outline('M128 29 L128 133 L96 102 L104 55Z',FACE)+outline('M128 29 L160 102 L128 133Z',GLASS)+line(128,37,128,125,'#eafaff',2)+outline('M108 68 L132 56 L145 79 L122 103Z','none',GLOW,1.6)
        a+=outline('M83 112 L104 122 L113 139H77L73 128Z',MET)+outline('M173 112 L152 122 L143 139 H179L183 128Z',MET)
      else:
        a+=outline('M128 42 L180 64V118L128 143L76 118V64Z',DARK)+outline('M76 64L128 87V143L76 118Z',MET)+outline('M180 64L128 87V143L180 118Z',FACE)+outline('M128 42L180 64L128 87L76 64Z',GLASS)
        a+=outline('M89 77 L116 90 V124 L89 111Z','none',GLOW,2)+outline('M167 77 L140 90 V124 L167 111Z','none',GLOW,2)+circle(128,64,8,GLOW)+ellipse(128,64,19,8,'none',extra='stroke="#d8e6df" stroke-width="1"')
        if f=='star-map':
          a+=ellipse(128,55,62,21,'none',extra='stroke="#7eebdb" stroke-width="1.2" opacity=".7"')+ellipse(128,55,39,32,'none',extra='stroke="#7eebdb" stroke-width="1.2" opacity=".55"')+circle(152,43,3,GLOW)+circle(101,65,3,GLOW)
        if f=='mind-vault':a+=rect(119,90,18,28,DARK,2)+circle(128,104,5,GLOW)
      return a
    if f=='pearl':
      a+=circle(128,89,45,GLASS,extra='stroke="#d5e8ee" stroke-width="1.4"')+ellipse(115,65,21,13,'#fff4c8',extra='opacity=".53"')+ellipse(139,97,34,24,'#c295dc',extra='opacity=".20"')+ellipse(140,107,21,13,'#8de3db',extra='opacity=".26"')+circle(112,66,4,'#ffffff',extra='opacity=".85"')+outline('M88 118 Q128 139 168 118 L158 138 H98Z',MET)
      return a
    if f in ('cellar','gallery','orchestra'):
      a+=outline('M58 47 H198 V137 H58Z',DARK)+rect(64,53,128,78,FACE,3)
      if f=='cellar':
        a+=rect(72,61,112,66,DARK,3)
        for row in range(2):
          for col in range(5):
            x=77+col*21;y=66+row*29
            a+=rect(x+5,y,5,8,MET,1)+path(f'M{x+5} {y+8} h5 l3 4 v12 h-11 v-12Z',GLASS)+rect(x+1,y+16,13,5,FACE,1)
        a+=rect(69,92,118,4,MET,1)+rect(69,124,118,4,MET,1)
      elif f=='gallery':
        a+=rect(70,58,55,65,DARK,2)+rect(77,65,41,42,GLASS,2)+path('M90 97L101 70L109 92L103 100Z',FACE)+circle(90,82,5,GLOW)+outline('M144 119 L158 81 L170 62 L180 77 L161 93 L172 119Z',MET)
        a+=rect(134,122,52,7,DARK)
      else:
        a+=rect(68,58,120,65,DARK,2)
        for n in range(4):
          x=85+n*29
          a+=circle(x,75+(n%2)*5,7,GLASS)+outline(f'M{x-6} 83 L{x+6} 83 L{x+10} 115 H{x-10}Z',FACE)+ellipse(x+5,98,13,5,GLOW,extra='opacity=".7"')
        a+=line(72,120,184,120,GLOW,2)
      return a
    if f in ('gameboard','deck','certificate','scroll'):
      if f in ('gameboard','deck'):
        a+=outline('M54 91 L128 44 L202 91 L128 139Z',DARK)+outline('M128 44 L202 91 L128 127 L54 91Z',MET)
        for n in range(5):a+=line(73+n*14,88-n*8,144+n*10,104-n*8,'#557887',1,extra='opacity=".8"')
        for i in range(4):
          a+=group(rect(-12,-17,24,34,FACE,3,extra='stroke="#e9dfcb" stroke-width="1"')+rect(-8,-13,16,26,DARK,2)+circle(0,0,6,GLOW)+line(-5,-9,5,-9,'#f0e6c3',1),91+i*25,88-(i%2)*8,1,-22+i*13)
        if f=='gameboard':a+=ellipse(155,104,17,9,GLASS)+circle(155,101,6,GLOW)+circle(166,109,3,MET)
      elif f=='scroll':
        a+=outline('M73 44 Q65 79 78 124 L181 136 Q195 122 183 51Z',FACE)+ellipse(75,77,11,36,MET)+ellipse(183,96,10,43,MET)
        for n in range(8):a+=line(93,62+n*7,165-(n%3)*8,67+n*7,DARK,1.5)
        a+=circle(139,105,10,GLOW,extra='opacity=".8"')+circle(139,105,6,DARK)+line(136,105,142,105,FACE,1)
      else:
        a+=outline('M76 34 H180 V137H76Z',MET)+rect(84,42,88,87,FACE,2)+rect(92,50,72,68,DARK,2)
        a+=circle(128,70,14,GLASS)+circle(128,70,8,GLOW)+line(104,94,152,94,FACE,1.5)+line(104,102,152,102,FACE,1.5)+line(104,110,141,110,FACE,1.5)
        a+=circle(153,118,7,GLOW)+path('M150 123L155 123L153 131Z',MET)
      return a
    if f in ('astrolabe','talisman','trophy','disc'):
      a+=circle(128,83,40,'none',extra='stroke="url(#metal)" stroke-width="10"')+circle(128,83,31,'none',extra='stroke="url(#light)" stroke-width="2"')+ellipse(128,83,37,17,'none',extra='stroke="#a0dbe4" stroke-width="1.6" transform="rotate(-24 128 83)"')
      for i in range(12):
        q=i*math.tau/12;a+=line(128+math.cos(q)*31,83+math.sin(q)*31,128+math.cos(q)*37,83+math.sin(q)*37,FACE,1)
      a+=circle(128,83,13,GLASS)+circle(128,83,5,GLOW)+line(105,111,151,56,FACE,2.5)
      if f=='trophy':a+=outline('M117 117 H139 L147 137 H109Z',MET)+rect(101,137,54,7,FACE,2)+path('M83 61 Q61 57 65 79 Q69 91 86 88 L89 79 Q73 79 78 70 L86 70Z',MET)+path('M173 61 Q195 57 191 79 Q187 91 170 88 L167 79 Q183 79 178 70 L170 70Z',MET)
      if f=='talisman':a+=path('M104 45 Q128 15 152 45 V50 Q128 30 104 50Z',FACE)
      if f=='disc':a+=outline('M111 115 L145 115 L154 138 H102Z',MET)+rect(111,120,34,8,DARK,2)
      return a
    if f in ('spear','hilt','reliccase'):
      if f=='spear':
        a+=group(outline('M-3 -51 L3 -51 V55 H-3Z',MET)+outline('M0 -76 L13 -54 L0 -44 L-13 -54Z',FACE)+rect(-5,5,10,25,DARK,2)+rect(-4,50,8,8,FACE,2),128,86,1,43)
      elif f=='hilt':
        a+=group(outline('M-12 -51H12L17 -40V40L10 52H-10L-17 40V-40Z',MET)+rect(-12,-36,24,12,FACE,2)+rect(-11,-17,22,34,DARK,4)+lights(-8,-30,3,8)+rect(-7,22,14,7,GLASS,2)+rect(-9,-48,18,6,GLOW,2),128,84,1,55)
      else:
        a+=outline('M58 56 H198 V132 H58Z',MET)+rect(65,63,126,62,DARK,3)+group(outline('M-45 -17H38L50 -8V8H7L5 29H-10L-14 9H-45Z',FACE)+rect(-42,-12,62,8,MET,2)+rect(-32,-2,27,8,DARK,2)+circle(40,1,3,GLASS),128,89,1,-15)+rivets([(68,66),(188,66),(68,122),(188,122)])
      return a
    raise ValueError('collectible '+f)

def shipshape(f,v):
    a=''
    if f in ('bike','speeder','limousine','skiff','barge','submersible'):
      if f=='bike':
        a+=outline('M54 104 L83 77 L121 86 L172 67 L202 82 L187 106 L160 111 H97L75 119Z',MET)
        a+=outline('M77 86 L94 74 L119 82 L120 95 L94 97Z',FACE)+rect(114,87,38,12,DARK,5)+line(143,89,160,50,'#bacdd1',4)+line(152,52,174,52,'#bacdd1',3)
        a+=ellipse(85,104,14,5,GLASS)+ellipse(184,94,12,4,GLOW)
      elif f in ('speeder','limousine'):
        long=f=='limousine'
        a+=outline('M45 99 L63 79 L104 64 H149 L185 77 L211 99 L200 116H65Z',MET)
        a+=outline('M96 72 L115 49 H147 L166 72Z',GLASS)+outline('M48 96 L101 86 H176 L204 97 L187 107H66Z',FACE)+line(73,76,104,72,'#e9f0d9',2)
        if long:a+=rect(114,75,65,8,GLASS,2)+path('M52 102 L65 91 H109 V103Z',FACE)
        else:a+=ellipse(72,90,17,9,MET)+rect(115,78,29,7,DARK,3)
        a+=rect(67,111,35,5,GLASS,2)+rect(163,111,35,5,GLASS,2)+lights(180,96,3,8)
      elif f=='submersible':
        a+=outline('M41 89 Q73 60 133 58 Q192 62 216 89 Q205 115 132 120 Q73 119 41 89Z',MET)+ellipse(145,81,26,16,GLASS)+ellipse(145,81,16,10,FACE)+rect(80,85,24,9,DARK,4)+circle(71,89,8,GLOW)+path('M83 59 L66 41 L101 62Z',FACE)+path('M81 118 L62 137 L109 118Z',FACE)+path('M199 75 L221 64 V112 L199 105Z',DARK)
      else:
        deep=f=='barge'
        a+=outline('M32 100 L65 64 H173 L222 92 L196 125 H59Z',MET)
        a+=outline('M54 91 L83 74H163L195 91L174 107H77Z',FACE)
        a+=outline('M94 73 V53 L150 49 L162 73Z',GLASS)
        if deep:a+=outline('M83 64 L95 47 H169 L182 62 Z',MET)+panels(100,50,64,10,6)
        else:a+=line(61,87,174,87,'#f0e5c6',2)+line(165,74,173,47,'#d3dbd8',2)
        a+=rect(47,103,16,9,GLASS,3)+rect(187,103,16,9,GLASS,3)+line(66,118,192,118,GLOW,2)
      return a
    if f=='podracer':
      for x in (62,161):
        a+=outline(f'M{x} 47 L{x+24} 38 L{x+37} 61 L{x+30} 93 H{x-6}L{x-15}64Z',MET)+ellipse(x+9,50,19,10,FACE)+ellipse(x+9,50,12,6,DARK)+ellipse(x+9,50,6,3,GLOW)+rect(x-1,65,20,20,FACE,3)+panels(x,69,19,9,3)+ellipse(x+12,91,16,7,GLOW)
      a+=line(85,74,128,113,GLOW,2)+line(158,74,128,113,GLOW,2)+outline('M110 109 L128 100 L146 109 L153 130 H103Z',MET)+ellipse(128,111,13,6,GLASS)
      return a
    if f=='crawler':
      a+=outline('M55 47 L77 31 H169 L196 61 V114H55Z',MET)+outline('M55 47 L76 36L76 99L55 113Z',FACE)+rect(89,44,70,29,DARK,3)+panels(94,51,61,17,6)+rect(86,80,83,28,FACE,2)
      for x in (59,146):a+=rect(x,111,52,29,DARK,12)+rect(x+4,115,44,20,MET,9)+''.join(circle(x+13+n*13,125,7,DARK) for n in range(3))
      a+=rect(168,71,15,31,GLASS,3)+lights(173,102,2,6);return a
    if f in ('walker','mount'):
      a+=outline('M89 56 L116 42 H151 L170 54 L160 87 H94Z',MET)+outline('M111 48H144 L153 67 H103Z',GLASS)+rect(116,72,29,8,FACE,2)
      if f=='walker':
        for x,s in ((112,-1),(145,1)):
          a+=circle(x,89,8,DARK)+outline(f'M{x-5} 94 L{x+s*18+5} 111 L{x+s*18-4} 119 L{x-11} 101Z',MET)+circle(x+s*18,117,6,DARK)+outline(f'M{x+s*18-4} 120 L{x+s*10+3} 140 H{x+s*10-12}Z',FACE)+line(x+s*10-13,141,x+s*10+16,141,'#98c0c7',3)
      else:
        for x in (86,160):a+=outline(f'M{x} 64 l-19 11 -4 31 14 12 23 -20 V75Z',MET)+ellipse(x+1,100,15,6,GLOW)
        a+=path('M73 79 L43 98 L63 114 L91 104Z',FACE)+path('M183 79 L213 98 L193 114 L166 104Z',FACE)+rect(103,86,50,7,GLASS,2)
      return a
    # space vessel profiles: three-wing shuttle, disc freighter, organic liner,
    # convoy/tugs as original multi-hull composition, not anonymous icons.
    if f=='shuttle':
      a+=outline('M121 34L134 23L137 83L120 101Z',MET)+outline('M116 79L86 57L44 91L58 114L112 107Z',FACE)+outline('M140 79L170 57L212 91L198 114L144 107Z',MET)+outline('M104 75L128 65L152 75L159 108L128 123L97 108Z',MET)+rect(114,84,28,10,GLASS,3)+rect(105,106,44,4,GLOW,2)
    elif f in ('delta','fighter'):
      if f=='delta':a+=outline('M128 30 L203 125 L128 109 L53 125Z',MET)+outline('M128 36L148 99 L128 116L108 99Z',FACE)+ellipse(128,81,11,20,GLASS)+line(80,110,110,97,GLOW,2)+line(176,110,146,97,GLOW,2)
      else:
        a+=outline('M128 29 L143 79 L136 128 H120L113 79Z',FACE)+ellipse(128,69,8,16,GLASS)+path('M112 86L77 69L62 104L114 111Z',MET)+path('M144 86L179 69L194 104L142 111Z',MET)
        for x in (69,172):a+=outline(f'M{x} 54 h14 v61 l-7 15 -7-15Z',MET)+rect(x+3,72,8,23,FACE,2)+ellipse(x+7,115,6,4,GLOW)
    elif f=='freighter':
      a+=circle(115,83,49,MET)+outline('M133 43L194 68L194 79L160 79V88H194V100L134 122Z',FACE)+ellipse(114,83,36,33,'none',extra='stroke="#617783" stroke-width="1.5"')+circle(115,83,16,DARK)+circle(115,83,9,GLASS)+outline('M150 105 L199 113 L201 122 L157 120Z',MET)+path('M71 109Q102 132 135 118 L138 126Q100 141 68 116Z',GLOW)
      a+=rivets([(91,53),(117,45),(143,57),(79,82),(91,112),(119,120)])
    elif f=='patrol':
      a+=outline('M128 32 Q154 40 164 77 L169 108 L152 132H104L87 108L92 77Q102 40 128 32Z',MET)+outline('M100 55Q128 40 156 55L155 80H101Z',GLASS)+outline('M99 85H157L151 121H105Z',FACE)+rect(107,91,42,13,DARK,3)+lights(115,96,4,8)+path('M94 111L64 122L75 134L116 124Z',MET)+path('M162 111L192 122L181 134L140 124Z',MET)
    elif f=='hawk':
      a+=outline('M128 34 L149 44L173 65L198 72L205 93L184 119L140 111L128 132L116 111L72 119L51 93L58 72L83 65L107 44Z',MET)+outline('M104 56L128 45L152 56L144 88H112Z',GLASS)+rect(104,93,48,20,FACE,5)+panels(109,97,38,10,4)+line(84,115,112,116,GLOW,2)+line(144,116,172,115,GLOW,2)
    elif f in ('yacht','liner'):
      organic=f=='liner'
      a+=outline('M34 88 Q64 45 117 52 Q176 58 220 88 Q177 118 117 126 Q65 119 34 88Z' if organic else 'M33 91 L76 62 Q126 47 219 86 L220 92 Q124 124 76 114Z',MET)
      a+=path('M62 89 Q98 64 178 83 L195 91 Q122 112 62 89Z',FACE)+ellipse(143,86,31,11,GLASS)+panels(91,94,80,6,8)+line(69,102,175,102,GLOW,2)
      if organic:a+=ellipse(79,82,20,10,FACE)+ellipse(112,110,24,6,GLASS)+ellipse(187,91,16,5,DARK)
    elif f in ('convoy','tugs'):
      for x,y,sc in ((73,60,.66),(146,78,.92),(83,108,.52)):
        cargo=outline('M-55 -20 H-19 L-10 -30 H35L55 -14V15L35 30H-10L-19 20H-55Z',MET)+rect(-43,-14,37,29,DARK,3)+panels(-40,-9,32,19,4)+rect(4,-14,38,29,FACE,4)+rect(19,-8,18,9,GLASS,2)+rect(-53,-12,4,24,GLOW,1)
        if f=='tugs':cargo=outline('M-50 -22L-35 -34L18 -20L46 -25L58 0L46 25L18 20L-35 34L-50 22Z',MET)+rect(-19,-14,36,28,FACE,4)+rect(21,-7,25,14,GLASS,2)+line(-41,0,0,0,GLOW,2)
        a+=group(cargo,x,y,sc,-12)
    else:raise ValueError('craft '+f)
    return a

def building(f,v):
    a=''
    # The backdrop is suited to the property class. Bounded, decorative
    # local context is represented as skyline/terrain, not a generic planet picture.
    if f in ('cloud','orbital','dock'):
      a+=path('M0 118 Q38 86 70 117 Q98 91 120 116 Q156 85 186 116 Q214 93 256 116V180H0Z',GLASS,extra='opacity=".19"')
      if f in ('orbital','dock'):a+=ellipse(128,135,118,31,'none',extra='stroke="#a3b8c5" stroke-width="5" opacity=".44"')
    elif f in ('farm','courtyard','bunker','bastion','cave','refinery','foundry'):
      a+=path('M0 126L38 66L72 104L114 61L161 106L199 63L256 122V180H0Z',DARK,extra='opacity=".8"')+path('M0 142Q100 121 256 141V180H0Z',MET,extra='opacity=".42"')
    elif f in ('aquatic','harbor','villa','sanctuary','temple','chateau'):
      a+=path('M0 121 Q43 69 87 108 Q155 62 197 107 Q231 77 256 117V180H0Z',DARK,extra='opacity=".62"')+path('M0 137 Q62 131 128 137 Q190 143 256 137V180H0Z',GLASS,extra='opacity=".35"')
      if f in ('villa','sanctuary','temple','chateau'):
        for x in (28,228):a+=rect(x,91,4,45,DARK,2)+path(f'M{x+2} 67L{x-16}107H{x+20}Z',MET)+path(f'M{x+2} 78L{x-19}117H{x+23}Z',DARK)
    else:
      for x,h in [(8,52),(35,68),(199,76),(224,48)]:a+=rect(x,134-h,19,h,DARK,1,extra='opacity=".72"')+panels(x+3,138-h,12,9,3)
    if f=='bunk':
      a+=outline('M61 55 L171 41 L194 58 V129 L61 142Z',MET)+outline('M67 64 L172 52 V123 L67 133Z',DARK)
      a+=rect(75,96,96,29,FACE,3)+rect(80,82,28,18,GLASS,3)+rect(80,100,29,12,FACE,2)+rect(110,92,55,21,MET,4)+line(70,66,170,55,GLOW,1)+rect(177,62,9,59,GLASS,1)
    elif f in ('villa','chateau','manor','sanctuary','courtyard','temple'):
      h={'villa':78,'chateau':62,'manor':65,'sanctuary':82,'courtyard':91,'temple':47}[f]
      a+=outline(f'M64 139V{h}L128 {h-22}L192 {h}V139Z',MET)
      a+=outline(f'M55 {h} L128 {h-31}L201 {h}L190 {h+9}L128 {h-13}L66 {h+9}Z',FACE)
      a+=outline(f'M114 139 V{h+18} Q128 {h+6} 142 {h+18}V139Z',DARK)
      for x in (78,151):a+=outline(f'M{x} {h+10} Q{x+13} {h-1} {x+26} {h+10}V{h+36}H{x}Z',GLASS)+line(x+13,h+9,x+13,h+36,'#d2e9ed',1)
      a+=line(62,138,194,138,GLOW,1)
      if f in ('chateau','temple'):
        for x in (51,185):a+=outline(f'M{x} 139V{h-7}L{x+12} {h-26}L{x+23} {h-7}V139Z',FACE)+rect(x+7,h+7,9,20,GLASS,1)
      if f=='courtyard':a+=outline('M50 142 L77 130 H179 L206 142L180 151H76Z',DARK)+ellipse(128,141,30,7,GLASS)
    elif f in ('apartment','spire','harbor'):
      tall=f=='spire';top=39 if tall else 56
      a+=outline(f'M70 {top+16} L133 {top} L184 {top+13}V141H70Z',MET)+outline(f'M133 {top} L184 {top+13}V141H133Z',FACE)
      for yy in range(top+23,134,14):a+=panels(77,yy,48,8,4)+panels(141,yy,35,7,3)
      a+=outline(f'M65 {top+17}H190L183 {top+8}L133 {top-4}L74 {top+7}Z',FACE)
      if tall:a+=line(133,top,133,top-22,'#cad8da',2)+circle(133,top-22,2.5,GLOW)
      if f=='harbor':a+=outline('M49 135 L207 135 L189 148H68Z',MET)+line(66,145,189,145,GLOW,1.5)
      a+=rect(116,125,21,16,DARK,2)
    elif f=='farm':
      a+=outline('M60 111 L78 87 H158L186 111V143H60Z',MET)+path('M78 87Q128 54 158 87Z',FACE)+rect(107,104,31,39,DARK,12)+rect(72,112,20,13,GLASS,2)+rect(151,112,20,13,GLASS,2)
      for x in (40,207):a+=line(x,79,x,143,FACE,3)+ellipse(x,82,12,4,MET)+ellipse(x,97,10,4,MET)+line(x-8,123,x+8,123,GLOW,1)
    elif f in ('cloud','orbital','dock'):
      a+=outline('M46 81 L83 62H173L210 81L188 119H68Z',MET)+outline('M65 82L87 70H169L191 82L173 105H83Z',GLASS)
      a+=outline('M106 62 V40 L128 24 L150 40V62Z',FACE)+rect(114,43,28,13,GLASS,3)+panels(91,89,74,10,6)+line(72,118,184,118,GLOW,2)
      if f=='dock':a+=outline('M47 119 H95 L108 142 H46Z',DARK)+outline('M209 119 H161 L148 142H210Z',DARK)+line(58,131,93,131,GLOW,2)+line(163,131,198,131,GLOW,2)
      else:a+=outline('M90 120 L106 139H150L166 120Z',DARK)+ellipse(128,140,27,5,GLOW,extra='opacity=".4"')
    elif f in ('foundry','refinery'):
      a+=outline('M51 88L78 72H174L205 88V140H51Z',MET)+rect(65,100,43,38,DARK,4)+rect(75,108,23,7,GLASS,2)
      for x in (119,163):
        a+=ellipse(x,71,17,7,FACE)+rect(x-17,71,34,64,MET,3)+ellipse(x,135,17,6,DARK)+rect(x-11,81,22,15,GLASS,3)+line(x,55,x,71,FACE,4)
      a+=outline('M58 84H198L186 75H70Z',FACE)+line(64,92,191,92,GLOW,1.4)
    elif f in ('bastion','citadel','bunker','cave'):
      a+=outline('M56 140V82L84 67L95 44L111 70L128 26L145 70L161 44L172 67L200 82V140Z',MET)+outline('M89 136V91L128 65L167 91V136Z',DARK)+outline('M105 139V100L128 87L151 100V139Z',GLASS)
      a+=rect(73,88,9,24,GLASS,1)+rect(174,88,9,24,GLASS,1)+line(60,138,196,138,GLOW,1.5)
    elif f=='aquatic':
      a+=path('M62 130 Q62 57 128 49 Q194 57 194 130Z',GLASS,extra='stroke="#b9dce9" stroke-width="1.7"')+path('M76 130 Q80 69 128 61 Q177 69 180 130Z',FACE,extra='opacity=".42"')
      a+=outline('M53 131 L72 122 H184L203 131L191 140H65Z',MET)+line(128,61,128,121,'#c2e5ed',1.5)+ellipse(128,107,54,18,'none',extra='stroke="#d1eced" stroke-width="1.2"')+rect(117,102,22,23,DARK,4)
    elif f in ('cantina','casino'):
      a+=outline('M56 70 L81 56 H175 L200 70 V140H56Z',MET)+outline('M50 70H206L196 80H60Z',FACE)+rect(64,82,128,11,GLASS,3)+lights(75,87,9,13)
      a+=outline('M110 140V104Q128 93 146 104V140Z',DARK)
      for x in (71,156):a+=rect(x,104,29,25,GLASS,4)+line(x+14,106,x+14,127,FACE,1.5)
      if f=='casino':a+=circle(128,55,11,GLASS)+path('M128 48L134 55L128 62L122 55Z',GLOW)+line(84,57,172,57,GLOW,2)
      else:a+=rect(84,68,88,6,GLOW,2)+ellipse(90,120,9,4,FACE)
    else:raise ValueError('building '+f)
    return a

def render(item_id,name,category,profile,palette):
    seed=int(hashlib.sha256(item_id.encode()).hexdigest()[:8],16)
    v=seed%9
    material,highlight,accent=COLORS[palette]
    label=escape(name)
    bg1='#111e2a'; bg2='#233e4a'
    if category in ('housing','venue'):bg2={'sand':'#5c4436','red':'#55272b','ice':'#29475d','green':'#203d3a','jade':'#2c4a47','gold':'#4c3e36','purple':'#3e3051'}.get(palette,'#253d50')
    elif category=='collectible':bg2='#3b312d' if palette in ('gold','sand','rust') else '#273949'
    elif category in ('vehicle','starship'):bg2='#1a3447'
    # All files are stand-alone static images; IDs only need be unique within a file.
    a=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 180" role="img" aria-label="{label}" style="--accent:{accent}">
    <title>{label} — original game illustration</title><defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="{bg2}"/><stop offset="1" stop-color="#080e17"/></linearGradient>
    <radialGradient id="halo"><stop stop-color="{accent}" stop-opacity=".17"/><stop offset="1" stop-color="{accent}" stop-opacity="0"/></radialGradient>
    <linearGradient id="metal" x1=".05" y1="0" x2=".92" y2=".9"><stop stop-color="{highlight}"/><stop offset=".32" stop-color="{material}"/><stop offset=".64" stop-color="{material}"/><stop offset="1" stop-color="#16242d"/></linearGradient>
    <linearGradient id="face" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="{highlight}"/><stop offset=".47" stop-color="{material}"/><stop offset="1" stop-color="#263442"/></linearGradient>
    <linearGradient id="dark" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#627b88"/><stop offset=".45" stop-color="#223441"/><stop offset="1" stop-color="#101c27"/></linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="{accent}"/><stop offset=".38" stop-color="#508896"/><stop offset=".75" stop-color="#122c42"/><stop offset="1" stop-color="#081722"/></linearGradient>
    <linearGradient id="light" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f6f4df"/><stop offset="1" stop-color="{accent}"/></linearGradient>
    <radialGradient id="floor"><stop stop-color="#02090f" stop-opacity=".9"/><stop offset="1" stop-color="#02090f" stop-opacity="0"/></radialGradient>
    </defs>'''
    a+=rect(0,0,256,180,'url(#bg)')+ellipse(128,85,128,89,'url(#halo)')+path('M0 141 H256 V180H0Z','#0a1119',extra='opacity=".55"')+ellipse(128,149,105,19,'url(#floor)')
    # Atmospheric display rails and inset panel micro-detail.
    a+=outline('M13 40 V14 H52 M204 14 H243V40 M13 140V166H52 M204 166H243V140','none','#6b818e',1)
    a+=line(18,154,238,154,'#7c94a0',.7,extra='opacity=".36"')
    if category in ('vehicle','starship'):
      for n in range(13):
        x=(seed>>(n%18))%246+4;y=(n*31+v*9)%100+13
        a+=circle(x,y,1 if n%3 else 1.5,'#c7e6f4',extra='opacity=".43"')
      a+=baseplate(53,140,150)+shipshape(profile,v)
    elif category=='droid': a+=droid(profile,v)
    elif category=='cybernetic': a+=gear(profile,v)
    elif category=='collectible': a+=collectible(profile,v)
    else:a+=building(profile,v)
    # Tiny inventory display status marks, uniquely keyed; never a text/geometry spec.
    a+=rect(19,160,27,3,accent,1,extra='opacity=".7"')
    for i in range(10):
      h=2+((seed>>(i*2))&7)%6
      a+=rect(202+i*3,165-h,1.4,h,highlight,0,extra='opacity=".64"')
    a+='</svg>\n'
    return a

def main():
    raw=json.loads((ROOT/'src/data/life.json').read_text())['assets']
    assert set(PROFILES)=={x['id'] for x in raw}, f"Inventory profiles incomplete: {set(PROFILES)^{x['id'] for x in raw}}"
    result={}
    for x in raw+[{ 'id':id, 'name':id.replace('_',' ').title(), 'type':'venue'} for id in VENUES]:
      id=x['id'];category=x['type'];profile,palette=(VENUES if category=='venue' else PROFILES)[id]
      fallback=f'./art/inventory/{id}.svg'
      (OUT/f'{id}.svg').write_text(render(id,x['name'],category,profile,palette))
      art=EXISTING.get(id,fallback)
      if not (ROOT/'public'/art.removeprefix('./')).is_file():raise FileNotFoundError(art)
      result[id]={'art':art,'fallback':fallback,'family':profile,'source':'existing-art' if art!=fallback else 'original-vector','category':category}
    (ROOT/'src/data/inventory_visual_catalog.json').write_text(json.dumps(result,indent=2)+'\n')
    print(f"{len(raw)} life assets + {len(VENUES)} venues; {len(EXISTING)} existing exact illustrations, {len(result)-len(EXISTING)} original primary illustrations and {len(result)} fallback files")
if __name__=='__main__':main()
