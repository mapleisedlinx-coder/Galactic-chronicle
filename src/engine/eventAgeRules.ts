// Choice-level age floors for authored stories whose safe and hazardous branches
// share one event. Keep childhood learning, family care and shelter choices available.
// These identifiers correspond to catalog choices (not guesses from localized text).
export const EVENT_CHOICE_AGE_FLOORS: Readonly<Record<string, number>> = Object.freeze(Object.fromEntries([
  [6, ['pay_droid_repair']],
  [16, [
    're_youth_graffiti','hr_nihil_defend','hr_nihil_evade',
    'raid_turret','bs_aid','dr_smash','mando_duel_accept','or_swoop_pilot','aor_t16_fly',
    're_inq_distract','fo_swp_jam','re_chk_bolt','aor_ald_sanctuary',
    'jcw_ev_01_taris_quarantine_c1','jcw_ev_01_taris_quarantine_c2',
    'jcw_ev_07_leviathan_interception_c1','jcw_ev_07_leviathan_interception_c2',
    'jcw_ev_08_star_forge_battle_c1','jcw_ev_08_star_forge_battle_c2',
    'leg_ev_01_ossus_massacre_echo_c1','leg_ev_01_ossus_massacre_echo_c2',
    'leg_ev_02_imperial_knight_oath_c1','leg_ev_03_mynock_contraband_c1',
    'leg_ev_04_mon_cal_shipyard_heist_c1','leg_ev_04_mon_cal_shipyard_heist_c2',
    'ghw_ev_03_sadow_illusions_c1','ghw_ev_03_sadow_illusions_c2',
    'ghw_ev_05_massassi_boarding_c1','ghw_ev_05_massassi_boarding_c2',
    'ghw_ev_07_primus_goluud_c1','ghw_ev_07_primus_goluud_c2',
    'ghw_ev_08_yavin_exile_c1','ghw_ev_08_yavin_exile_c2','ghw_ev_27_cinnagar_artisan_guild_c1',
    'nsw_ev_01_army_of_light_call_c1','nsw_ev_01_army_of_light_call_c2',
    'nsw_ev_03_brotherhood_equals_c1','nsw_ev_03_brotherhood_equals_c2',
    'nsw_ev_21_ambria_refugee_hearth_c2','nsw_ev_27_frontier_harvest_truce_c2',
    'lr_stark_escort','lr_naboo_run','lr_naboo_smuggle_diplomat',
    'lr_dex_follow','lr_sith_pursue','fo_hos_bunker','fo_hos_resist',

  ]],
  [18, [
    'monetize_fame','ghw_ev_22_daragon_beacon_c2','jcw_ev_29_onderon_heirloom_auction_c1','jcw_ev_29_onderon_heirloom_auction_c2','lr_opera_schmooze','re_ful_assist','re_ful_report','njo_ur_fund','leg_ev_21_roan_fel_shadow_court_c1',
    'wager_on_underdog','pod_bet','lr_boonta_tune','lr_boonta_network','hr_fair_network','lr_naboo_trade','bac_donate','bac_hoard','or_kolto_aid','or_kolto_speculate','re_chk_bribe','chk_bluff','cw_chr_sell','ghw_ill_exploit','auction_to_guild','ghw_ev_27_cinnagar_artisan_guild_c2','ghw_ev_01_daragon_jump_c1','ghw_ev_01_daragon_jump_c2','lr_stark_negotiate','lr_arch_sell','doj_kyb_sell','doj_uni_broker','nr_nev_mediate','nsw_ev_22_thought_bomb_rumors_c1','nsw_ev_22_thought_bomb_rumors_c2','nsw_ev_24_family_cortosis_workshop_c1',
    'hr_sabacc_play','jcw_ev_06_pazaak_championship_c1','jcw_ev_06_pazaak_championship_c2',
    'nsw_ev_02_apatros_cortosis_c1','nsw_ev_02_apatros_cortosis_c2',
    'spice_run','jcw_ev_20_taris_rakghoul_serum_c1','jcw_ev_20_taris_rakghoul_serum_c2',
    'jcw_taris_smuggle','jcw_manaan_smuggle','mw_kol_divert','leg_oss_shelter','fo_con_hide',
    'hr_chart_hutt','ghw_ev_04_empress_teta_carbonite_c2','lr_bs_broker','aor_bounty_buyout',
    'leg_ev_02_imperial_knight_oath_c2','leg_ev_05_triumvirate_dawn_c1','jd_mediate','jd_strike',
    'sen_expose','lr_nab_lobby','lr_raxus_loyalist','lr_raxus_sympathize','lr_mca_peace','lr_mca_defense',
    'lr_noconf_palpatine','leg_bast_broker','ghw_ev_24_kirrek_mining_blockade_c1',
    'ghw_ev_26_senate_emergency_draft_c1','nsw_ev_05_ruusan_reformation_c1',
    'nsw_ev_05_ruusan_reformation_c2','nsw_ev_19_jedi_lord_tithe_c1',
  ]],
].flatMap(([age, ids]) => (ids as string[]).map(id => [id, age as number]))));
