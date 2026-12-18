import { execSync } from 'node:child_process';

const TYPES = 'feat|fix|chore|docs|style|refactor|test|ci|build|perf';
const COMMIT_RE = new RegExp(`^(${TYPES}): [a-z0-9].*$`);
const ACCENT_RE =
  /[àáâãäåāăąæçćčđďèéêëēĕėęěìíîïĩīĭįıłńñňņòóôõöøōŏőœřśšşťțùúûüũūŭůűųýÿžźżÀÁÂÃÄÅĀĂĄÆÇĆČĐĎÈÉÊËĒĔĖĘĚÌÍÎÏĨĪĬĮİŁŃÑŇŅÒÓÔÕÖØŌŎŐŒŘŚŠŞŤȚÙÚÛÜŨŪŬŮŰŲÝŸŽŹŻ]/;
const EMOJI_RE =
  /\p{Extended_Pictographic}|[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const MERGE_RE = /^Merge /;
// Commits authored by Dependabot use GitHub's own message format.
const BOT_EMAIL_RE = /^\d+\+dependabot\[bot\]@users\.noreply\.github\.com$/;

const base = process.env.BASE_SHA;
const head = process.env.HEAD_SHA || 'HEAD';

if (!base) {
  console.error('BASE_SHA is required');
  process.exit(1);
}

const log = execSync(`git log --format=%H%x09%ae%x09%s ${base}..${head}`, {
  encoding: 'utf8',
}).trim();

if (!log) {
  console.log('No commits to validate.');
  process.exit(0);
}

const commits = log
  .split('\n')
  .filter(Boolean)
  .map((line) => {
    const [sha, email, ...subjectParts] = line.split('\t');
    return { sha, email, subject: subjectParts.join('\t') };
  })
  .filter(({ email, subject }) => !BOT_EMAIL_RE.test(email) && !MERGE_RE.test(subject));

function isInvalid(subject) {
  const s = subject;
  if (!COMMIT_RE.test(s)) return true;
  if (s.includes('(') && s.indexOf('(') < s.indexOf(':')) return true;
  if (EMOJI_RE.test(s)) return true;
  if (ACCENT_RE.test(s)) return true;
  if (s.length > 122) return true;
  return false;
}

async function isCoveredByAnotherOpenPullRequest(sha) {
  const { GITHUB_TOKEN, GITHUB_REPOSITORY, PR_NUMBER } = process.env;
  if (!GITHUB_TOKEN || !GITHUB_REPOSITORY || !PR_NUMBER) return false;

  const apiUrl = process.env.GITHUB_API_URL || 'https://api.github.com';
  const url = `${apiUrl}/repos/${GITHUB_REPOSITORY}/commits/${sha}/pulls`;

  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: 'Bearer ' + GITHUB_TOKEN,
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });
    if (!response.ok) return false;

    const pullRequests = await response.json();
    return (
      Array.isArray(pullRequests) &&
      pullRequests.some(
        ({ number, state }) => number !== Number(PR_NUMBER) && state === 'open',
      )
    );
  } catch {
    return false;
  }
}

const invalid = [];
let skipped = 0;
for (const commit of commits) {
  if (!isInvalid(commit.subject)) continue;
  if (await isCoveredByAnotherOpenPullRequest(commit.sha)) skipped++;
  else invalid.push(commit.subject);
}

if (invalid.length) {
  console.error('❌ Invalid commit message(s):');
  for (const s of invalid) console.error(`  - ${s}`);
  console.error(`
Expected format:
  <type>: <description>

Rules:
  - types: feat, fix, chore, docs, style, refactor, test, ci, build, perf
  - no scope (feat(api): ... is forbidden)
  - no emoji
  - no accents (é è à ç ...)
  - description in lower-case
  - max 122 characters

Examples:
  feat: add employee clock-in endpoint
  fix: prevent double clock-out
  docs: update gitflow conventions
`);
  process.exit(1);
}

console.log(
  `✅ ${commits.length - skipped} commit message(s) validated; ${skipped} covered by another open pull request.`,
);
