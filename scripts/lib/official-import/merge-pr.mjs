/**
 * Wait for official-import PR CI, then squash-merge.
 * Never uses --admin. Never merges while checks are pending or failed.
 */

export const REQUIRED_PR_CHECKS = ['validate', 'build'];
export const DEFAULT_MERGE_TIMEOUT_MS = 12 * 60 * 1000;
export const DEFAULT_INITIAL_DELAY_MS = 5000;
export const DEFAULT_MAX_DELAY_MS = 30000;

const PENDING_STATES = new Set([
  'QUEUED',
  'IN_PROGRESS',
  'PENDING',
  'WAITING',
  'REQUESTED',
  'EXPECTED',
]);
const FAILED_CONCLUSIONS = new Set([
  'FAILURE',
  'CANCELLED',
  'TIMED_OUT',
  'ACTION_REQUIRED',
  'STARTUP_FAILURE',
  'STALE',
  'ERROR',
]);
const PASSED_CONCLUSIONS = new Set(['SUCCESS', 'NEUTRAL', 'SKIPPED']);

export function backoffMs(attempt, {
  initialDelayMs = DEFAULT_INITIAL_DELAY_MS,
  maxDelayMs = DEFAULT_MAX_DELAY_MS,
} = {}) {
  const n = Math.max(0, Number(attempt) || 0);
  return Math.min(maxDelayMs, Math.round(initialDelayMs * (1.5 ** n)));
}

export function normalizeCheck(raw = {}) {
  const name = String(raw.name || raw.context || '').trim();
  const status = String(raw.status || '').toUpperCase();
  const conclusion = String(raw.conclusion || raw.state || '').toUpperCase();
  let bucket = 'pending';
  if (PENDING_STATES.has(status) || PENDING_STATES.has(conclusion) || (!status && !conclusion)) {
    bucket = 'pending';
  } else if (FAILED_CONCLUSIONS.has(conclusion) || FAILED_CONCLUSIONS.has(status)) {
    bucket = 'fail';
  } else if (conclusion === 'SKIPPED' || status === 'SKIPPED') {
    bucket = 'skipping';
  } else if (PASSED_CONCLUSIONS.has(conclusion) || conclusion === 'SUCCESS') {
    bucket = 'pass';
  } else if (status === 'COMPLETED' && !conclusion) {
    bucket = 'pending';
  }
  return { name, status, conclusion, bucket, raw };
}

export function summarizeChecks(rollup = [], requiredNames = REQUIRED_PR_CHECKS) {
  const checks = (Array.isArray(rollup) ? rollup : []).map(normalizeCheck);
  const pending = checks.filter(check => check.bucket === 'pending');
  const failed = checks.filter(check => check.bucket === 'fail');
  const byName = new Map();
  for (const check of checks) {
    if (!check.name) continue;
    const prev = byName.get(check.name) || [];
    prev.push(check);
    byName.set(check.name, prev);
  }
  const missingRequired = requiredNames.filter(name => !byName.has(name));
  const pendingRequired = requiredNames.filter(name => {
    const rows = byName.get(name) || [];
    return rows.some(check => check.bucket === 'pending');
  });
  const failedRequired = requiredNames.filter(name => {
    const rows = byName.get(name) || [];
    return rows.some(check => check.bucket === 'fail');
  });
  const requiredPassed = requiredNames.every(name => {
    const rows = byName.get(name) || [];
    return rows.length > 0 && rows.every(check => check.bucket === 'pass' || check.bucket === 'skipping');
  });
  return {
    checks,
    pending,
    failed,
    missingRequired,
    pendingRequired,
    failedRequired,
    requiredPassed,
    anyFailed: failed.length > 0,
    anyPending: pending.length > 0,
    empty: checks.length === 0,
  };
}

export function formatMergeDiagnostics({ pr, view, summary, reason }) {
  const lines = [
    `Official-import merge stopped: ${reason}`,
    `PR: ${pr}`,
    `state=${view?.state || 'unknown'} mergeStateStatus=${view?.mergeStateStatus || 'unknown'} head=${view?.headRefOid || 'unknown'}`,
  ];
  const checks = summary?.checks || [];
  if (!checks.length) {
    lines.push('checks: none reported yet');
  } else {
    lines.push('checks:');
    for (const check of checks) {
      lines.push(`  - ${check.name || '(unnamed)'}: ${check.bucket} status=${check.status || '-'} conclusion=${check.conclusion || '-'}`);
    }
  }
  if (summary?.missingRequired?.length) {
    lines.push(`missing required checks: ${summary.missingRequired.join(', ')}`);
  }
  return lines.join('\n');
}

export function decideMergeAction({ view, summary }) {
  const state = String(view?.state || '').toUpperCase();
  const mergeState = String(view?.mergeStateStatus || '').toUpperCase();
  if (state === 'MERGED') return { action: 'done', reason: 'already merged' };
  if (state === 'CLOSED') return { action: 'fail', reason: 'PR closed without merge' };
  if (summary.anyFailed || summary.failedRequired.length) {
    return { action: 'fail', reason: 'CI checks failed' };
  }
  if (summary.empty || summary.missingRequired.length || summary.anyPending || summary.pendingRequired.length) {
    return { action: 'wait', reason: 'CI checks still pending or not yet reported' };
  }
  if (!summary.requiredPassed) {
    return { action: 'wait', reason: 'required CI checks have not all passed' };
  }
  if (mergeState === 'UNKNOWN' || mergeState === '') {
    return { action: 'wait', reason: 'GitHub has not finished computing mergeability' };
  }
  if (mergeState === 'DIRTY') return { action: 'fail', reason: 'PR has merge conflicts' };
  if (mergeState === 'BEHIND') return { action: 'fail', reason: 'PR head is behind the base branch' };
  if (mergeState === 'DRAFT') return { action: 'fail', reason: 'PR is still a draft' };
  if (mergeState === 'BLOCKED') {
    return { action: 'enable-auto', reason: 'required checks passed; waiting on remaining merge requirements' };
  }
  if (mergeState === 'CLEAN' || mergeState === 'HAS_HOOKS') {
    return { action: 'squash', reason: 'CI checks passed and mergeable_state is clean' };
  }
  if (mergeState === 'UNSTABLE') {
    return { action: 'fail', reason: 'mergeable_state is unstable after checks finished' };
  }
  return { action: 'wait', reason: `unhandled mergeStateStatus ${mergeState}` };
}

export async function waitAndSquashMergeOfficialImportPr({
  pr,
  gh,
  now = () => Date.now(),
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
  log = message => console.log(message),
  timeoutMs = DEFAULT_MERGE_TIMEOUT_MS,
  initialDelayMs = DEFAULT_INITIAL_DELAY_MS,
  maxDelayMs = DEFAULT_MAX_DELAY_MS,
  requiredChecks = REQUIRED_PR_CHECKS,
} = {}) {
  if (!pr) throw new Error('PR URL or number is required');
  if (!gh?.view || !gh?.squashMerge || !gh?.enableAutoSquash) {
    throw new Error('gh client with view/squashMerge/enableAutoSquash is required');
  }
  const started = now();
  let attempt = 0;
  let lastView = null;
  let lastSummary = summarizeChecks([], requiredChecks);
  let autoEnabled = false;

  while (now() - started <= timeoutMs) {
    lastView = await gh.view(pr);
    lastSummary = summarizeChecks(lastView.statusCheckRollup, requiredChecks);
    const decision = decideMergeAction({ view: lastView, summary: lastSummary });
    log(`[merge] attempt=${attempt + 1} state=${lastView.state} mergeStateStatus=${lastView.mergeStateStatus} decision=${decision.action} (${decision.reason})`);
    for (const check of lastSummary.checks) {
      log(`[merge] check ${check.name || '(unnamed)'}: ${check.bucket}`);
    }

    if (decision.action === 'done') {
      log(`[merge] ${pr} is merged.`);
      return { ok: true, merged: true, view: lastView };
    }
    if (decision.action === 'fail') {
      const diagnostics = formatMergeDiagnostics({
        pr,
        view: lastView,
        summary: lastSummary,
        reason: decision.reason,
      });
      log(diagnostics);
      const error = new Error(decision.reason);
      error.diagnostics = diagnostics;
      throw error;
    }
    if (decision.action === 'enable-auto') {
      if (!autoEnabled && !lastView.autoMergeRequest) {
        const enabled = await gh.enableAutoSquash(pr);
        if (enabled.ok) {
          autoEnabled = true;
          log(`[merge] enabled GitHub squash auto-merge for ${pr}`);
        } else {
          log(`[merge] GitHub auto-merge not enabled yet: ${enabled.stderr || enabled.stdout || 'unknown error'}`);
        }
      } else {
        log(`[merge] waiting for GitHub auto-merge on ${pr}`);
      }
    }
    if (decision.action === 'squash') {
      const merged = await gh.squashMerge(pr, lastView.headRefOid);
      if (merged.ok) {
        log(`[merge] squash-merged ${pr}`);
        return { ok: true, merged: true, view: lastView };
      }
      log(`[merge] squash merge not accepted yet: ${merged.stderr || merged.stdout || 'unknown error'}`);
    }

    const delay = backoffMs(attempt, { initialDelayMs, maxDelayMs });
    attempt += 1;
    if (now() - started + delay > timeoutMs) break;
    log(`[merge] sleeping ${delay}ms before retry`);
    await sleep(delay);
  }

  const diagnostics = formatMergeDiagnostics({
    pr,
    view: lastView,
    summary: lastSummary,
    reason: `timed out after ${timeoutMs}ms waiting for CI and merge`,
  });
  log(diagnostics);
  const error = new Error('timed out waiting for official-import PR checks');
  error.diagnostics = diagnostics;
  throw error;
}
