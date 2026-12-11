import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConsumerConfig } from '../support/consumer-config.js';

const ruleId = '@kai-tw/no-global-variable';
const lanternFile = 'src/domain/lantern.ts';

// `api` and `browser` forbid global variables; `next` does not take the rule.
const configsWithRule = ['api', 'browser'];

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

  test(`configs.${configName} reports a write to a property of globalThis as an error`, async () => {
    const messages = await consumer.lintAsync(lanternFile, globalWrite);
    assert.deepEqual(
      messages.map((message) => [message.ruleId, message.severity, message.messageId]),
      [[ruleId, 2, 'globalObjectWrite']],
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

test('configs.next does not turn the rule on', async () => {
  const consumer = new ConsumerConfig(['next'], []);
  assert.equal(await consumer.ruleEntryAsync(lanternFile, ruleId), undefined);
  assert.deepEqual(await consumer.lintAsync(lanternFile, moduleLet), []);
  assert.deepEqual(await consumer.lintAsync(lanternFile, globalWrite), []);
});
