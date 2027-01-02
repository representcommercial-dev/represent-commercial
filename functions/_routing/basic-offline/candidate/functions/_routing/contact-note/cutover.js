// Offline proposal. No environment binding or live switch is installed.
export const HOLD_POLICY = Object.freeze({phase:'hold', attributionEnabled:false});
const phases = new Set(['hold','paused','receipt','rollback-paused']);
const required = ['activation','mailboxAccessDecision','mailboxRuntime','receiptValidation','storageAndRecovery','runtimeCompatibility','legacyWriterDrained','followUpOperation','cutover','noteEndpointDecision'];
const fail = code => { throw Error(code); };
export function phaseOf(policy) {
  if (!policy || !phases.has(policy.phase) || policy.attributionEnabled !== false) fail('CUTOVER_POLICY_INVALID');
  return policy.phase;
}
// The whole legacy endpoint is fenced. Browser fields never choose a writer.
// Default hold preserves the EXISTING writer; it does not activate the new one.
export function legacyCutoverResponse(policy=HOLD_POLICY) {
  try { if (phaseOf(policy)==='hold') return null; } catch (_) {}
  return Response.json({ok:false, error:'CRM_HANDOFF_HELD', crm_writer_enabled:false,
    crm_status:'unconfirmed', email_status:'not_verified_by_this_endpoint'},
    {status:503,headers:{'Cache-Control':'no-store','Retry-After':'300'}});
}
export function receiptConfig(policy, inventory, now=Date.now()) {
  if (phaseOf(policy)!=='receipt') fail('IMPLEMENTATION_ON_HOLD');
  if (!policy.approvalReferences || required.some(k=>typeof policy.approvalReferences[k]!=='string'||policy.approvalReferences[k].trim().length<8)) fail('APPROVAL_EVIDENCE_REQUIRED');
  if (policy.locationId!=='s6NVpre4Oyvxkz8UXecn') fail('LOCATION_MISMATCH');
  if (!Number.isSafeInteger(policy.since)||policy.since<0||policy.since>now||typeof policy.epoch!=='string'||policy.epoch.length<8) fail('CUTOVER_BOUNDARY_REQUIRED');
  if (!policy.legacyFenceRevision || !policy.exceptionOwner || !policy.reviewChannel || !policy.reviewCadence) fail('OPERATIONAL_CONFIG_REQUIRED');
  if (policy.attributionEnabled!==false||policy.historicalReplay!==false) fail('SCOPE_ON_HOLD');
  const expected=inventory.map(x=>x.source).sort();
  if (!Array.isArray(policy.sources)||policy.sources.some(x=>typeof x!=='string')||JSON.stringify([...policy.sources].sort())!==JSON.stringify(expected)) fail('FULL_SOURCE_OWNERSHIP_REQUIRED');
  const manual=inventory.filter(x=>x.manual).map(x=>x.source).sort();
  if (!Array.isArray(policy.manualSources)||JSON.stringify([...policy.manualSources].sort())!==JSON.stringify(manual)) fail('MANUAL_PARTIES_REQUIRED');
  if (!Array.isArray(policy.recipients)||policy.recipients.length!==2||JSON.stringify([...policy.recipients].sort())!==JSON.stringify(['enquiries@represent.au','referrals@represent.au'])) fail('RECIPIENT_COVERAGE_REQUIRED');
  return {draftEnabled:true,locationId:policy.locationId,epoch:policy.epoch,since:policy.since,
    exclusiveWriter:true,downstreamReviewed:true,sources:[...policy.sources],recipients:[...policy.recipients]};
}
export function assertFence(evidence, policy, now=Date.now()) {
  if (evidence?.legacyBlocked!==true||evidence.epoch!==policy.epoch||evidence.revision!==policy.legacyFenceRevision||!Number.isSafeInteger(evidence.observedAt)||evidence.observedAt>now||now-evidence.observedAt>30000) fail('LEGACY_FENCE_UNVERIFIED');
}
