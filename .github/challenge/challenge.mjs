// Fixed steps around the reviewer. No AI in here.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const dir = process.env.CHALLENGE_DIR || join(process.env.RUNNER_TEMP, 'challenge');
const file = name => join(dir, name);
const json = name => JSON.parse(readFileSync(file(name), 'utf8'));
const REPORT = '<!-- challenge:report -->';
const STOP = '<!-- challenge:stop -->';
const MAX_ROUNDS = 2;

function output(name, value) {
  appendFileSync(process.env.GITHUB_OUTPUT, `${name}<<CHALLENGE_EOF\n${value}\nCHALLENGE_EOF\n`);
}

// Comments must not ping people or link back to Umami's own project.
const clean = text =>
  String(text ?? '')
    .replace(/@(?=\w)/g, '@\u200b')
    .replace(/umami-software\/umami/g, 'umami-software/\u200bumami')
    .replace(/<!--/g, '&lt;!--')
    .trim();
const line = text => clean(text).replace(/\s*\n\s*/g, ' ');
const label = text => line(text).replace(/[.:]+$/, '');
const fold = (title, items) => `<details>\n<summary>${title}</summary>\n\n${items.join('\n')}\n\n</details>`;

async function github(path) {
  const res = await fetch(`${process.env.GITHUB_API_URL}/repos/${process.env.GITHUB_REPOSITORY}${path}`, {
    headers: { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: 'application/vnd.github+json' },
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status} for ${path}`);
  return res.json();
}

export function findTicketNumber(description) {
  return /\b(?:closes|fixes|resolves|refs)\s+#(\d+)/i.exec(description ?? '')?.[1];
}

async function prepare() {
  const { pull_request: pr, repository } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const comments = [];
  for (let page = 1; ; page++) {
    const batch = await github(`/issues/${pr.number}/comments?per_page=100&page=${page}`);
    comments.push(...batch.filter(c => c.user.login === 'github-actions[bot]'));
    if (batch.length < 100) break;
  }
  const rounds = comments.filter(c => c.body.includes(REPORT)).length;
  const version = pr.head.sha.slice(0, 7);

  if (rounds >= MAX_ROUNDS) {
    if (!comments.some(c => c.body.includes(STOP))) {
      output('body', `${STOP}\n**The second agent has stopped after ${MAX_ROUNDS} rounds.** Version ${version} and anything later has not been reviewed. It's yours to decide.`);
    }
    return output('run', 'false');
  }

  const number = findTicketNumber(pr.body);
  const issue = number && (await github(`/issues/${number}`));
  if (!issue || issue.pull_request || issue.user.login !== repository.owner.login) {
    output('body', `**Not reviewed: no ticket found.** The description needs a line like "Closes #12" that points to an issue you opened on this repo. Add it, then close and reopen the pull request.`);
    return output('run', 'false');
  }

  const change = readFileSync(file('change.diff'), 'utf8');
  writeFileSync(
    file('prompt.md'),
    `${readFileSync(file('instructions.md'), 'utf8')}\n\n<ticket>\n# ${issue.title}\n\n${issue.body ?? ''}\n</ticket>\n\n<change>\n${change}\n</change>\n`,
  );
  writeFileSync(file('state.json'), JSON.stringify({ round: rounds + 1, version, ticket: number, checks: /^diff --git a\/\.github\//m.test(change) }));
  output('run', 'true');
}

export function confirmed(proof, rerun) {
  const name = basename(proof ?? '');
  const result = rerun?.testResults?.find(t => t.name.endsWith(`/src/challenge/${name}`));
  return Boolean(result?.assertionResults?.some(a => a.status === 'failed'));
}

export function render(answer, rerun, state, readProof) {
  const found = answer?.structured_output;
  const footer = `Round ${state.round} of ${MAX_ROUNDS}, version ${state.version}, ticket #${state.ticket}.`;
  if (!found || answer.is_error) {
    const reason = answer?.is_error ? line(answer.result).slice(0, 300) : 'the reviewer stopped without a report';
    return `**The second agent didn't finish, so this version is not reviewed.** Reason: ${reason}\n\n${footer.replace(/^Round \d+ of \d+, v/, 'V')} This doesn't use up a round.`;
  }

  const real = found.breaks.filter(b => confirmed(b.proof_file, rerun));
  const unproven = found.breaks.filter(b => !real.includes(b));
  const out = [REPORT];
  out.push(real.length ? `**The second agent broke this change in ${real.length} ${real.length === 1 ? 'way' : 'ways'}.**` : `**The second agent couldn't break this change.** That isn't an approval.`);
  if (state.checks) out.push(`⚠️ This change edits files under \`.github\`, where the checks live. Read those lines yourself.`);
  if (found.stricter_path) out.push(`⚠️ ${line(found.stricter_path)}`);

  real.forEach((b, i) => {
    out.push(`### ${i + 1}. ${line(b.title)}\n\n- **What happens:** ${line(b.happens)}\n- **What should happen:** ${line(b.should_happen)}\n- **Why that's expected:** ${line(b.why_expected)}\n- **Where:** ${line(b.where)}\n- **Proof:** the test below fails on this version. A script reran it.`);
    const code = readProof(basename(b.proof_file));
    out.push(`<details>\n<summary>The test</summary>\n\n~~~~ts\n${clean(code).slice(0, 6000)}\n~~~~\n\n</details>`);
  });

  const worries = [
    ...unproven.map(b => `- ${label(b.title)}: ${line(b.happens)} (${line(b.where)}). It was reported as a break, but the rerun didn't confirm it.`),
    ...found.worries.map(w => `- ${label(w.text)} (${line(w.where)}).${w.already_there ? ' It was already there before this change.' : ''}`),
  ];
  if (worries.length) out.push(`### Worries, not shown\n\n${worries.join('\n')}`);
  out.push(fold(`What it tried (${found.tried.length})`, found.tried.map(t => `- **${label(t.what)}:** ${line(t.result)}`)));
  if (found.not_checked.length) out.push(fold(`Not checked (${found.not_checked.length})`, found.not_checked.map(n => `- ${line(n)}`)));
  out.push(`---\n${footer} ${answer.num_turns} turns, ${Math.max(1, Math.round(answer.duration_ms / 60000))} min.`);
  return out.join('\n\n').slice(0, 60000);
}

function report() {
  const read = name => (existsSync(file(name)) ? json(name) : null);
  let answer = null;
  try {
    answer = read('answer.json');
  } catch {}
  const readProof = name => {
    const path = join('src/challenge', name);
    return existsSync(path) ? readFileSync(path, 'utf8') : '';
  };
  output('body', render(answer, read('rerun.json'), json('state.json'), readProof));
  if (!answer?.structured_output || answer.is_error) process.exitCode = 1;
}

if (process.argv[2] === 'prepare') await prepare();
if (process.argv[2] === 'report') report();
