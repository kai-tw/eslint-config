/** @import { TSESLint } from '@typescript-eslint/utils' */
import packageJson from '../package.json' with { type: 'json' };
import noHighComplexity from './rules/no-high-complexity.js';
import noDoubleAssertion from './rules/no-double-assertion.js';
import noEmptyCatch from './rules/no-empty-catch.js';
import noGlobalVariable from './rules/no-global-variable.js';
import noLintSuppression from './rules/no-lint-suppression.js';
import noMultiDocumentJsdoc from './rules/no-multi-document-jsdoc.js';
import noReturnedNonNullAssertion from './rules/no-returned-non-null-assertion.js';
import noThenInAsync from './rules/no-then-in-async.js';
import noThrowGenericError from './rules/no-throw-generic-error.js';
import noTopLevelFunction from './rules/no-top-level-function.js';
import preferArrowFunction from './rules/prefer-arrow-function.js';
import preferEnum from './rules/prefer-enum.js';
import preferFunctionDeclaration from './rules/prefer-function-declaration.js';
import requireErrorSuffix from './rules/require-error-suffix.js';
import requireListenerName from './rules/require-listener-name.js';
import requireQuestionGetter from './rules/require-question-getter.js';

const plugin = {
  meta: { name: packageJson.name, version: packageJson.version },
  // A name is a verb and what it judges: `no-`, `prefer-` or `require-`.
  rules: {
    'no-double-assertion': noDoubleAssertion,
    'no-empty-catch': noEmptyCatch,
    'no-high-complexity': noHighComplexity,
    'no-global-variable': noGlobalVariable,
    'no-lint-suppression': noLintSuppression,
    'no-multi-document-jsdoc': noMultiDocumentJsdoc,
    'no-returned-non-null-assertion': noReturnedNonNullAssertion,
    'no-then-in-async': noThenInAsync,
    'no-throw-generic-error': noThrowGenericError,
    'no-top-level-function': noTopLevelFunction,
    'prefer-arrow-function': preferArrowFunction,
    'prefer-enum': preferEnum,
    'prefer-function-declaration': preferFunctionDeclaration,
    'require-error-suffix': requireErrorSuffix,
    'require-listener-name': requireListenerName,
    'require-question-getter': requireQuestionGetter,
  },
  /** @type {Record<string, TSESLint.FlatConfig.Config[]>} */
  configs: {},
};

/**
 * @typedef {object} NamingOption
 * @property {string | string[]} selector
 * @property {string[] | null} format
 * @property {string[]} [modifiers]
 * @property {string} [leadingUnderscore]
 * @property {string} [trailingUnderscore]
 * @property {string[]} [suffix]
 * @property {{ regex: string, match: boolean }} [filter]
 * @property {{ regex: string, match: boolean }} [custom]
 */

// The default options of @typescript-eslint/naming-convention, changed where they clash with
// the rules of this package or with names that cannot be camelCase:
// - an enum member is PascalCase, as `prefer-enum` asks for enums;
// - a function may be PascalCase, for a React function component or a route handler `GET`;
// - a name that needs quotes, such as the header 'Content-Type', is not checked;
// - a type name does not end in `Manager`, `Helper`, `Util` or `Utils`, which name no kind of
//   thing: `TaskManagerPage` is a page, `SessionManager` could be anything.
/** @type {NamingOption[]} */
const baseNamingOptions = [
  {
    selector: 'default',
    format: ['camelCase'],
    leadingUnderscore: 'allow',
    trailingUnderscore: 'allow',
  },
  { selector: 'import', format: ['camelCase', 'PascalCase'] },
  {
    selector: 'variable',
    format: ['camelCase', 'UPPER_CASE'],
    leadingUnderscore: 'allow',
    trailingUnderscore: 'allow',
  },
  {
    selector: 'function',
    format: ['camelCase', 'PascalCase'],
    leadingUnderscore: 'allow',
    trailingUnderscore: 'allow',
  },
  {
    selector: 'typeLike',
    format: ['PascalCase'],
    custom: { regex: '(?:Manager|Helper|Utils?)$', match: false },
  },
  { selector: 'enumMember', format: ['PascalCase'] },
  {
    selector: [
      'classProperty',
      'objectLiteralProperty',
      'typeProperty',
      'classMethod',
      'objectLiteralMethod',
      'typeMethod',
      'accessor',
      'enumMember',
    ],
    format: null,
    modifiers: ['requiresQuotes'],
  },
];

// A name is checked against the one option that fits it best, and an option with `async`
// fits an async name better than the option for its selector. Each option below therefore
// repeats the formats of the option it takes over from, and adds the suffix `Async`, so that
// a caller sees from the name that a promise comes back.
const asyncSuffix = ['Async'];
/** @type {NamingOption} */
const asyncFunctionOption = {
  selector: 'function',
  modifiers: ['async'],
  format: ['camelCase', 'PascalCase'],
  leadingUnderscore: 'allow',
  trailingUnderscore: 'allow',
  suffix: asyncSuffix,
};
/** @type {NamingOption[]} */
const asyncMemberOptions = [
  // A name that needs quotes is still not checked, as `requiresQuotes` says above.
  {
    selector: ['classMethod', 'classProperty', 'objectLiteralMethod', 'objectLiteralProperty'],
    modifiers: ['async', 'requiresQuotes'],
    format: null,
  },
  {
    selector: 'variable',
    modifiers: ['async'],
    format: ['camelCase', 'UPPER_CASE'],
    leadingUnderscore: 'allow',
    trailingUnderscore: 'allow',
    suffix: asyncSuffix,
  },
  {
    selector: ['classMethod', 'classProperty', 'objectLiteralMethod', 'objectLiteralProperty'],
    modifiers: ['async'],
    format: ['camelCase'],
    leadingUnderscore: 'allow',
    trailingUnderscore: 'allow',
    suffix: asyncSuffix,
  },
];

/** @type {NamingOption[]} */
const namingConventionOptions = [...baseNamingOptions, asyncFunctionOption, ...asyncMemberOptions];

// Next fixes the names of some async functions: a route handler `GET`, an async component
// such as a page, and the exports `generateMetadata` and `generateStaticParams` that
// `no-top-level-function` lets a page, a layout and a route keep. A function of those names is
// left to the option for functions, which asks for no suffix. A PascalCase function is a
// component or a handler, as the formats above say, and a component is not named for being
// async.
/** @type {NamingOption[]} */
const nextNamingConventionOptions = [
  ...baseNamingOptions,
  {
    ...asyncFunctionOption,
    filter: {
      regex: '^(?:[A-Z]|generate(?:Metadata|StaticParams)$)',
      match: false,
    },
  },
  ...asyncMemberOptions,
];

// A project uses the one config for its kind, so each config starts from these rules,
// grouped by what they govern. A rule that catches a defect is an error; one whose subject is
// a judgment call, a name or a shape, is a warning, raised in review without failing the run.
/** @type {TSESLint.FlatConfig.Rules} */
const baseRules = {
  // Structure
  '@kai-tw/no-global-variable': 'error',
  '@kai-tw/no-top-level-function': 'warn',
  '@typescript-eslint/no-extraneous-class': 'warn',
  'max-classes-per-file': 'warn',
  // Functions
  '@kai-tw/prefer-arrow-function': 'warn',
  '@kai-tw/prefer-function-declaration': 'warn',
  // Types
  '@kai-tw/prefer-enum': 'warn',
  '@typescript-eslint/switch-exhaustiveness-check': 'error',
  '@typescript-eslint/no-unsafe-enum-comparison': 'error',
  '@kai-tw/no-double-assertion': 'error',
  '@kai-tw/no-returned-non-null-assertion': 'error',
  // Names
  '@kai-tw/require-error-suffix': 'warn',
  '@kai-tw/require-listener-name': 'warn',
  '@kai-tw/require-question-getter': 'warn',
  '@typescript-eslint/naming-convention': ['warn', ...namingConventionOptions],
  // Control flow
  // Two lines: past 15 a function is marked for review, past 25 it fails. One rule takes one
  // severity, so the error line is the same rule under a second name.
  complexity: ['warn', { max: 15 }],
  '@kai-tw/no-high-complexity': ['error', { max: 25 }],
  'no-constant-condition': ['error', { checkLoops: 'all' }],
  'no-negated-condition': 'warn',
  // Errors
  '@kai-tw/no-empty-catch': 'error',
  '@kai-tw/no-throw-generic-error': 'error',
  // An empty catch is left to `no-empty-catch`.
  'no-empty': ['error', { allowEmptyCatch: true }],
  'no-useless-catch': 'error',
  // Suppressions
  '@kai-tw/no-lint-suppression': 'error',
  '@typescript-eslint/ban-ts-comment': 'error',
  // Comments
  '@kai-tw/no-multi-document-jsdoc': 'warn',
  // Safe code. The rules that read types need type information from the consumer's parser.
  '@kai-tw/no-then-in-async': 'error',
  '@typescript-eslint/no-floating-promises': 'error',
  '@typescript-eslint/prefer-nullish-coalescing': 'warn',
  '@typescript-eslint/prefer-optional-chain': 'warn',
  'prefer-const': 'error',
};

// A test file is a script of small helpers that sit beside the tests that use them, and its
// runner collects the promise of `test()`, so a call that is not awaited is how a test file is
// written. The calls of `node:test` that return a promise are allowed to go unawaited.
const testFiles = ['**/test/**', '**/tests/**', '**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}'];

// One object for each config, last in its config, so it replaces the options that an object
// before it gave for the same files.
/** @type {Record<string, TSESLint.FlatConfig.Config>} */
const testFilesConfigs = Object.fromEntries(
  ['api', 'browser', 'next'].map((configName) => [
    configName,
    {
      name: `@kai-tw/${configName}/tests`,
      files: testFiles,
      rules: {
        '@kai-tw/no-top-level-function': 'off',
        '@typescript-eslint/no-floating-promises': [
          'error',
          {
            allowForKnownSafeCalls: [
              {
                from: 'package',
                package: 'node:test',
                name: ['describe', 'it', 'suite', 'test'],
              },
            ],
          },
        ],
      },
    },
  ]),
);

// ESLint applies a comment such as `/* eslint-disable */` to every rule, so `no-lint-suppression`
// would never see it. Ignoring inline config comments closes that gap, and ESLint warns about
// each comment it ignores.
/** @type {TSESLint.FlatConfig.LinterOptions} */
const linterOptions = { noInlineConfig: true };

Object.assign(plugin.configs, {
  api: [
    {
      name: '@kai-tw/api',
      plugins: { '@kai-tw': plugin },
      linterOptions,
      rules: baseRules,
    },
    testFilesConfigs.api,
  ],
  browser: [
    {
      name: '@kai-tw/browser',
      plugins: { '@kai-tw': plugin },
      linterOptions,
      // A browser page meets its host through globals: a WebView bridge, an analytics queue, a
      // debug token, a patch of a built-in. So only the module-level `let` and `var` are checked.
      rules: {
        ...baseRules,
        '@kai-tw/no-global-variable': ['error', { globalObjectWrites: false }],
      },
    },
    testFilesConfigs.browser,
  ],
  // ESLint replaces a rule's options whole when several objects match one file, so each
  // object after the first states both options, and the widest glob comes first for the
  // others to replace.
  next: [
    {
      name: '@kai-tw/next',
      plugins: { '@kai-tw': plugin },
      linterOptions,
      // `window` exists only in the browser, where a third-party script such as an analytics tag
      // reads what the page writes to it: `window.dataLayer`. `globalThis` and `global` reach the
      // server too, so a write through them is still reported.
      rules: {
        ...baseRules,
        '@kai-tw/no-global-variable': ['error', { allowedGlobalObjects: ['window'] }],
        '@typescript-eslint/naming-convention': ['warn', ...nextNamingConventionOptions],
      },
    },
    {
      name: '@kai-tw/next/components',
      files: ['**/*.{tsx,jsx}'],
      rules: {
        '@kai-tw/no-top-level-function': ['warn', { allowExports: [], allowComponents: true }],
      },
    },
    {
      name: '@kai-tw/next/pages-and-layouts',
      files: ['**/app/**/{page,layout}.{tsx,jsx,ts,js}'],
      rules: {
        '@kai-tw/no-top-level-function': [
          'warn',
          {
            allowExports: ['default', 'generateMetadata', 'generateStaticParams'],
            allowComponents: true,
          },
        ],
      },
    },
    {
      name: '@kai-tw/next/route-handlers',
      files: ['**/app/**/route.{ts,js}'],
      rules: {
        '@kai-tw/no-top-level-function': [
          'warn',
          { allowExports: ['GET', 'POST', 'generateStaticParams'], allowComponents: false },
        ],
      },
    },
    {
      name: '@kai-tw/next/robots-and-sitemap',
      files: ['**/app/**/{robots,sitemap}.{ts,js}'],
      rules: {
        '@kai-tw/no-top-level-function': [
          'warn',
          { allowExports: ['default'], allowComponents: false },
        ],
      },
    },
    {
      name: '@kai-tw/next/opengraph-images',
      files: ['**/app/**/opengraph-image.{tsx,jsx,ts,js}'],
      rules: {
        '@kai-tw/no-top-level-function': ['warn', { allowExports: ['default'], allowComponents: true }],
      },
    },
    testFilesConfigs.next,
  ],
});

export default plugin;
