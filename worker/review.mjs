import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const remote = args[0] === '--remote';
if (remote) args.shift();
const [action = 'list', value] = args;
let query;

if (action === 'list' && (!value || ['pending', 'approved', 'hidden'].includes(value))) {
  query = `SELECT id, nickname, color, message, datetime(created_at / 1000, 'unixepoch') AS submitted_utc
          FROM notes WHERE status = '${value || 'pending'}' ORDER BY created_at DESC LIMIT 40`;
}
if (/^[a-f0-9]{32}$/.test(value ?? '')) {
  if (action === 'approve') {
    query = `UPDATE notes SET status = 'approved', approved_at = ${Date.now()}
             WHERE id = '${value}' AND status != 'approved' RETURNING id, status`;
  }
  if (action === 'hide') {
    query = `UPDATE notes SET status = 'hidden' WHERE id = '${value}' RETURNING id, status`;
  }
}

if (!query || args.length > 2) {
  console.error('用法：npm run guestbook:review -- [--remote] list [pending|approved|hidden] / approve ID / hide ID');
  process.exitCode = 1;
} else {
  const result = spawnSync(process.execPath, [
    'node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', 'guestbook',
    remote ? '--remote' : '--local', '--command', query,
  ], { cwd: fileURLToPath(new URL('../', import.meta.url)), stdio: 'inherit' });
  process.exitCode = result.status ?? 1;
  if (result.error) console.error(result.error.message);
}
