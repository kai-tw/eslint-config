import { test } from 'node:test';
import { RuleCase } from '../support/rule-case.js';

const rule = new RuleCase('no-multi-document-jsdoc');

const filename = 'src/domain/lantern.ts';
const multiDocument = { messageId: 'multiDocument' };

/** @type {[string, string][]} title, code */
const invalidCases = [
  ['a JSDoc with a level-two heading', '/**\n * Lights the lantern.\n *\n * ## Retry policy\n * Three tries.\n */\nclass Lantern {}'],
  ['a JSDoc with a level-three heading', '/**\n * Lights the lantern.\n * ### Errors\n */\nclass Lantern {}'],
  ['a heading without a leading star', '/**\n Lights the lantern.\n ## Errors\n */\nclass Lantern {}'],
  ['a heading with nothing after it', '/**\n * Lights the lantern.\n * ##\n */\nclass Lantern {}'],
];

/** @type {[string, string][]} title, code */
const validCases = [
  ['a JSDoc without a heading', '/**\n * Lights the lantern.\n *\n * Three tries.\n */\nclass Lantern {}'],
  ['a level-one heading', '/**\n * # Lantern\n */\nclass Lantern {}'],
  ['a hash inside a word', '/**\n * Uses ##private fields.\n */\nclass Lantern {}'],
  ['a heading in a block comment that is not JSDoc', '/*\n * ## Notes\n */\nclass Lantern {}'],
  ['a heading in a line comment', '// ## Notes\nclass Lantern {}'],
  ['a heading in a string', "const text = '/**\\n * ## Notes\\n */';"],
];

for (const [title, code] of invalidCases) {
  test(`reports ${title}`, async () => {
    await rule.invalidAsync({ code, filename, errors: [multiDocument] });
  });
}

for (const [title, code] of validCases) {
  test(`does not report ${title}`, async () => {
    await rule.validAsync({ code, filename });
  });
}
