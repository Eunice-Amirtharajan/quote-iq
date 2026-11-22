// PostToolUse hook: run the backend's Prettier on a backend .ts file Claude just wrote or edited.
// The frontend has no Prettier config (ESLint only), so formatting it would churn every file.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

let input = '';
for await (const chunk of process.stdin) input += chunk;

const file = JSON.parse(input || '{}').tool_input?.file_path;
if (!file || !file.endsWith('.ts')) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const backend = join(root, 'backend');
const rel = relative(backend, resolve(file));
if (rel.startsWith('..') || rel.startsWith('node_modules')) process.exit(0);

const prettier = join(backend, 'node_modules', 'prettier', 'bin', 'prettier.cjs');
if (!existsSync(prettier)) process.exit(0);

const result = spawnSync(process.execPath, [prettier, '--write', rel], {
  cwd: backend,
  encoding: 'utf8',
});
if (result.status !== 0) {
  // Non-blocking: show the formatter error to Claude without failing the edit
  console.error(`prettier failed on ${rel}: ${result.stderr.trim()}`);
}
