import { test } from 'node:test';
import { RuleCase } from '../support/rule-case.js';

const rule = new RuleCase('no-throw-generic-error');

const filename = 'src/domain/lantern.ts';
const errors = [{ messageId: 'genericError' }];

/** @type {[string, string][]} title, code */
const invalidCases = [
  ['a thrown new Error with a message', "throw new Error('lantern is out');"],
  ['a thrown new Error with no arguments', 'throw new Error();'],
  ['a thrown new Error with a cause', "throw new Error('lantern is out', { cause });"],
  ['a thrown call of Error without new', "throw Error('lantern is out');"],
  ['a thrown Error in an async function', "async function light() { throw new Error('out'); }"],
  ['a thrown Error in a class method', "class Lantern { light(): void { throw new Error('out'); } }"],
];

/** @type {[string, string][]} */
const validCases = [
  ['a thrown error class of the domain', "throw new LanternOutError('out');"],
  ['a thrown built-in TypeError', "throw new TypeError('wick must be a number');"],
  ['a thrown built-in RangeError', "throw new RangeError('wick is too long');"],
  ['a rethrown error', 'try { light(); } catch (error) { throw error; }'],
  ['an Error built apart and thrown by name', "const failure = new Error('out'); throw failure;"],
  ['an Error that is rejected, not thrown', "reject(new Error('out'));"],
  ['an Error of a namespace', "throw new errors.Error('out');"],
  ['an Error that is created and not thrown', "const failure = new Error('out');"],
];

for (const [title, code] of invalidCases) {
  test(`reports ${title}`, async () => {
    await rule.invalidAsync({ code, filename, errors });
  });
}

for (const [title, code] of validCases) {
  test(`does not report ${title}`, async () => {
    await rule.validAsync({ code, filename });
  });
}
