import { test } from 'node:test';
import { RuleCase } from '../support/rule-case.js';

const rule = new RuleCase('prefer-arrow-function');

const filename = 'src/domain/lantern.ts';
const tsxFilename = 'src/presentation/price_tag.tsx';

class ExpectedErrors {
  /** @param {string} arrow */
  anonymous(arrow) {
    return { messageId: 'anonymousFunction', data: { arrow } };
  }
}

const anonymous = new ExpectedErrors().anonymous.bind(new ExpectedErrors());

/** @type {[string, string, object[], string | null, string?][]} title, code, errors, the code after the fix (null when there is no fix), file name */
const invalidCases = [
  // Fixed.
  [
    'an anonymous function expression passed to a call',
    '[1].map(function (n) { return n; });',
    [anonymous('() => {}')],
    '[1].map((n) => { return n; });',
  ],
  [
    'an anonymous async function expression passed to a call',
    'run(async function () { await 1; });',
    [anonymous('async () => {}')],
    'run(async () => { await 1; });',
  ],
  [
    'an anonymous function expression that is called at once',
    '(function () { return 1; })();',
    [anonymous('() => {}')],
    '(() => { return 1; })();',
  ],
  [
    'an anonymous function expression as an object property value',
    'const tools = { run: function () { return 1; } };',
    [anonymous('() => {}')],
    'const tools = { run: () => { return 1; } };',
  ],
  [
    'an anonymous function expression as a class field value',
    'class Lantern { run = function () { return 1; }; }',
    [anonymous('() => {}')],
    'class Lantern { run = () => { return 1; }; }',
  ],
  [
    'an anonymous function expression that is returned',
    'function make() { return function () { return 1; }; }',
    [anonymous('() => {}')],
    'function make() { return () => { return 1; }; }',
  ],
  [
    'an anonymous function expression in a branch of a conditional',
    'const pick = flag ? function () { return 1; } : null;',
    [anonymous('() => {}')],
    'const pick = flag ? () => { return 1; } : null;',
  ],
  [
    'an anonymous function expression with parentheses of its own',
    'const pick = flag || (function () { return 1; });',
    [anonymous('() => {}')],
    'const pick = flag || (() => { return 1; });',
  ],
  [
    'an outer anonymous function expression when only the inner one reads this',
    '[1].map(function () { return function () { return this; }; });',
    [anonymous('() => {}')],
    '[1].map(() => { return function () { return this; }; });',
  ],
  [
    'an anonymous function expression that reads a member named arguments',
    'run(function () { return config.arguments; });',
    [anonymous('() => {}')],
    'run(() => { return config.arguments; });',
  ],
  [
    'an anonymous function expression with typed parameters and a return type',
    'run(function (a: number): number { return a; });',
    [anonymous('() => {}')],
    'run((a: number): number => { return a; });',
  ],
  [
    'an anonymous async function expression with a return type',
    'run(async function (): Promise<number> { return 1; });',
    [anonymous('async () => {}')],
    'run(async (): Promise<number> => { return 1; });',
  ],
  [
    'an anonymous function expression with type parameters',
    'run(function <T>(a: T): T { return a; });',
    [anonymous('() => {}')],
    'run(<T>(a: T): T => { return a; });',
  ],
  [
    'an anonymous function expression with a comment and a default value in its parameters',
    'run(function (/* count */ n = 1) { return n; });',
    [anonymous('() => {}')],
    'run((/* count */ n = 1) => { return n; });',
  ],

  // Reported without a fix, because the arrow function would not stand there.
  [
    'an anonymous function expression that is an operand without parentheses',
    'const pick = flag || function () { return 1; };',
    [anonymous('() => {}')],
    null,
  ],
  [
    'an anonymous function expression that is constructed with new',
    'new (function () { return 1; })();',
    [anonymous('() => {}')],
    null,
  ],
  [
    'an anonymous function expression with type parameters in a .tsx file',
    'run(function <T,>(a: T): T { return a; });',
    [anonymous('() => {}')],
    null,
    tsxFilename,
  ],
];

/** @type {[string, string][]} */
const validCases = [
  ['a function declaration', 'function total() { return 1; }'],
  ['an async function declaration', 'async function load() { return 1; }'],
  ['an anonymous default export function declaration', 'export default function () { return 1; }'],
  ['an arrow function passed to a call', '[1].map((n) => n);'],
  ['an async arrow function passed to a call', 'run(async () => 1);'],
  ['an arrow function bound to a variable', 'const total = () => 1;'],
  ['a function expression bound to a variable', 'const total = function () { return 1; };'],
  ['a function expression bound to a variable and seen through satisfies', 'const total = (function () { return 1; }) satisfies Total;'],
  ['a method shorthand in an object', 'const tools = { run() { return 1; } };'],
  ['a getter in an object', 'const tools = { get size() { return 1; } };'],
  ['a class method', 'class Lantern { total(): number { return 1; } }'],
  ['a named function expression', 'run(function tick() { return 1; });'],
  ['the result of a call that takes an arrow function', 'const task = wrapTask(() => 1);'],
  ['a function expression that reads this', 'run(function () { return this.size; });'],
  ['a function expression whose arrow function reads this', 'run(function () { return () => this; });'],
  ['a function expression that reads arguments', 'run(function () { return arguments.length; });'],
  ['a function expression that reads new.target', 'run(function () { return new.target; });'],
  ['a function expression with a this parameter', 'run(function (this: Window) { return 1; });'],
  ['an anonymous generator expression', 'run(function* () { yield 1; });'],
];

for (const [title, code, errors, output, file = filename] of invalidCases) {
  test(`reports ${title}${output === null ? ' without a fix' : ' and fixes it'}`, async () => {
    await rule.invalidAsync({ code, filename: file, errors, output });
  });
}

for (const [title, code] of validCases) {
  test(`does not report ${title}`, async () => {
    await rule.validAsync({ code, filename });
  });
}
