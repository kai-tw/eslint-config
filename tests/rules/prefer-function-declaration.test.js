import { test } from 'node:test';
import { RuleCase } from '../support/rule-case.js';

const rule = new RuleCase('prefer-function-declaration');

const filename = 'src/domain/lantern.ts';

class ExpectedErrors {
  /**
   * @param {string} name
   * @param {string} declaration
   */
  named(name, declaration) {
    return { messageId: 'namedFunction', data: { name, declaration } };
  }
}

const expected = new ExpectedErrors();
const named = expected.named.bind(expected);

/** @type {[string, string, object[], string | null][]} title, code, errors, the code after the fix, null when there is no fix */
const invalidCases = [
  // Fixed.
  [
    'an arrow function bound to a const',
    'const total = () => 1;',
    [named('total', 'function total')],
    'function total() { return 1; }',
  ],
  [
    'an exported arrow function',
    'export const total = () => 1;',
    [named('total', 'function total')],
    'export function total() { return 1; }',
  ],
  [
    'an arrow function bound to a let that is never assigned again',
    'let total = () => 1;',
    [named('total', 'function total')],
    'function total() { return 1; }',
  ],
  [
    'an arrow function bound to a var',
    'var total = () => 1;',
    [named('total', 'function total')],
    'function total() { return 1; }',
  ],
  [
    'an async arrow function',
    'const load = async () => 1;',
    [named('load', 'async function load')],
    'async function load() { return 1; }',
  ],
  [
    'a function expression',
    'const total = function () { return 1; };',
    [named('total', 'function total')],
    'function total() { return 1; }',
  ],
  [
    'an async function expression',
    'const load = async function () { return 1; };',
    [named('load', 'async function load')],
    'async function load() { return 1; }',
  ],
  [
    'a generator expression',
    'const ids = function* () { yield 1; };',
    [named('ids', 'function* ids')],
    'function* ids() { yield 1; }',
  ],
  [
    'an arrow function with typed parameters and a return type',
    'const add = (a: number, b: number): number => a + b;',
    [named('add', 'function add')],
    'function add(a: number, b: number): number { return a + b; }',
  ],
  [
    'an arrow function with one parameter and no parentheses',
    'const double = n => n * 2;',
    [named('double', 'function double')],
    'function double(n) { return n * 2; }',
  ],
  [
    'an arrow function with type parameters',
    'const first = <T>(items: T[]): T => items[0];',
    [named('first', 'function first')],
    'function first<T>(items: T[]): T { return items[0]; }',
  ],
  [
    'an arrow function with a block body',
    'const run = () => { work(); };',
    [named('run', 'function run')],
    'function run() { work(); }',
  ],
  [
    'an arrow function whose body is an object literal',
    'const make = () => ({ a: 1 });',
    [named('make', 'function make')],
    'function make() { return { a: 1 }; }',
  ],
  [
    'a function expression that reads this, which a declaration binds the same way',
    'const read = function () { return this.size; };',
    [named('read', 'function read')],
    'function read() { return this.size; }',
  ],
  [
    'an arrow function bound inside a class method',
    'class Lantern { total(): number { const add = (a: number, b: number) => a + b; return add(1, 2); } }',
    [named('add', 'function add')],
    'class Lantern { total(): number { function add(a: number, b: number) { return a + b; } return add(1, 2); } }',
  ],
  [
    'an arrow function that returns an arrow function that reads this',
    'const run = () => () => this;',
    [named('run', 'function run')],
    null,
  ],

  // Reported without a fix, because a declaration would not do the same.
  [
    'an arrow function that reads this',
    'class Lantern { run() { const read = () => this.size; return read(); } }',
    [named('read', 'function read')],
    null,
  ],
  [
    'an arrow function that reads arguments',
    'function outer() { const count = () => arguments.length; return count(); }',
    [named('count', 'function count')],
    null,
  ],
  [
    'an arrow function that reads new.target',
    'function Outer() { const target = () => new.target; return target(); }',
    [named('target', 'function target')],
    null,
  ],
  [
    'a named function expression, which sees its own name',
    'const total = function again(n: number): number { return n ? again(n - 1) : 0; };',
    [named('total', 'function total')],
    null,
  ],
  [
    'a function in a let that is assigned again',
    'let total = () => 1; total = () => 2;',
    [named('total', 'function total')],
    null,
  ],
  [
    'an arrow function whose variable has a type annotation',
    'const handler: Handler = () => 1;',
    [named('handler', 'function handler')],
    null,
  ],
  [
    'an arrow function seen through satisfies',
    'const parse = ((text: string) => text) satisfies (text: string) => string;',
    [named('parse', 'function parse')],
    null,
  ],
  [
    'an arrow function seen through as',
    'const parse = ((text: string) => text) as (text: string) => string;',
    [named('parse', 'function parse')],
    null,
  ],
  [
    'two bindings in one statement',
    'const a = () => 1, b = async () => 2;',
    [named('a', 'function a'), named('b', 'async function b')],
    null,
  ],
  [
    'a binding in the head of a for statement',
    'for (const step = () => 1; ; ) { break; }',
    [named('step', 'function step')],
    null,
  ],
];

/** @type {[string, string][]} */
const validCases = [
  ['a function declaration', 'function total() { return 1; }'],
  ['an exported function declaration', 'export function total() { return 1; }'],
  ['an async function declaration', 'async function load() { return 1; }'],
  ['a generator declaration', 'function* ids() { yield 1; }'],
  ['an anonymous default export function declaration', 'export default function () { return 1; }'],
  ['an arrow function passed to a call', '[1].map((n) => n);'],
  ['an arrow function as a default export', 'export default () => 1;'],
  ['an arrow function as an object property value', 'const tools = { run: () => 1 };'],
  ['an arrow function as a class field value', 'class Lantern { run = () => 1; }'],
  ['a method in a class', 'class Lantern { total(): number { return 1; } }'],
  ['an anonymous function expression passed to a call', '[1].map(function (n) { return n; });'],
  ['the result of a call that takes an arrow function', 'const task = wrapTask(() => 1);'],
  ['a destructured binding', 'const { run } = tools;'],
  ['a variable that holds a value', 'const MAX_ITEMS = 50;'],
];

for (const [title, code, errors, output] of invalidCases) {
  test(`reports ${title}${output === null ? ' without a fix' : ' and fixes it'}`, async () => {
    await rule.invalidAsync({ code, filename, errors, output });
  });
}

for (const [title, code] of validCases) {
  test(`does not report ${title}`, async () => {
    await rule.validAsync({ code, filename });
  });
}
