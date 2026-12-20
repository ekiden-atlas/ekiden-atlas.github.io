#!/usr/bin/env node
/**
 * After an official-import PR is opened, wait for CI and squash-merge.
 * Usage: node scripts/merge-official-import-pr.mjs <pr-url-or-number>
 */
import { spawnSync } from 'node:child_process';
import { waitAndSquashMergeOfficialImportPr } from './lib/official-import/merge-pr.mjs';

const pr = process.argv[2];
if (!pr) {
  console.error('Usage: node scripts/merge-official-import-pr.mjs <pr-url-or-number>');
  process.exit(2);
}

function runGh(args) {
  const result = spawnSync('gh', args, { encoding: 'utf8' });
  return {
    ok: result.status === 0,
    status: result.status,
    stdout: (result.stdout || '').trim(),
    stderr: (result.stderr || '').trim(),
  };
}

const gh = {
  async view(target) {
    const result = runGh([
      'pr', 'view', String(target),
      '--json', 'state,mergeStateStatus,statusCheckRollup,headRefOid,autoMergeRequest,url,number',
    ]);
    if (!result.ok) {
      throw new Error(`gh pr view failed: ${result.stderr || result.stdout || result.status}`);
    }
    return JSON.parse(result.stdout);
  },
  async enableAutoSquash(target) {
    return runGh(['pr', 'merge', '--auto', '--squash', String(target)]);
  },
  async squashMerge(target, sha) {
    const args = ['pr', 'merge', '--squash', String(target)];
    if (sha) args.push('--match-head-commit', sha);
    return runGh(args);
  },
};

try {
  await waitAndSquashMergeOfficialImportPr({ pr, gh });
} catch (error) {
  if (error?.diagnostics) console.error(error.diagnostics);
  else console.error(error?.stack || String(error));
  process.exit(1);
}
