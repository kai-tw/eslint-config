import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConsumerConfig } from '../support/consumer-config.js';

const ruleId = '@kai-tw/no-global-variable';
const lanternFile = 'src/domain/lantern.ts';

const configsWithRule = ['api', 'browser', 'next'];
// `browser` does not check a write to the global object: a page meets its host through globals.
// `next` checks every global object but `window`, which only a browser has.
const configsCheckingWrites = ['api', 'next'];

const moduleLet = [
  'let count = 0;',
  'export class Lantern {',
  '  total(): number {',
  '    count += 1;',
  '    return count;',
  '  }',
  '}',
].join('\n');
const globalWrite = 'export class Lantern { light(): void { globalThis.count = 1; } }';
const stateInClass = [
  'export class Lantern {',
  '  private count = 0;',
  '  total(): number {',
  '    this.count += 1;',
  '    return this.count;',
  '  }',
  '}',
].join('\n');

for (const configName of configsWithRule) {
  const consumer = new ConsumerConfig([configName], []);

  test(`configs.${configName} reports a module-level let as an error`, async () => {
    const messages = await consumer.lintAsync(lanternFile, moduleLet);
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity, message.messageId, message.line]),
      [[ruleId, 2, 'moduleVariable', 1]],
    );
  });

  test(`configs.${configName} reports the rule in a .js file without naming files`, async () => {
    const messages = await consumer.lintAsync('src/domain/lantern.js', moduleLet);
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity]),
      [[ruleId, 2]],
    );
  });

  test(`configs.${configName} accepts state that a class holds`, async () => {
    assert.deepEqual(await consumer.lintAsync(lanternFile, stateInClass), []);
  });

  test(`configs.${configName} accepts a module-level const`, async () => {
    assert.deepEqual(
      await consumer.lintAsync(lanternFile, 'export const MAX_ITEMS = 50;'),
      [],
    );
  });

  test(`configs.${configName} lets a consumer object switch the rule off for the files it names`, async () => {
    const zoned = new ConsumerConfig([configName], [{ files: ['scripts/**'], rules: { [ruleId]: 'off' } }]);
    assert.deepEqual(await zoned.lintAsync('scripts/seed.ts', moduleLet), []);
    const messages = await zoned.lintAsync(lanternFile, moduleLet);
    assert.deepEqual(
      messages.map((message) => message.ruleId),
      [ruleId],
    );
  });
}

for (const configName of configsCheckingWrites) {
  const consumer = new ConsumerConfig([configName], []);

  test(`configs.${configName} reports a write to a property of globalThis as an error`, async () => {
    const messages = await consumer.lintAsync(lanternFile, globalWrite);
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity, message.messageId]),
      [[ruleId, 2, 'globalObjectWrite']],
    );
  });

}

test('configs.api reports a write to window of a name the host reads', async () => {
  const consumer = new ConsumerConfig(['api'], []);
  const messages = await consumer.lintAsync(lanternFile, 'window.communicationService = channel;');
  assert.deepEqual(
    messages.map((message) => message.messageId),
    ['globalObjectWrite'],
  );
});

test('configs.next passes the option that allows writes to window', async () => {
  const consumer = new ConsumerConfig(['next'], []);
  const [severity, options] = await consumer.ruleEntryAsync(lanternFile, ruleId);
  assert.equal(severity, 2);
  assert.deepEqual(options, { allowedGlobalObjects: ['window'] });
});

test('configs.next accepts the writes an analytics tag reads from window', async () => {
  const consumer = new ConsumerConfig(['next'], []);
  const code = [
    'export class Tracker {',
    '  start(): void {',
    '    window.dataLayer = window.dataLayer ?? [];',
    "    (window as Record<string, unknown>)['ga-disable-ID'] = true;",
    '  }',
    '}',
  ].join('\n');
  assert.deepEqual(await consumer.lintAsync('src/components/tracker.tsx', code), []);
});

test('configs.browser passes the option that turns the check of writes off', async () => {
  const consumer = new ConsumerConfig(['browser'], []);
  const [severity, options] = await consumer.ruleEntryAsync(lanternFile, ruleId);
  assert.equal(severity, 2);
  assert.deepEqual(options, { globalObjectWrites: false });
});

test('configs.browser accepts the writes a page makes to meet its host', async () => {
  const consumer = new ConsumerConfig(['browser'], []);
  const code = [
    'export class Container {',
    '  start(channel: unknown): void {',
    '    window.communicationService = channel;',
    '    window.requestAnimationFrame = (onFrame) => onFrame(0);',
    '    (window as Record<string, unknown>)[`ga-disable-ID`] = true;',
    '  }',
    '}',
  ].join('\n');
  assert.deepEqual(await consumer.lintAsync(lanternFile, code), []);
});

test('configs.browser still reports a module-level let', async () => {
  const consumer = new ConsumerConfig(['browser'], []);
  const messages = await consumer.lintAsync(lanternFile, moduleLet);
  assert.deepEqual(
    messages.map((message) => [message.ruleId, message.messageId]),
    [[ruleId, 'moduleVariable']],
  );
});
