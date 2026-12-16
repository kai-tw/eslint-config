import { test } from 'node:test';
import { RuleCase } from '../support/rule-case.js';

const rule = new RuleCase('no-global-variable');

const filename = 'src/domain/lantern.ts';
const moduleVariable = { messageId: 'moduleVariable' };
const globalObjectWrite = { messageId: 'globalObjectWrite' };

/** @type {[string, string, { messageId: string }[]][]} title, code, the reports */
const invalidCases = [
  ['a top-level let', 'let count = 0;', [moduleVariable]],
  ['a top-level var', 'var count = 0;', [moduleVariable]],
  ['an exported let', 'export let count = 0;', [moduleVariable]],
  ['a let with no value', 'let cache: Map<string, number> | undefined;', [moduleVariable]],
  ['each declarator of one let', 'let first = 1, second = 2;', [moduleVariable, moduleVariable]],
  ['a destructuring let, once', 'let { first, second } = load();', [moduleVariable]],
  ['a let beside a class', 'let count = 0;\nexport class Lantern { total(): number { return count; } }', [moduleVariable]],
  ['an assignment to a property of globalThis', 'globalThis.count = 1;', [globalObjectWrite]],
  ['an assignment to a property of window', 'window.count = 1;', [globalObjectWrite]],
  ['an assignment to a property of global', 'global.count = 1;', [globalObjectWrite]],
  ['an assignment to a property of self', 'self.count = 1;', [globalObjectWrite]],
  ['a computed assignment with a string key', "globalThis['count'] = 1;", [globalObjectWrite]],
  ['a computed assignment with a variable key', 'globalThis[key] = 1;', [globalObjectWrite]],
  ['a compound assignment', 'globalThis.count += 1;', [globalObjectWrite]],
  ['a logical assignment', 'globalThis.cache ??= new Map();', [globalObjectWrite]],
  ['an increment', 'globalThis.count++;', [globalObjectWrite]],
  ['an assignment through as', '(globalThis as any).prisma = client;', [globalObjectWrite]],
  ['an assignment through a type assertion with satisfies', '(window satisfies Window).count = 1;', [globalObjectWrite]],
  ['an assignment in a function', 'class Lantern { light() { window.count = 1; } }', [globalObjectWrite]],
  ['Object.assign on globalThis', 'Object.assign(globalThis, { count: 1 });', [globalObjectWrite]],
  ['Object.defineProperty on window', "Object.defineProperty(window, 'count', { value: 1 });", [globalObjectWrite]],
  ['Object.defineProperties on globalThis', 'Object.defineProperties(globalThis, {});', [globalObjectWrite]],
  ['a let and a write in one file', 'let count = 0;\nwindow.total = count;', [moduleVariable, globalObjectWrite]],
];

/** @type {[string, string][]} title, code */
const validCases = [
  ['a top-level const', 'const count = 0;'],
  ['an exported const', 'export const MAX_ITEMS = 50;'],
  ['a const holding a call result', 'export const widgetSchema = schema.object({});'],
  ['an enum', "export enum ParcelStatus { Sent = 'sent' }"],
  ['a let in a class method', 'class Lantern { total(): number { let count = 0; count += 1; return count; } }'],
  ['a var in a function', 'function total() { var count = 0; return count; }'],
  ['a let in a top-level block', 'if (ready) { let count = 0; run(count); }'],
  ['a let in a for loop at the top level', 'for (let index = 0; index < 3; index += 1) { run(index); }'],
  ['an ambient declare let', 'declare let count: number;'],
  ['a global augmentation', 'declare global { var count: number; }\nexport {};'],
  ['a read of a property of globalThis', 'const count = globalThis.count;'],
  ['a call of a method of window', 'window.scrollTo(0, 0);'],
  ['an assignment to a property of a local object', 'class Lantern { light() { const state = {}; state.count = 1; } }'],
  ['an assignment to a property of a property of window', 'window.location.href = url;'],
  ['an assignment to window.location', "window.location = '/home';"],
  ['an event handler property of window', 'window.onload = start;'],
  ['an event handler property of globalThis', 'globalThis.onerror = report;'],
  ['a computed event handler property', "window['onload'] = start;"],
  ['a parameter named window', 'class Lantern { light(window: { count: number }) { window.count = 1; } }'],
  ['a local variable named globalThis', 'class Lantern { light() { const globalThis = { count: 0 }; globalThis.count = 1; } }'],
  ['Object.assign on a local object', 'class Lantern { light() { Object.assign(this, { count: 1 }); } }'],
  ['Object.freeze on globalThis', 'Object.freeze(globalThis);'],
  ['a method named assign on another object', 'items.assign(globalThis, {});'],
  // The rule reads syntax and does not follow a global object that has another name.
  ['a write through a variable that holds globalThis', 'const shared = globalThis;\nshared.count = 1;'],
  [
    'a write through a cast copy of globalThis, the cache idiom',
    'const holder = globalThis as unknown as { prisma?: Client };\nholder.prisma = client;',
  ],
  ['a top-level const that holds a mutable object', 'const cache = new Map<string, number>();'],
];

for (const [title, code, errors] of invalidCases) {
  test(`reports ${title}`, async () => {
    await rule.invalidAsync({ code, filename, errors });
  });
}

for (const [title, code] of validCases) {
  test(`does not report ${title}`, async () => {
    await rule.validAsync({ code, filename });
  });
}

test('names every variable of a destructuring let in the message', async () => {
  await rule.invalidAsync({
    code: 'let { first, second } = load();',
    filename,
    errors: [{ messageId: 'moduleVariable', data: { kind: 'let', names: 'first, second' } }],
  });
});

test('names the target of a write in the message', async () => {
  await rule.invalidAsync({
    code: 'globalThis.count = 1;',
    filename,
    errors: [{ messageId: 'globalObjectWrite', data: { target: 'globalThis.count' } }],
  });
});

test('reports the line of each declarator', async () => {
  await rule.invalidAsync({
    code: ['export const MAX_ITEMS = 50;', 'let count = 0;', 'window.total = count;'].join('\n'),
    filename,
    errors: [
      { messageId: 'moduleVariable', line: 2 },
      { messageId: 'globalObjectWrite', line: 3 },
    ],
  });
});

const withoutWrites = [{ globalObjectWrites: false }];

/** @type {[string, string][]} title, code */
const writeCodes = [
  ['an assignment to a property of window', 'window.communicationService = channel;'],
  ['an assignment through as', '(globalThis as any).prisma = client;'],
  ['an increment', 'globalThis.count++;'],
  ['Object.assign on globalThis', 'Object.assign(globalThis, { count: 1 });'],
];

for (const [title, code] of writeCodes) {
  test(`with globalObjectWrites false, does not report ${title}`, async () => {
    await rule.validAsync({ code, filename, options: withoutWrites });
  });

  test(`with globalObjectWrites true, reports ${title}`, async () => {
    await rule.invalidAsync({ code, filename, options: [{ globalObjectWrites: true }], errors: [globalObjectWrite] });
  });
}

const windowAllowed = [{ allowedGlobalObjects: ['window'] }];

/** @type {[string, string][]} title, code */
const windowWriteCodes = [
  ['an assignment to a property of window', 'window.dataLayer = [];'],
  ['a computed assignment through as', "(window as Record<string, unknown>)['ga-disable-ID'] = true;"],
  ['a logical assignment', 'window.dataLayer ??= [];'],
  ['Object.assign on window', 'Object.assign(window, { dataLayer: [] });'],
];

for (const [title, code] of windowWriteCodes) {
  test(`with allowedGlobalObjects window, does not report ${title}`, async () => {
    await rule.validAsync({ code, filename, options: windowAllowed });
  });
}

/** @type {[string, string][]} title, code */
const otherGlobalWriteCodes = [
  ['an assignment to a property of globalThis', 'globalThis.count = 1;'],
  ['an assignment to a property of global', 'global.count = 1;'],
  ['an assignment to a property of self', 'self.count = 1;'],
  ['Object.assign on globalThis', 'Object.assign(globalThis, { count: 1 });'],
];

for (const [title, code] of otherGlobalWriteCodes) {
  test(`with allowedGlobalObjects window, still reports ${title}`, async () => {
    await rule.invalidAsync({ code, filename, options: windowAllowed, errors: [globalObjectWrite] });
  });
}

test('with allowedGlobalObjects window, still reports a module-level let', async () => {
  await rule.invalidAsync({ code: 'let count = 0;', filename, options: windowAllowed, errors: [moduleVariable] });
});

test('with globalObjectWrites false, still reports a module-level let', async () => {
  await rule.invalidAsync({ code: 'let count = 0;', filename, options: withoutWrites, errors: [moduleVariable] });
});

test('with globalObjectWrites false, still reports a module-level var and not a write beside it', async () => {
  await rule.invalidAsync({
    code: 'var count = 0;\nwindow.total = count;',
    filename,
    options: withoutWrites,
    errors: [moduleVariable],
  });
});
