import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// The sidebar has two "label + Change…" rows: the toolkit at the top and the
// project at the bottom. Each is a <span> and a <button> next to each other in
// the JSX, and React drops the line break between them, so without a gap from
// the stylesheet the row reads "Project: FlavianChange…" (issue #8).

const css = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), '../../src/renderer/styles/app.css'),
  'utf8'
);

function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  assert.ok(match, `no rule for ${selector} in app.css`);
  return match[1];
}

for (const row of ['.toolkit-info', '.project-info']) {
  test(`${row} keeps its label and its Change… button apart`, () => {
    const body = rule(row);
    assert.match(body, /display:\s*flex;/, `${row} is not a flex row`);
    assert.match(body, /gap:\s*[1-9]\d*px;/, `${row} has no gap between its children`);
  });

  test(`${row} lines its button up with the label`, () => {
    // .link-btn has 4px of top padding for when it stands on its own line.
    assert.match(rule(`${row} .link-btn`), /padding:\s*0;/);
  });
}
