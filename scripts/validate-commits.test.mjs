import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const script = new URL('./validate-commits.mjs', import.meta.url);

async function validateWithPullRequests(pullRequests) {
  const directory = mkdtempSync(join(tmpdir(), 'validate-commits-'));
  const server = createServer((request, response) => {
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(pullRequests));
  });

  try {
    execFileSync('git', ['init', '-q', directory]);
    execFileSync('git', ['-C', directory, 'config', 'user.name', 'Test']);
    execFileSync('git', ['-C', directory, 'config', 'user.email', 'test@example.com']);
    writeFileSync(join(directory, 'file.txt'), 'base');
    execFileSync('git', ['-C', directory, 'add', 'file.txt']);
    execFileSync('git', ['-C', directory, 'commit', '-qm', 'feat: base commit']);
    const base = execFileSync('git', ['-C', directory, 'rev-parse', 'HEAD'], {
      encoding: 'utf8',
    }).trim();
    writeFileSync(join(directory, 'file.txt'), 'head');
    execFileSync('git', ['-C', directory, 'commit', '-qam', 'bad message']);

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    const child = spawn('node', [script.pathname], {
      cwd: directory,
      env: {
        ...process.env,
        BASE_SHA: base,
        GITHUB_API_URL: `http://127.0.0.1:${port}`,
        GITHUB_REPOSITORY: 'SayliDev/time-manager-5',
        GITHUB_TOKEN: 'test-token',
        PR_NUMBER: '17',
      },
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (data) => (stdout += data));
    child.stderr.on('data', (data) => (stderr += data));
    const status = await new Promise((resolve) => child.on('close', resolve));
    return { status, stdout, stderr };
  } finally {
    await new Promise((resolve) => server.close(resolve));
    rmSync(directory, { recursive: true, force: true });
  }
}

test('allows an invalid commit covered by another open pull request', async () => {
  const result = await validateWithPullRequests([
    { number: 17, state: 'open' },
    { number: 8, state: 'open' },
  ]);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /1 covered by another open pull request/);
});

test('still rejects invalid commits not covered by another open pull request', async () => {
  const result = await validateWithPullRequests([
    { number: 17, state: 'open' },
    { number: 8, state: 'closed' },
  ]);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /bad message/);
});
