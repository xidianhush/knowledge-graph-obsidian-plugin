// Portable synthetic checks. No Obsidian, personal vault or network is required.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cwd=fileURLToPath(new URL('../',import.meta.url));
const checks=['build','i18n_check','core_check','tap_feedback_check','pipeline_contract_check','pipeline_parse_cache_check','settings_check',
  'layout_prototype_check','layout_edit_check','layout_state_check',
  'layout_rename_check','layout_rename_extended_check','layout_incremental_check','layout_compact_check','sync_causal_check','sync_layout_check','sync_author_check','sync_wire_check','sync_reconcile_check','sync_coordinator_check','sync_host_check','sync_private_config_check','sync_lifecycle_check','sync_local_work_check','sync_receive_check','sync_publish_probe_check','sync_connection_catalog_check','sync_auto_publish_check','sync_unified_host_check','sync_unified_candidate_check','sync_settings_check','sync_settings_host_check'];
checks.push('sync_unified_delivery_check');
checks.push('sync_unified_g4_check');
checks.push('sync_structural_convergence_check');
checks.push('sync_structural_completion_check');
checks.push('sync_registry_scope_check');
checks.push('sync_idle_status_check');
checks.push('sync_unified_g5_check');
checks.push('sync_g6_check');
checks.push('sync_g7_check');
checks.push('sync_g8_check');
checks.push('sync_g8_build_check');
checks.push('sync_join_identity_check');
checks.push('sync_current_join_check');
checks.push('sync_bootstrap_check');
checks.push('sync_easy_setup_check');
checks.push('sync_conflict_ux_check','settings_viewport_check');
checks.push('exclusion_rules_check');
checks.push('sync_first_use_check');
checks.push('sync_pre_origin_write_check');
checks.push('sync_replay_cache_check');
checks.push('layout_upgrade_check');
checks.push('sync_scoped_performance_check','sync_scoped_budget_check','sync_scope_join_policy_check','sync_scoped_contract_check','sync_scoped_session_check','sync_scoped_disk_check','sync_scoped_transport_check','sync_scoped_workflows_check','sync_scoped_runtime_check','sync_scoped_recovery_check','sync_scoped_restore_check','sync_scoped_host_check','scope_impact_check','dialog_dismiss_check','sync_scoped_process_check');
checks.push('sync_scoped_interaction_check','sync_scoped_empty_legacy_check');
checks.push('sync_upgrade_101_check','sync_scope_pending_hotfix_check','sync_structure_refresh_check','sync_structure_unpublished_hotfix_check','sync_structure_stuck_pending_check','sync_local_layout_repair_check','sync_wait_rapid_repro');
checks.push('sync_private_budget_check','sync_private_compact_check','sync_phase5_cache_check');
checks.push('sync_pending_user_scope_check','sync_review_loop_probe','sync_scope_intent_check','sync_scope_geometry_check','sync_layout_locale_check');
for(const name of checks)execFileSync(process.execPath,[`scripts/${name}.mjs`],{cwd,stdio:'inherit'});
console.log(`Completed build and ${checks.length-1} synthetic check scripts.`);
