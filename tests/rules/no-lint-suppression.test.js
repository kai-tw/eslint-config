import { test } from 'node:test';
import { RuleCase } from '../support/rule-case.js';

const rule = new RuleCase('no-lint-suppression');

const filename = 'src/domain/lantern.ts';

class ExpectedErrors {
  /**
   * The one report of the rule, with the code left after its suggestion is applied.
   * @param {string} directive
   * @param {string} output
   */
  suppression(directive, output) {
    return [
      {
        messageId: 'suppression',
        data: { directive },
        suggestions: [{ messageId: 'removeComment', data: { directive }, output }],
      },
    ];
  }
}

const expected = new ExpectedErrors();
const reported = expected.suppression.bind(expected);

/** @type {[string, string, object[]][]} title, code, errors */
const invalidCases = [
  [
    'a comment above the line that it names a rule for',
    '// eslint-disable-next-line no-console\nconsole.log(1);\n',
    reported('eslint-disable-next-line', 'console.log(1);\n'),
  ],
  [
    'a comment after code that names a rule',
    'console.log(1); // eslint-disable-line no-console\nconst total = 1;\n',
    reported('eslint-disable-line', 'console.log(1);\nconst total = 1;\n'),
  ],
  [
    'a block comment before code on the same line',
    '/* eslint-disable-line no-console */ console.log(1);\n',
    reported('eslint-disable-line', 'console.log(1);\n'),
  ],
  [
    'a block comment in the middle of a line',
    'run(a, /* eslint-disable-line no-console */ b);\n',
    reported('eslint-disable-line', 'run(a, b);\n'),
  ],
  [
    'a block comment that switches a rule off for the rest of the file',
    'const first = 1;\n/* eslint-disable no-console */\nconsole.log(first);\n',
    reported('eslint-disable', 'const first = 1;\nconsole.log(first);\n'),
  ],
  [
    'a block comment with a reason after two dashes',
    '/* eslint-disable no-console -- the CLI prints here */\nconsole.log(1);\n',
    reported('eslint-disable', 'console.log(1);\n'),
  ],
  [
    'a block comment that spans lines',
    'const first = 1;\n/*\n eslint-disable no-console\n*/\nconsole.log(first);\n',
    reported('eslint-disable', 'const first = 1;\nconsole.log(first);\n'),
  ],
  [
    'a comment with no space after the slashes',
    '//eslint-disable-next-line no-console\nconsole.log(1);\n',
    reported('eslint-disable-next-line', 'console.log(1);\n'),
  ],
  [
    'a comment on the last line, which has no line break after it',
    'const first = 1;\n// eslint-disable-next-line no-console',
    reported('eslint-disable-next-line', 'const first = 1;\n'),
  ],
  [
    'a comment that names several rules',
    '// eslint-disable-next-line no-console, no-alert\nconsole.log(1);\n',
    reported('eslint-disable-next-line', 'console.log(1);\n'),
  ],
];

/** @type {[string, string][]} */
const validCases = [
  ['code with no comments', 'export const total = 1;'],
  ['an ordinary comment', '// total is the sum of the prices\nexport const total = 1;'],
  ['a comment that switches a rule back on', '/* eslint-enable no-console */\nexport const total = 1;'],
  ['a comment that sets a rule', '/* eslint no-console: "error" */\nexport const total = 1;'],
  ['a comment that declares a global', '/* global lantern */\nexport const total = 1;'],
  ['a comment that only mentions the directive in prose', '// never use eslint-disable-next-line here\nexport const total = 1;'],
  ['a comment that starts like a directive with more letters', '// eslint-disabled for now\nexport const total = 1;'],
  ['a directive inside a string', 'export const note = "// eslint-disable-next-line no-console";'],
  // ESLint applies a directive that names no rule to every rule, this one included.
  ['a directive that names no rule, which ESLint applies to this rule too', '/* eslint-disable */\nexport const total = 1;'],
];

for (const [title, code, errors] of invalidCases) {
  test(`reports ${title} and suggests removing it`, async () => {
    await rule.invalidAsync({ code, filename, errors });
  });
}

for (const [title, code] of validCases) {
  test(`does not report ${title}`, async () => {
    await rule.validAsync({ code, filename });
  });
}
