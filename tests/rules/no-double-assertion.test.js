import { test } from 'node:test';
import { RuleCase } from '../support/rule-case.js';

const rule = new RuleCase('no-double-assertion');

const filename = 'src/domain/lantern.ts';
const doubleAssertion = { messageId: 'doubleAssertion' };

/** @type {[string, string, number][]} title, code, how many reports */
const invalidCases = [
  ['as unknown as T', 'const lantern = value as unknown as Lantern;', 1],
  ['as any as T', 'const lantern = value as any as Lantern;', 1],
  ['the angle-bracket form through unknown', 'const lantern = <Lantern><unknown>value;', 1],
  ['as unknown as T in parentheses', 'const lantern = (value as unknown) as Lantern;', 1],
  ['as unknown as T on a call result', 'const lantern = load() as unknown as Lantern;', 1],
  ['as unknown as T on a member', 'const holder = globalThis as unknown as { prisma?: Client };', 1],
  ['a double assertion in an argument', 'run(value as unknown as Lantern);', 1],
];

/** @type {[string, string][]} title, code */
const validCases = [
  ['a single assertion', 'const lantern = value as Lantern;'],
  ['an assertion to unknown', 'const bridge = value as unknown;'],
  ['an assertion to any', 'const bridge = value as any;'],
  ['an assertion through a named type', 'const lantern = value as Lamp as Lantern;'],
  ['as const', 'const names = ["a"] as const;'],
  ['a satisfies', 'const lantern = value satisfies Lantern;'],
  ['a non-null assertion', 'const lantern = value!;'],
  ['a narrowing of unknown, one step', 'const lantern = (load() as unknown) && value;'],
];

for (const [title, code, count] of invalidCases) {
  test(`reports ${title}`, async () => {
    await rule.invalidAsync({ code, filename, errors: Array.from({ length: count }, () => doubleAssertion) });
  });
}

for (const [title, code] of validCases) {
  test(`does not report ${title}`, async () => {
    await rule.validAsync({ code, filename });
  });
}
