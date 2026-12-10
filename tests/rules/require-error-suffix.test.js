import { test } from 'node:test';
import { RuleCase } from '../support/rule-case.js';

const rule = new RuleCase('require-error-suffix');

const filename = 'src/domain/lantern.ts';

class ExpectedErrors {
  /**
   * A class that extends an error class and lacks the suffix.
   * @param {string} name
   * @param {string} expected
   * @param {string | null} output the code after the rename suggestion; null when there is none
   */
  missingSuffix(name, expected, output) {
    return {
      messageId: 'missingSuffix',
      data: { name, expected },
      suggestions: output === null ? [] : [{ messageId: 'renameClass', data: { name, expected }, output }],
    };
  }

  /** @param {string} name */
  notAnError(name) {
    return { messageId: 'notAnError', data: { name } };
  }
}

const expected = new ExpectedErrors();
const missingSuffix = expected.missingSuffix.bind(expected);
const notAnError = expected.notAnError.bind(expected);

/** @type {[string, string, object[]][]} title, code, errors */
const invalidCases = [
  // An error class without the suffix.
  [
    'a class that extends Error and has no suffix',
    'class LanternOut extends Error {}',
    [missingSuffix('LanternOut', 'LanternOutError', 'class LanternOutError extends Error {}')],
  ],
  [
    'a class named Exception, which the suffix replaces',
    'class LanternException extends Error {}',
    [missingSuffix('LanternException', 'LanternError', 'class LanternError extends Error {}')],
  ],
  [
    'a class that extends a built-in error',
    'class BadInput extends TypeError {}',
    [missingSuffix('BadInput', 'BadInputError', 'class BadInputError extends TypeError {}')],
  ],
  [
    'a class that extends an error class of the file',
    'class LanternError extends Error {}\nclass Dark extends LanternError {}',
    [missingSuffix('Dark', 'DarkError', 'class LanternError extends Error {}\nclass DarkError extends LanternError {}')],
  ],
  [
    'a class that extends an imported class named as an error',
    "import { BaseError } from './base-error.js';\nclass Dark extends BaseError {}",
    [missingSuffix('Dark', 'DarkError', "import { BaseError } from './base-error.js';\nclass DarkError extends BaseError {}")],
  ],
  [
    'a class that extends a class of a namespace named as an error',
    "import * as errors from './errors.js';\nclass Dark extends errors.BaseError {}",
    [missingSuffix('Dark', 'DarkError', "import * as errors from './errors.js';\nclass DarkError extends errors.BaseError {}")],
  ],
  [
    'an abstract class that extends Error',
    'abstract class Failure extends Error {}',
    [missingSuffix('Failure', 'FailureError', 'abstract class FailureError extends Error {}')],
  ],
  [
    'a class expression that extends Error, which has no suggestion',
    'const make = class Dark extends Error {};',
    [missingSuffix('Dark', 'DarkError', null)],
  ],
  // The rename follows every use in the file.
  [
    'a class that is used in the file, renamed in each use',
    [
      'class LanternOut extends Error {}',
      'const failure = new LanternOut();',
      'function check(error: unknown) { return error instanceof LanternOut; }',
      'let spare: LanternOut | null = null;',
    ].join('\n'),
    [
      missingSuffix(
        'LanternOut',
        'LanternOutError',
        [
          'class LanternOutError extends Error {}',
          'const failure = new LanternOutError();',
          'function check(error: unknown) { return error instanceof LanternOutError; }',
          'let spare: LanternOutError | null = null;',
        ].join('\n'),
      ),
    ],
  ],
  [
    'a class used as a shorthand property, which keeps its key',
    'class LanternOut extends Error {}\nconst registry = { LanternOut };',
    [
      missingSuffix(
        'LanternOut',
        'LanternOutError',
        'class LanternOutError extends Error {}\nconst registry = { LanternOut: LanternOutError };',
      ),
    ],
  ],
  [
    'a class extended by another class of the file',
    'class LanternOut extends Error {}\nclass LanternOutError extends LanternOut {}',
    [missingSuffix('LanternOut', 'LanternOutError', null)],
  ],
  // No suggestion where the rename would break the code.
  [
    'an exported class, which other files import by its name',
    'export class LanternOut extends Error {}',
    [missingSuffix('LanternOut', 'LanternOutError', null)],
  ],
  [
    'a default exported class',
    'export default class LanternOut extends Error {}',
    [missingSuffix('LanternOut', 'LanternOutError', null)],
  ],
  [
    'a class that is exported in a list',
    'class LanternOut extends Error {}\nexport { LanternOut };',
    [missingSuffix('LanternOut', 'LanternOutError', null)],
  ],
  [
    'a class whose new name is already declared',
    'class LanternOut extends Error {}\nconst LanternOutError = 1;',
    [missingSuffix('LanternOut', 'LanternOutError', null)],
  ],
  [
    'a class whose new name is already read from elsewhere',
    'class LanternOut extends Error {}\nuse(LanternOutError);',
    [missingSuffix('LanternOut', 'LanternOutError', null)],
  ],
  // A class named as an error that is not one.
  [
    'a class named as an error with no superclass',
    'class LanternError {}',
    [notAnError('LanternError')],
  ],
  [
    'a class named as an error that extends a class of the file that is not an error',
    'class Base {}\nclass LanternError extends Base {}',
    [notAnError('LanternError')],
  ],
  [
    'a class named as an error that extends a global that is not an error',
    'class LanternError extends Array {}',
    [notAnError('LanternError')],
  ],
  [
    'a class named as an error that only implements an interface',
    'interface Failure { reason: string }\nclass LanternError implements Failure { reason = "out"; }',
    [notAnError('LanternError')],
  ],
];

/** @type {[string, string][]} */
const validCases = [
  ['a class that extends Error and ends in Error', 'class LanternError extends Error {}'],
  ['a class that extends a built-in error and ends in Error', 'class BadInputError extends TypeError {}'],
  ['a class that extends a class of the file named as an error', 'class LanternError extends Error {}\nclass DarkError extends LanternError {}'],
  ['an exported error class', 'export class ParseError extends Error {}'],
  ['a class that is not an error and has no suffix', 'class Lantern {}'],
  ['a class that extends a global that is not an error', 'class Lantern extends EventTarget {}'],
  ['a class that extends an imported class that the name does not settle', "import { Base } from './base.js';\nclass Dark extends Base {}"],
  ['a class named as an error that extends an imported class that the name does not settle', "import { Base } from './base.js';\nclass DarkError extends Base {}"],
  ['a class of a namespace that the name does not settle', 'class Lantern extends React.Component {}'],
  ['a class that extends the result of a call', 'class Lantern extends mixin(Base) {}'],
  ['an anonymous default exported class', 'export default class extends Error {}'],
  ['a name that only ends in the same letters', 'class Terror {}'],
  ['a class that implements an interface and ends in no suffix', 'interface Wick { length: number }\nclass Lantern implements Wick { length = 1; }'],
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
