import { test } from 'node:test';
import { RuleCase } from '../support/rule-case.js';

const rule = new RuleCase('no-then-in-async');

const filename = 'src/domain/lantern.ts';
const thenInAsync = { messageId: 'thenInAsync' };

/** @type {[string, string, number][]} title, code, how many reports */
const invalidCases = [
  ['a .then() in an async function', 'async function load() { fetchData().then((data) => process(data)); }', 1],
  ['a .then() in an async arrow function', 'const load = async () => { fetchData().then(process); };', 1],
  ['a .then() in an async function expression', 'run(async function () { fetchData().then(process); });', 1],
  ['a .then() in an async method', 'class Lantern { async load() { return fetchData().then(map); } }', 1],
  ['a .then() that is awaited', 'async function load() { await fetchData().then(map); }', 1],
  ['a .then() after another .then()', 'async function load() { fetchData().then(map).then(save); }', 2],
  ['an optional ?.then()', 'async function load() { fetchData()?.then(map); }', 1],
  ['a computed ["then"]()', "async function load() { fetchData()['then'](map); }", 1],
  ['a .then() in a block inside an async function', 'async function load() { if (ready) { fetchData().then(map); } }', 1],
];

/** @type {[string, string][]} */
const validCases = [
  ['a .then() in a function that is not async', 'function load() { return fetchData().then(process); }'],
  ['a .then() in an arrow function that is not async', 'const load = () => fetchData().then(process);'],
  ['a .then() at the top of a module', 'fetchData().then(process);'],
  ['an await in an async function', 'async function load() { const data = await fetchData(); process(data); }'],
  ['a .catch() in an async function', 'async function load() { fetchData().catch(report); }'],
  ['a .finally() in an async function', 'async function load() { fetchData().finally(close); }'],
  ['a read of .then that is not a call', 'async function load() { const { then } = box; return then; }'],
  ['a .then() in a callback that is not async, where await cannot be used', 'async function load() { items.forEach((item) => { item.then(map); }); }'],
  ['a .then() in a function declared inside an async function', 'async function load() { function wait() { return fetchData().then(map); } return wait; }'],
  ['a .then() in a static block', 'class Lantern { static { fetchData().then(map); } }'],
  ['an async function in a function that is not async', 'function load() { return async () => { await fetchData(); }; }'],
];

for (const [title, code, count] of invalidCases) {
  test(`reports ${title}`, async () => {
    await rule.invalidAsync({ code, filename, errors: Array.from({ length: count }, () => thenInAsync) });
  });
}

for (const [title, code] of validCases) {
  test(`does not report ${title}`, async () => {
    await rule.validAsync({ code, filename });
  });
}
