import { test } from 'node:test';
import { RuleCase } from '../support/rule-case.js';

const rule = new RuleCase('require-question-getter');

const filename = 'src/domain/lantern.ts';
const defaultPrefixList = '`is`, `can`, `has`, `was`';

class ExpectedErrors {
  /**
   * @param {string} name
   * @param {string} [prefixes]
   */
  notQuestion(name, prefixes = defaultPrefixList) {
    return { messageId: 'notQuestion', data: { name, prefixes } };
  }

  /**
   * @param {string} name
   * @param {string} type
   */
  notBoolean(name, type) {
    return { messageId: 'notBoolean', data: { name, type } };
  }

  /**
   * @param {string} name
   * @param {string | null} output the code after the suggestion is applied; null when there is none
   */
  shouldBeGetter(name, output) {
    return {
      messageId: 'shouldBeGetter',
      data: { name },
      suggestions:
        output === null ? [] : [{ messageId: 'convertToGetter', data: { name }, output }],
    };
  }
}

const expected = new ExpectedErrors();
const notQuestion = expected.notQuestion.bind(expected);
const notBoolean = expected.notBoolean.bind(expected);
const shouldBeGetter = expected.shouldBeGetter.bind(expected);

/** @type {[string, string, object[], object?][]} title, code, errors, options */
const invalidCases = [
  // A boolean getter must be named as a question.
  [
    'a boolean getter that is not named as a question',
    'class C { get aborted(): boolean { return true; } }',
    [notQuestion('aborted')],
  ],
  [
    'a getter that returns a Promise of boolean',
    'class C { get ready(): Promise<boolean> { return Promise.resolve(true); } }',
    [notQuestion('ready')],
  ],
  [
    'a getter that returns boolean or null, and one that returns a Promise of boolean or undefined',
    [
      'class C {',
      '  get known(): boolean | null { return null; }',
      '  get metered(): Promise<boolean | undefined> { return Promise.resolve(undefined); }',
      '}',
    ].join('\n'),
    [notQuestion('known'), notQuestion('metered')],
  ],
  [
    'a getter that returns a Promise of boolean, or null',
    'class C { get synced(): Promise<boolean> | null { return null; } }',
    [notQuestion('synced')],
  ],
  [
    'a getter that returns a boolean literal type',
    'class C { get open(): true { return true; } }',
    [notQuestion('open')],
  ],
  [
    'a private getter judged after its underscore, and one with a # name',
    [
      'class C {',
      '  get _stopped(): boolean { return true; }',
      '  get _isStopped(): boolean { return true; }',
      '  get #paused(): boolean { return true; }',
      '  get #isPaused(): boolean { return true; }',
      '}',
    ].join('\n'),
    [notQuestion('_stopped'), notQuestion('#paused')],
  ],
  [
    'a static getter',
    'class C { static get loaded(): boolean { return true; } }',
    [notQuestion('loaded')],
  ],
  [
    'an abstract getter',
    'abstract class C { abstract get ready(): boolean; }',
    [notQuestion('ready')],
  ],
  [
    'a getter in an interface',
    'interface Lantern { get lit(): boolean }',
    [notQuestion('lit')],
  ],
  [
    'a getter in an object literal',
    'const lantern = { get lit(): boolean { return true; } };',
    [notQuestion('lit')],
  ],
  [
    'names that only start with the letters of a prefix, and a bare prefix',
    [
      'class C {',
      '  get issued(): boolean { return true; }',
      '  get cancelled(): boolean { return true; }',
      '  get hash(): boolean { return true; }',
      '  get washed(): boolean { return true; }',
      '  get has(): boolean { return true; }',
      '}',
    ].join('\n'),
    [
      notQuestion('issued'),
      notQuestion('cancelled'),
      notQuestion('hash'),
      notQuestion('washed'),
      notQuestion('has'),
    ],
  ],
  [
    'a getter judged by the prefixes option, which replaces the default list',
    [
      'class C {',
      '  get shouldRun(): boolean { return true; }',
      '  get hasRun(): boolean { return true; }',
      '}',
    ].join('\n'),
    [notQuestion('hasRun', '`should`')],
    { prefixes: ['should'] },
  ],

  // A getter named as a question must be boolean.
  [
    'a getter named as a question that returns a number',
    'class C { get isCount(): number { return 1; } }',
    [notBoolean('isCount', 'number')],
  ],
  [
    'a getter named as a question that returns a Promise of a number',
    'class C { get hasCount(): Promise<number> { return Promise.resolve(1); } }',
    [notBoolean('hasCount', 'Promise<number>')],
  ],
  [
    'a getter named as a question that returns an array of boolean',
    'class C { get isAll(): boolean[] { return []; } }',
    [notBoolean('isAll', 'boolean[]')],
  ],
  [
    'a getter named as a question that returns a Promise of an array of boolean',
    'class C { get wasAll(): Promise<boolean[]> { return Promise.resolve([]); } }',
    [notBoolean('wasAll', 'Promise<boolean[]>')],
  ],
  [
    'a getter named as a question that returns a Promise of a Promise of boolean',
    'class C { get canNest(): Promise<Promise<boolean>> { throw new Error(); } }',
    [notBoolean('canNest', 'Promise<Promise<boolean>>')],
  ],
  [
    'a getter named as a question that returns a union that has another type',
    'class C { get isMixed(): boolean | number { return 1; } }',
    [notBoolean('isMixed', 'boolean | number')],
  ],
  [
    'a getter named as a question that returns only null',
    'class C { get isNothing(): null { return null; } }',
    [notBoolean('isNothing', 'null')],
  ],

  // A method named as a question that takes nothing should be a getter.
  [
    'a method named as a question that takes nothing',
    'class C { isReady(): boolean { return true; } }',
    [shouldBeGetter('isReady', 'class C { get isReady(): boolean { return true; } }')],
  ],
  [
    'an abstract method that returns a Promise of boolean',
    'abstract class C { abstract isAvailable(): Promise<boolean>; }',
    [shouldBeGetter('isAvailable', 'abstract class C { abstract get isAvailable(): Promise<boolean>; }')],
  ],
  [
    'a method in an interface',
    'interface Lantern { isAvailable(): Promise<boolean> }',
    [shouldBeGetter('isAvailable', 'interface Lantern { get isAvailable(): Promise<boolean> }')],
  ],
  [
    'a method in a type literal',
    'type Lantern = { hasOil(): boolean };',
    [shouldBeGetter('hasOil', 'type Lantern = { get hasOil(): boolean };')],
  ],
  [
    'a method without a return type',
    'class C { canRun() { return true; } }',
    [shouldBeGetter('canRun', 'class C { get canRun() { return true; } }')],
  ],
  [
    'an async method',
    'class C { async isReady(): Promise<boolean> { return true; } }',
    [shouldBeGetter('isReady', null)],
  ],
  [
    'an optional method in an interface',
    'interface Lantern { isLit?(): boolean }',
    [shouldBeGetter('isLit', null)],
  ],
  [
    'a static method',
    'class C { static hasDefault(): boolean { return true; } }',
    [shouldBeGetter('hasDefault', 'class C { static get hasDefault(): boolean { return true; } }')],
  ],
  [
    'a private method judged after its underscore',
    'class C { _isReady(): boolean { return true; } }',
    [shouldBeGetter('_isReady', 'class C { get _isReady(): boolean { return true; } }')],
  ],
  [
    'a method in an object literal',
    'const lantern = { isLit(): boolean { return true; } };',
    [shouldBeGetter('isLit', 'const lantern = { get isLit(): boolean { return true; } };')],
  ],
  [
    'a method named as a question that returns something else',
    'class C { hasCount(): number { return 1; } }',
    [shouldBeGetter('hasCount', 'class C { get hasCount(): number { return 1; } }')],
  ],
];

/** @type {[string, string, object?][]} title, code, options */
const validCases = [
  [
    'a getter named with each default prefix',
    [
      'class C {',
      '  get isEmpty(): boolean { return true; }',
      '  get canPop(): boolean { return true; }',
      '  get hasError(): boolean { return true; }',
      '  get wasSent(): boolean { return true; }',
      '}',
    ].join('\n'),
  ],
  [
    'a getter that returns a Promise of boolean and is named as a question',
    'class C { get isReady(): Promise<boolean> { return Promise.resolve(true); } }',
  ],
  [
    'a nullable boolean getter that is named as a question',
    'class C { get isKnown(): boolean | null { return null; } }',
  ],
  ['a private getter named as a question', 'class C { get #isPaused(): boolean { return true; } }'],
  ['a getter that is not boolean and not named as a question', 'class C { get total(): number { return 1; } }'],
  [
    'a getter named with a prefix from the prefixes option',
    'class C { get shouldRun(): boolean { return true; } }',
    { prefixes: ['should'] },
  ],
  ['a method with parameters', 'class C { isAtLeast(other: number): boolean { return true; } }'],
  ['a method with an optional parameter', 'class C { hasAny(count?: number): boolean { return true; } }'],
  ['a generic method', 'class C { isA<T>(): boolean { return true; } }'],
  ['a method that is not named as a question', 'class C { validate(): boolean { return true; } }'],
  [
    'a method that returns a type predicate',
    'class C { isLantern(): this is Lantern { return true; } }',
  ],
  ['a generator method', 'class C { *isReady() { yield true; } }'],
  [
    'a property, whatever its name',
    'class C { readonly enabled: boolean = true; readonly isCount: number = 1; }',
  ],
  ['a property in an interface', 'interface Lantern { enabled: boolean; isCount: number }'],
  ['an arrow function property', 'class C { isReady = () => true; }'],
  ['a function in an object literal property', 'const lantern = { isReady: () => true };'],
  ['a top-level function', 'function isReady(): boolean { return true; }'],
  [
    'a function inside a method',
    'class C { total(): number { function isReady(): boolean { return true; } return isReady() ? 1 : 0; } }',
  ],
  [
    'a getter and a method that are marked override',
    [
      'class C extends Base {',
      '  override get wantKeepAlive(): boolean { return true; }',
      '  override isAvailable(): Promise<boolean> { return Promise.resolve(true); }',
      '}',
    ].join('\n'),
  ],
  [
    'a getter without a return type',
    'class C { get ready() { return true; } get isCount() { return 1; } }',
  ],
  [
    'setters, whatever their names',
    'class C { set enabled(value: boolean) {} set isOn(value: number) {} }',
  ],
  ['a constructor', 'class C { constructor() {} }'],
  [
    'a computed key and a string key',
    "class C { get [key](): boolean { return true; } get 'ready'(): boolean { return true; } }",
  ],
];

for (const [title, code, errors, options] of invalidCases) {
  test(`reports ${title}`, async () => {
    await rule.invalidAsync({ code, filename, errors, ...(options && { options: [options] }) });
  });
}

for (const [title, code, options] of validCases) {
  test(`does not report ${title}`, async () => {
    await rule.validAsync({ code, filename, ...(options && { options: [options] }) });
  });
}

test('the report points at the declared name', async () => {
  await rule.invalidAsync({
    code: 'class C {\n  get aborted(): boolean { return true; }\n}',
    filename,
    errors: [{ ...notQuestion('aborted'), line: 2, column: 7, endLine: 2, endColumn: 14 }],
  });
});
