import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { ConsumerConfig } from '../support/consumer-config.js';

// Every project kind has one config, and each one carries the same base rules.
const configNames = ['api', 'browser', 'next'];

test('the package offers the configs api, browser and next, and no recommended', async () => {
  const { default: plugin } = await import('@kai-tw/eslint-config');
  assert.deepEqual(Object.keys(plugin.configs).sort(), configNames);
});

class SourceText {
  /**
   * A method with this many `if` statements, so its complexity is one more.
   * @param {number} count
   */
  methodWithBranches(count) {
    const branches = Array.from({ length: count }, (_, index) => `    if (value === ${index}) { return ${index}; }`);
    return ['export class Lantern {', '  total(value: number): number {', ...branches, '    return -1;', '  }', '}'].join('\n');
  }
}

const source = new SourceText();

// The rules the configs turn on as warnings. Every other rule is an error.
const warningRules = new Set([
  '@kai-tw/no-top-level-function',
  '@typescript-eslint/no-extraneous-class',
  'max-classes-per-file',
  '@kai-tw/prefer-arrow-function',
  '@kai-tw/prefer-function-declaration',
  '@kai-tw/prefer-enum',
  '@kai-tw/require-error-suffix',
  '@kai-tw/require-listener-name',
  '@kai-tw/require-question-getter',
  '@typescript-eslint/naming-convention',
  'complexity',
  'no-negated-condition',
  '@kai-tw/no-multi-document-jsdoc',
  '@typescript-eslint/prefer-nullish-coalescing',
  '@typescript-eslint/prefer-optional-chain',
]);

/**
 * The severity ESLint reports for a rule of the configs: 1 for a warning, 2 for an error.
 * @param {string} ruleId
 */
function findSeverity(ruleId) {
  return warningRules.has(ruleId) ? 1 : 2;
}

/** @type {[string, string, string][]} title, code, the one rule that reports it */
const reportedCases = [
  ['a method of complexity 16', source.methodWithBranches(15), 'complexity'],
  [
    'a while (true) loop',
    'export class Lantern { run(): void { while (true) { break; } } }',
    'no-constant-condition',
  ],
  [
    'a conditional that tests a negation',
    'export class Lantern { pick(a: number, b: number): number { return a !== b ? 1 : 2; } }',
    'no-negated-condition',
  ],
  [
    'an empty catch block',
    'export class Lantern { run(): void { try { this.run(); } catch { } } }',
    '@kai-tw/no-empty-catch',
  ],
  [
    'an empty block that is not a catch',
    'export class Lantern { run(value: number): void { if (value > 0) { } } }',
    'no-empty',
  ],
  [
    'a catch block that only rethrows',
    'export class Lantern { run(): void { try { this.run(); } catch (error) { throw error; } } }',
    'no-useless-catch',
  ],
  [
    'a catch that only returns',
    'export class Lantern { run(): void { try { this.run(); } catch (error) { return; } } }',
    '@kai-tw/no-empty-catch',
  ],
  [
    'a returned non-null assertion',
    'export class Lantern { wick?: string; read(): string { return this.wick!; } }',
    '@kai-tw/no-returned-non-null-assertion',
  ],
  [
    'a JSDoc with a heading',
    '/**\n * Lights.\n *\n * ## Retries\n */\nexport class Lantern { run(): void { return; } }',
    '@kai-tw/no-multi-document-jsdoc',
  ],
  [
    'a class named for no kind of thing',
    'export class SessionManager { run(): void { return; } }',
    '@typescript-eslint/naming-convention',
  ],
  [
    'an empty .catch() handler',
    'export class Lantern { run(): void { void Promise.resolve(1).catch(() => {}); } }',
    '@kai-tw/no-empty-catch',
  ],
  [
    'a double assertion through unknown',
    'export class Lantern { run(value: object): Lantern { return value as unknown as Lantern; } }',
    '@kai-tw/no-double-assertion',
  ],
  [
    'a thrown Error',
    "export class Lantern { run(): void { throw new Error('out'); } }",
    '@kai-tw/no-throw-generic-error',
  ],
  [
    'a @ts-ignore comment',
    'export class Lantern { run(): number {\n    // @ts-ignore\n    const count: number = 1;\n    return count;\n  } }',
    '@typescript-eslint/ban-ts-comment',
  ],
  [
    'a .then() in an async method',
    'export class Lantern { async runAsync(): Promise<void> { Promise.resolve(1).then(print); } }',
    '@kai-tw/no-then-in-async',
  ],
  [
    'an async method without the suffix Async',
    'export class Lantern { async load(): Promise<number> { return 1; } }',
    '@typescript-eslint/naming-convention',
  ],
  [
    'an async generator method without the suffix Async',
    'export class Lantern { async *stream(): AsyncGenerator<number> { yield 1; } }',
    '@typescript-eslint/naming-convention',
  ],
  [
    'an async function without the suffix Async',
    'export class Lantern { run() { async function load() { return 1; } return load; } }',
    '@typescript-eslint/naming-convention',
  ],
  [
    'a class property holding an async arrow function without the suffix Async',
    'export class Lantern { load = async (): Promise<number> => 1; }',
    '@typescript-eslint/naming-convention',
  ],
  [
    'an async method of an object literal without the suffix Async',
    'export class Lantern { run() { return { async load() { return 1; } }; } }',
    '@typescript-eslint/naming-convention',
  ],
  [
    'an async function with the suffix in the wrong case, loadasync',
    'export class Lantern { async loadasync(): Promise<number> { return 1; } }',
    '@typescript-eslint/naming-convention',
  ],
  [
    'an error class without the suffix',
    'export class LanternOut extends Error {}',
    '@kai-tw/require-error-suffix',
  ],
  [
    'a listener that is not named after its event',
    [
      'export class Lantern {',
      '  start(): void {',
      '    function scroll(): void { return; }',
      "    window.addEventListener('scroll', scroll);",
      '  }',
      '}',
    ].join('\n'),
    '@kai-tw/require-listener-name',
  ],
];

/** @type {[string, string][]} title, code */
const acceptedCases = [
  ['a method of complexity 15', source.methodWithBranches(14)],
  ['a catch block that handles the error', 'export class Lantern { run(): void { try { this.run(); } catch (error) { this.report(error); } } report(error: unknown): void { return; } }'],
  ['a thrown error class of the domain', "import { LanternOutError } from './lantern-out-error.js';\nexport class Lantern { run(): void { throw new LanternOutError('out'); } }"],
  [
    'a listener named after its event',
    [
      'export class Lantern {',
      '  start(): void {',
      '    function onScroll(): void { return; }',
      "    window.addEventListener('scroll', onScroll);",
      '  }',
      '}',
    ].join('\n'),
  ],
  ['a catch that answers with a value', 'export class Lantern { run(): number { try { return this.run(); } catch { return 0; } } }'],
  ['a type name whose vague word is not its last', 'export class TaskManagerPage { run(): void { return; } }'],
  ['a single assertion', 'export class Lantern { run(value: object): Lantern { return value as Lantern; } }'],
  ['an await in an async method', 'export class Lantern { async runAsync(): Promise<void> { await Promise.resolve(1); } }'],
  ['an async method that ends in Async', 'export class Lantern { async loadAsync(): Promise<number> { return 1; } }'],
  ['an async method with underscores around the suffix', 'export class Lantern { async _loadAsync_(): Promise<number> { return 1; } }'],
  ['an async generator method that ends in Async', 'export class Lantern { async *streamAsync(): AsyncGenerator<number> { yield 1; } }'],
  ['an async function that ends in Async', 'export class Lantern { run() { async function loadAsync() { return 1; } return loadAsync; } }'],
  ['a class property holding an async arrow function that ends in Async', 'export class Lantern { loadAsync = async (): Promise<number> => 1; }'],
  ['an async method of an object literal that ends in Async', 'export class Lantern { run() { return { async loadAsync() { return 1; } }; } }'],
  ['an async method whose name needs quotes', "export class Lantern { async 'load-all'(): Promise<number> { return 1; } }"],
  ['an async function of an object literal whose key needs quotes', "export class Lantern { run() { return { 'load-all': async () => 1 }; } }"],
  ['an anonymous async function', 'export class Lantern { run() { return [1].map(async (item) => item); } }'],
  ['a function that returns a promise without being async', 'export class Lantern { run() { function load() { return Promise.resolve(1); } return load; } }'],
];

for (const configName of configNames) {
  const consumer = new ConsumerConfig([configName], []);

  test(`[S2] configs.${configName} reports a top-level function in a .ts file as a warning`, async () => {
    const messages = await consumer.lintAsync(
      'src/domain/total.ts',
      'export function total() { return 1; }',
    );
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity, message.line]),
      [['@kai-tw/no-top-level-function', 1, 1]],
    );
  });

  test(`[S2] configs.${configName} reaches a .js file without naming files`, async () => {
    const messages = await consumer.lintAsync('src/domain/total.js', 'export const total = () => 1;');
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity]).sort(),
      [
        ['@kai-tw/no-top-level-function', 1],
        ['@kai-tw/prefer-function-declaration', 1],
      ],
    );
  });

  test(`[S5] configs.${configName} reports a union of string literals as a warning`, async () => {
    const messages = await consumer.lintAsync('src/domain/parcel.ts', "export type ParcelSize = 'S' | 'M';");
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity, message.messageId]),
      [['@kai-tw/prefer-enum', 1, 'stringUnion']],
    );
  });

  test(`[S6] configs.${configName} reports a class with only static members as a warning`, async () => {
    const messages = await consumer.lintAsync(
      'src/domain/lantern.ts',
      'export class Lantern { static total(): number { return 0; } }',
    );
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity]),
      [['@typescript-eslint/no-extraneous-class', 1]],
    );
  });

  test(`[S6] configs.${configName} reports a static-only class that has a private constructor`, async () => {
    const messages = await consumer.lintAsync(
      'src/domain/lantern.ts',
      [
        'export class Lantern {',
        '  private constructor() {}',
        '  static total(): number { return 0; }',
        '}',
      ].join('\n'),
    );
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity]),
      [['@typescript-eslint/no-extraneous-class', 1]],
    );
  });

  test(`configs.${configName} reports a named arrow function inside a class method as a warning`, async () => {
    const messages = await consumer.lintAsync(
      'src/domain/lantern.ts',
      [
        'export class Lantern {',
        '  total(): number {',
        '    const add = (a: number, b: number) => a + b;',
        '    return add(1, 2);',
        '  }',
        '}',
      ].join('\n'),
    );
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity, message.messageId, message.line]),
      [['@kai-tw/prefer-function-declaration', 1, 'namedFunction', 3]],
    );
  });

  test(`configs.${configName} reports an anonymous function expression inside a class method as a warning`, async () => {
    const messages = await consumer.lintAsync(
      'src/domain/lantern.ts',
      [
        'export class Lantern {',
        '  constructor(private readonly items: number[]) {}',
        '  total(): number {',
        '    return this.items.reduce(function (sum, item) { return sum + item; }, 0);',
        '  }',
        '}',
      ].join('\n'),
    );
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity, message.messageId, message.line]),
      [['@kai-tw/prefer-arrow-function', 1, 'anonymousFunction', 4]],
    );
  });

  test(`configs.${configName} reports a boolean getter that is not named as a question as a warning`, async () => {
    const messages = await consumer.lintAsync(
      'src/domain/lantern.ts',
      'export class Lantern { get lit(): boolean { return true; } }',
    );
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity, message.messageId]),
      [['@kai-tw/require-question-getter', 1, 'notQuestion']],
    );
  });

  test(`configs.${configName} reports a no-parameter method named as a question as a warning`, async () => {
    const messages = await consumer.lintAsync(
      'src/domain/lantern.ts',
      'export class Lantern { isLit(): boolean { return true; } }',
    );
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity, message.messageId]),
      [['@kai-tw/require-question-getter', 1, 'shouldBeGetter']],
    );
  });

  test(`configs.${configName} reports a file that declares two classes as a warning`, async () => {
    const messages = await consumer.lintAsync(
      'src/domain/lantern.ts',
      [
        'export class Lantern { total(): number { return 1; } }',
        'export class Wick { length(): number { return 1; } }',
      ].join('\n'),
    );
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity]),
      [['max-classes-per-file', 1]],
    );
  });

  test(`configs.${configName} accepts a file with one class and one enum`, async () => {
    const messages = await consumer.lintAsync(
      'src/domain/lantern.ts',
      [
        "export enum Color { Red = 'red', Blue = 'blue' }",
        'export class Lantern { total(): number { return 1; } }',
      ].join('\n'),
    );
    assert.deepEqual(messages, []);
  });

  test(`configs.${configName} reports a let that is never reassigned as an error`, async () => {
    const messages = await consumer.lintAsync(
      'src/domain/lantern.ts',
      'export class Lantern { total(): number { let count = 1; return count; } }',
    );
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity]),
      [['prefer-const', 2]],
    );
  });

  test(`configs.${configName} accepts a let that is reassigned`, async () => {
    const messages = await consumer.lintAsync(
      'src/domain/lantern.ts',
      'export class Lantern { total(): number { let count = 1; count += 1; return count; } }',
    );
    assert.deepEqual(messages, []);
  });

  test(`configs.${configName} reports a snake_case variable and a lowercase type as warnings`, async () => {
    const messages = await consumer.lintAsync(
      'src/domain/lantern.ts',
      [
        'export class Lantern {',
        '  total(): number {',
        '    const item_count = 1;',
        '    return item_count;',
        '  }',
        '}',
        'export interface lanternState {}',
      ].join('\n'),
    );
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity, message.line]),
      [
        ['@typescript-eslint/naming-convention', 1, 3],
        ['@typescript-eslint/naming-convention', 1, 7],
      ],
    );
  });

  test(`configs.${configName} accepts an enum member in PascalCase, a function in PascalCase and a key that needs quotes`, async () => {
    const messages = await consumer.lintAsync(
      'src/domain/lantern.ts',
      [
        "export enum ParcelStatus { Sent = 'sent', Stowed = 'stowed' }",
        'export class Lantern {',
        '  headers(): Record<string, string> {',
        "    return { 'Content-Type': 'application/json' };",
        '  }',
        '  label(): string {',
        '    function Caption() { return "lantern"; }',
        '    return Caption();',
        '  }',
        '}',
      ].join('\n'),
    );
    assert.deepEqual(messages, []);
  });

  test(`configs.${configName} fixes functions that follow neither function rule, one fix after another`, async () => {
    const { output, messages } = await consumer.fixAsync(
      'src/domain/lantern.ts',
      [
        'export class Lantern {',
        '  total(items: number[]): number {',
        '    const add = (a: number, b: number) => { const sum = () => a + b; return sum(); };',
        '    return items.reduce(function (acc, item) { return add(acc, item); }, 0);',
        '  }',
        '}',
      ].join('\n'),
    );
    assert.equal(
      output,
      [
        'export class Lantern {',
        '  total(items: number[]): number {',
        '    function add(a: number, b: number) { function sum() { return a + b; } return sum(); }',
        '    return items.reduce((acc, item) => { return add(acc, item); }, 0);',
        '  }',
        '}',
      ].join('\n'),
    );
    assert.deepEqual(messages, []);
  });

  test(`configs.${configName} fixes a let that is never reassigned`, async () => {
    const { output, messages } = await consumer.fixAsync(
      'src/domain/lantern.ts',
      'export class Lantern { total(): number { let count = 1; return count; } }',
    );
    assert.equal(output, 'export class Lantern { total(): number { const count = 1; return count; } }');
    assert.deepEqual(messages, []);
  });

  test(`configs.${configName} lets a test file keep top-level functions and unawaited node:test calls`, async () => {
    const messages = await consumer.lintAsync(
      'test/lantern.test.ts',
      [
        "import { test } from 'node:test';",
        'function build(): number { return 1; }',
        "test('builds', () => { build(); });",
      ].join('\n'),
    );
    assert.deepEqual(messages, []);
  });

  test(`configs.${configName} reports a top-level function in a file that is no test`, async () => {
    const messages = await consumer.lintAsync('src/test-helper/build.ts', 'export function build(): number { return 1; }');
    assert.deepEqual(messages.map((message) => message.ruleId), ['@kai-tw/no-top-level-function']);
  });

  test(`[S1] configs.${configName} reports nothing on a class whose functions follow the rules`, async () => {
    const messages = await consumer.lintAsync(
      'src/domain/lantern.ts',
      [
        "export enum ParcelStatus { Sent = 'sent', Stowed = 'stowed' }",
        'export const MAX_ITEMS = 50;',
        'export class Lantern {',
        '  constructor(private readonly items: number[]) {}',
        '  total(): number {',
        '    function add(sum: number, item: number) { return sum + item; }',
        '    return this.items.reduce(add, 0);',
        '  }',
        '  get isEmpty(): boolean { return this.items.length === 0; }',
        '  isAtLeast(count: number): boolean { return this.items.length >= count; }',
        '  async loadAsync(): Promise<number[]> {',
        '    const doubled = await Promise.all(this.items.map(async (item) => item * 2));',
        '    return doubled;',
        '  }',
        '}',
      ].join('\n'),
    );
    assert.deepEqual(messages, []);
  });

  for (const [title, code, ruleId] of reportedCases) {
    const level = findSeverity(ruleId) === 1 ? 'a warning' : 'an error';
    test(`configs.${configName} reports ${title} as ${level}`, async () => {
      const messages = await consumer.lintAsync('src/domain/lantern.ts', code);
      assert.deepEqual(
        messages.map((message) => [message.ruleId, message.severity]),
        [[ruleId, findSeverity(ruleId)]],
      );
    });
  }

  test(`configs.${configName} reports a method of complexity 26 as a warning and an error`, async () => {
    const messages = await consumer.lintAsync('src/domain/lantern.ts', source.methodWithBranches(25));
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity]).sort(),
      [
        ['@kai-tw/no-high-complexity', 2],
        ['complexity', 1],
      ],
    );
  });

  test(`configs.${configName} reports a method of complexity 25 only as a warning`, async () => {
    const messages = await consumer.lintAsync('src/domain/lantern.ts', source.methodWithBranches(24));
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity]),
      [['complexity', 1]],
    );
  });

  for (const [title, code] of acceptedCases) {
    test(`configs.${configName} accepts ${title}`, async () => {
      assert.deepEqual(await consumer.lintAsync('src/domain/lantern.ts', code), []);
    });
  }

  test(`configs.${configName} reports a comment that names a rule, and warns that ESLint ignores it`, async () => {
    const messages = await consumer.lintAsync(
      'src/domain/lantern.ts',
      '// eslint-disable-next-line no-console\nexport class Lantern { run(): void { return; } }',
    );
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity]).sort(),
      [
        [null, 1],
        ['@kai-tw/no-lint-suppression', 2],
      ],
    );
    assert.match(messages.find((message) => message.ruleId === null)?.message ?? '', /noInlineConfig/);
  });

  test(`configs.${configName} reports a comment that names no rule, and the rule it meant to hide`, async () => {
    const messages = await consumer.lintAsync(
      'src/domain/lantern.ts',
      '/* eslint-disable */\nexport class Lantern { total(): number { let count = 1; return count; } }',
    );
    const ruleIds = messages.map((message) => message.ruleId);
    assert.ok(ruleIds.includes('@kai-tw/no-lint-suppression'));
    assert.ok(ruleIds.includes('prefer-const'));
  });
}

for (const configName of configNames.filter((name) => name !== 'next')) {
  const consumer = new ConsumerConfig([configName], []);

  test(`configs.${configName} reports an async function in PascalCase without the suffix Async`, async () => {
    const messages = await consumer.lintAsync(
      'src/domain/lantern.ts',
      'export class Lantern { run() { async function Load() { return 1; } return Load; } }',
    );
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity]),
      [['@typescript-eslint/naming-convention', 1]],
    );
  });

  test(`configs.${configName} accepts an async function in PascalCase that ends in Async`, async () => {
    const messages = await consumer.lintAsync(
      'src/domain/lantern.ts',
      'export class Lantern { run() { async function LoadAsync() { return 1; } return LoadAsync; } }',
    );
    assert.deepEqual(messages, []);
  });
}

test('[F1] a config without the @typescript-eslint plugin stops ESLint with exit 2 and lints no file', async (t) => {
  const consumerRoot = await mkdtemp(join(tmpdir(), 'kai-tw-eslint-config-f1-'));
  t.after(() => rm(consumerRoot, { recursive: true, force: true }));
  const packageUrl = new URL('../../src/index.js', import.meta.url).href;
  await writeFile(
    join(consumerRoot, 'eslint.config.mjs'),
    [
      `import plugin from ${JSON.stringify(packageUrl)};`,
      'export default [plugin.configs.api].flat();',
    ].join('\n'),
  );
  await writeFile(join(consumerRoot, 'widget.js'), 'export const widgetCount = 1;\n');
  const eslintRoot = dirname(createRequire(import.meta.url).resolve('eslint/package.json'));
  const eslintBin = join(eslintRoot, 'bin', 'eslint.js');

  const run = spawnSync(process.execPath, [eslintBin, '--format', 'json', 'widget.js'], {
    cwd: consumerRoot,
    encoding: 'utf8',
  });

  assert.equal(run.status, 2);
  assert.match(run.stderr, /could not find plugin "@typescript-eslint"/i);
  assert.equal(run.stdout.trim(), '');
});
