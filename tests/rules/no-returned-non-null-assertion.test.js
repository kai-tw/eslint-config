import { test } from 'node:test';
import { RuleCase } from '../support/rule-case.js';

const rule = new RuleCase('no-returned-non-null-assertion');

const filename = 'src/domain/lantern.ts';
const returnedNonNull = { messageId: 'returnedNonNull' };

/** @type {[string, string][]} title, code */
const invalidCases = [
  ['a return with !', 'function wick() { return lantern.wick!; }'],
  ['an arrow function that gives back a value with !', 'const read = () => lantern.wick!;'],
  ['a method that returns a call with !', 'class Lantern { wick() { return this.find()!; } }'],
  ['a return with ! in parentheses', 'function wick() { return (lantern.wick!); }'],
];

/** @type {[string, string][]} title, code */
const validCases = [
  ['a return after a check', 'function wick() { const found = lantern.wick; if (found === undefined) { throw new MissingWickError(); } return found; }'],
  ['a ! that is not returned', 'function wick() { const found = lantern.wick!; return found; }'],
  ['a ! inside the returned expression', 'function wick() { return lantern.wick!.length; }'],
  ['an arrow function with a block body', 'const read = () => { use(lantern.wick!); };'],
  ['a return without a value', 'function wick() { return; }'],
];

for (const [title, code] of invalidCases) {
  test(`reports ${title}`, async () => {
    await rule.invalidAsync({ code, filename, errors: [returnedNonNull] });
  });
}

for (const [title, code] of validCases) {
  test(`does not report ${title}`, async () => {
    await rule.validAsync({ code, filename });
  });
}
