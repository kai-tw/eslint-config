# eslint-config

Kai's shared ESLint rules and configs, for ESLint 9 flat config.

## Rules

A rule of this package is named for what it does: `no-` forbids a construct, `prefer-` picks
one form of several that do the same, and `require-` asks for a shape. A rule that catches a
defect is an error in `next`, `api` and `browser`; one whose subject is a judgment call, such as
a name or a shape, is a warning, which is shown without failing the run, so a project's lint
command must not pass `--max-warnings 0`. The last column says what `eslint --fix` or the editor can do:
a **fix** is applied by `--fix`, a **suggestion** is offered in the editor because it changes
how callers use the code, and **none** means the change is a design choice.

| Group | Rule | Level | What it reports | Fix |
|---|---|---|---|---|
| Structure | [`@kai-tw/no-top-level-function`](docs/rules/no-top-level-function.md) | warning | Functions declared at the top level of a module | none |
| Structure | [`@kai-tw/no-global-variable`](docs/rules/no-global-variable.md) | error | A module-level `let` or `var`, and a write to a property of `globalThis`, `global`, `window` or `self` | none, `configs.browser` checks only the `let` and `var`, `configs.next` allows writes to `window` |
| Structure | [`@typescript-eslint/no-extraneous-class`](https://typescript-eslint.io/rules/no-extraneous-class/) | warning | Classes with only static members, only a constructor, or no members | none, default options |
| Structure | [`max-classes-per-file`](https://eslint.org/docs/latest/rules/max-classes-per-file) | warning | A file that declares more than one class | none, default options |
| Functions | [`@kai-tw/prefer-function-declaration`](docs/rules/prefer-function-declaration.md) | warning | A named function bound to a variable: `const total = () => 1` | fix |
| Functions | [`@kai-tw/prefer-arrow-function`](docs/rules/prefer-arrow-function.md) | warning | An anonymous `function` expression that an arrow function can replace | fix |
| Types | [`@kai-tw/prefer-enum`](docs/rules/prefer-enum.md) | warning | Objects and arrays marked `as const`, and unions of string literals | suggestion, for an `as const` object |
| Types | [`@kai-tw/no-double-assertion`](docs/rules/no-double-assertion.md) | error | A type assertion through `unknown` or `any`: `value as unknown as T` | none |
| Types | [`@kai-tw/no-returned-non-null-assertion`](docs/rules/no-returned-non-null-assertion.md) | error | A returned value with a non-null assertion: `return lantern.wick!` | none |
| Types | [`@typescript-eslint/no-unsafe-enum-comparison`](https://typescript-eslint.io/rules/no-unsafe-enum-comparison/) | error | An enum compared with a string literal or a value of another type | suggestion, needs types |
| Types | [`@typescript-eslint/switch-exhaustiveness-check`](https://typescript-eslint.io/rules/switch-exhaustiveness-check/) | error | A `switch` over an enum or a union that leaves a member out | suggestion, needs types |
| Names | [`@kai-tw/require-error-suffix`](docs/rules/require-error-suffix.md) | warning | A class that extends an error class and does not end in `Error`, and a class that ends in `Error` and extends none | suggestion, for a rename that stays in the file |
| Names | [`@kai-tw/require-listener-name`](docs/rules/require-listener-name.md) | warning | A function of the file that is registered as a listener and is not named `onXxx` | suggestion, for a rename that stays in the file |
| Names | [`@kai-tw/require-question-getter`](docs/rules/require-question-getter.md) | warning | A boolean getter not named `isXxx`, `canXxx`, `hasXxx` or `wasXxx`, a getter named that way that returns something else, and a no-parameter method named that way | suggestion, for the method |
| Names | [`@typescript-eslint/naming-convention`](https://typescript-eslint.io/rules/naming-convention/) | warning | Names outside the formats listed under [Naming](#naming), an async function that does not end in `Async`, and a type name that ends in `Manager`, `Helper`, `Util` or `Utils` | none, options under [Naming](#naming) |
| Control flow | [`complexity`](https://eslint.org/docs/latest/rules/complexity) | warning | A function with more than 15 paths through it | none, `max` is 15 |
| Control flow | [`@kai-tw/no-high-complexity`](docs/rules/no-high-complexity.md) | error | A function with more than 25 paths through it: `complexity` under a second name, so that it can be an error | none, `max` is 25 |
| Control flow | [`no-constant-condition`](https://eslint.org/docs/latest/rules/no-constant-condition) | error | A condition that never changes, `while (true)` included | none, `checkLoops` is `all` |
| Control flow | [`no-negated-condition`](https://eslint.org/docs/latest/rules/no-negated-condition) | warning | An `if` with an `else`, or a conditional, that tests a negation | none, default options |
| Errors | [`@kai-tw/no-empty-catch`](docs/rules/no-empty-catch.md) | error | A `catch` clause or a `.catch()` handler that does nothing: an empty block, or one that only gives back `undefined`, as `.catch((_error) => undefined)` | none |
| Errors | [`@kai-tw/no-throw-generic-error`](docs/rules/no-throw-generic-error.md) | error | `throw new Error(…)`, where an error class of the domain is meant | none |
| Errors | [`no-empty`](https://eslint.org/docs/latest/rules/no-empty) | error | An empty block other than a `catch` | none, `allowEmptyCatch` is `true` |
| Errors | [`no-useless-catch`](https://eslint.org/docs/latest/rules/no-useless-catch) | error | A `catch` that only rethrows | none, default options |
| Suppressions | [`@kai-tw/no-lint-suppression`](docs/rules/no-lint-suppression.md) | error | A comment that switches a rule off: `eslint-disable` | suggestion, removes the comment |
| Suppressions | [`@typescript-eslint/ban-ts-comment`](https://typescript-eslint.io/rules/ban-ts-comment/) | error | `@ts-ignore`, `@ts-nocheck` and an `@ts-expect-error` without a description | none, default options |
| Comments | [`@kai-tw/no-multi-document-jsdoc`](docs/rules/no-multi-document-jsdoc.md) | warning | A JSDoc comment with a Markdown heading, `##` or deeper | none |
| Safe code | [`@kai-tw/no-then-in-async`](docs/rules/no-then-in-async.md) | error | A `.then()` in an `async` function, where `await` is meant | none |
| Safe code | [`@typescript-eslint/no-floating-promises`](https://typescript-eslint.io/rules/no-floating-promises/) | error | A promise that nothing awaits or handles | suggestion, needs types |
| Safe code | [`@typescript-eslint/prefer-nullish-coalescing`](https://typescript-eslint.io/rules/prefer-nullish-coalescing/) | warning | `\|\|` on a value that can be `null` or `undefined`, where `??` is meant | suggestion, needs types |
| Safe code | [`@typescript-eslint/prefer-optional-chain`](https://typescript-eslint.io/rules/prefer-optional-chain/) | warning | A check on a value and then on its member, where `?.` does both | fix, needs types |
| Safe code | [`prefer-const`](https://eslint.org/docs/latest/rules/prefer-const) | error | A `let` that is never reassigned | fix |

Functions live in class methods. Inside them, a named function is `function Name() {}` or
`async function NameAsync() {}`, and an anonymous one is `() => {}` or `async () => {}`. A
getter that answers yes or no is named as a question: `get isEmpty(): boolean`. A function
that is `async` ends its name in `Async`: `async loadAsync()`.

## Install

The package is installed from a git tag:

```sh
npm install --save-dev github:kai-tw/eslint-config#v0.7.0
```

which adds this to `package.json`:

```json
{
  "devDependencies": {
    "@kai-tw/eslint-config": "github:kai-tw/eslint-config#v0.7.0"
  }
}
```

It needs `eslint` 9 as a peer, and the `@typescript-eslint` plugin registered by the
consumer's own config, for example through
[`typescript-eslint`](https://typescript-eslint.io/getting-started/) or a framework config
that includes it. Each config turns on `@typescript-eslint/no-extraneous-class` without
registering that plugin, because one namespace registered with two different plugin objects
is an error. Without it, ESLint stops with exit code 2 and reports that it could not find
the plugin `@typescript-eslint`.

Four rules read types: `no-floating-promises`, `prefer-nullish-coalescing`,
`prefer-optional-chain` and `switch-exhaustiveness-check`. The consumer's parser needs type information for every file
the config reaches, for example through the project service:

```js
{
  languageOptions: {
    parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
  },
}
```

Without it, ESLint stops with `You have used a rule which requires type information` and
names the rule. See [typed linting](https://typescript-eslint.io/getting-started/typed-linting/).

The sources are plain JavaScript modules with JSDoc types, so nothing is built on install.

## Configs

The default export is the plugin. Its configs are arrays of flat config objects, spread into
the consumer's config. A project uses the one config for its kind. Each of them registers
the `@kai-tw` plugin and turns on the rules above at their level, and none names `files` for
those rules, so they apply to every file the consumer lints.

They also set `linterOptions.noInlineConfig`, so ESLint ignores every inline config comment:
`eslint-disable`, `/* eslint rule: … */` and `/* global … */`. ESLint warns about each one.
That is what lets `@kai-tw/no-lint-suppression` see a comment that names no rule; ESLint
would otherwise apply it to that rule as well and hide the report.

| Config | For |
|---|---|
| `configs.next` | A Next.js app |
| `configs.api` | An API project |
| `configs.browser` | A browser project |

`configs.api` and `configs.browser` hold only those rules for now, and the one difference
is that `configs.browser` tells `@kai-tw/no-global-variable` not to check writes to the
global object: a browser page meets its host through globals, such as a WebView bridge or an
analytics queue. `configs.next` lets a write to `window` through for the same reason, such as
the `window.dataLayer` of an analytics tag, and still reports one to `globalThis` or `global`,
which reach the server too.

```js
// eslint.config.mjs
import tseslint from 'typescript-eslint';
import kaiTw from '@kai-tw/eslint-config';

export default [
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  ...kaiTw.configs.api,
];
```

### Test files

Each config ends with one object for test files, `@kai-tw/<config>/tests`, that applies to
`**/test/**`, `**/tests/**` and `**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}`. A test
file keeps small helpers beside the tests that use them, and the runner collects the promise
of `test()`, so there:

- `@kai-tw/no-top-level-function` is off;
- `@typescript-eslint/no-floating-promises` lets `test`, `describe`, `it` and `suite` of
  `node:test` go unawaited, and reports every other floating promise as before.

A consumer needs no object of its own for this. One that sets these two rules for the same
files must state the options of `no-floating-promises` whole, as ESLint takes them from the
last object that matches.

### `configs.next`

On top of those rules, it gives `@kai-tw/no-top-level-function` the exemptions that
Next.js file conventions and React function components need. ESLint takes a rule's options
whole from the last object that matches a file, so each object states both options:

| Files | `allowExports` | `allowComponents` |
|---|---|---|
| `**/*.{tsx,jsx}` | none | `true` |
| `**/app/**/{page,layout}.{tsx,jsx,ts,js}` | `default`, `generateMetadata`, `generateStaticParams` | `true` |
| `**/app/**/route.{ts,js}` | `GET`, `POST`, `generateStaticParams` | `false` |
| `**/app/**/{robots,sitemap}.{ts,js}` | `default` | `false` |
| `**/app/**/opengraph-image.{tsx,jsx,ts,js}` | `default` | `true` |

Any other top-level function in these files is still reported. A function kept by one of
these exemptions is still written by `@kai-tw/prefer-function-declaration`, so a component is
`export function PriceTag() {}`.

```js
// eslint.config.mjs
import tseslint from 'typescript-eslint';
import kaiTw from '@kai-tw/eslint-config';

export default [
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  ...kaiTw.configs.next,
  {
    files: ['src/lib/db.ts'],
    rules: { '@kai-tw/no-global-variable': 'off' },
  },
];
```

An object placed after the package's configs, like the one above, changes a rule for the
files it names.

## Naming

`@typescript-eslint/naming-convention` starts from its default options, changed where they
clash with the rules above or with names that cannot be camelCase. Every config uses these
options; a leading or trailing underscore is allowed on a variable, a function and any name
not listed.

| Names | Formats |
|---|---|
| Anything not listed | camelCase |
| Variable | camelCase, UPPER_CASE |
| Function | camelCase, PascalCase: a React function component, a route handler `GET` |
| Async function, async method, and a property or variable that holds an async function | the formats of its kind, and the suffix `Async`: `loadAsync`, not `load` |
| Class, interface, type alias, type parameter | PascalCase, not ending in `Manager`, `Helper`, `Util` or `Utils`: `TaskManagerPage` passes, `SessionManager` does not |
| Enum member | PascalCase, because `prefer-enum` asks for enums |
| Import | camelCase, PascalCase |
| A name that needs quotes, such as `'Content-Type'` | not checked |

The suffix is asked of what the `async` keyword marks: `async function`, `async` methods and
generators, and an async arrow function or function expression bound to a name. It is not
asked of an anonymous callback such as `items.map(async (item) => …)`, nor of a function that
returns a promise without being `async`, and it is checked after a leading or trailing
underscore, so `_loadAsync_` passes. `Async` is written in that case: `loadasync` is reported.

`configs.next` asks no suffix of a function that Next names, so that it can keep its name:
a function in PascalCase, which is a component or a route handler (`async function GET()`,
`export default async function Page()`), and the exports `generateMetadata` and
`generateStaticParams`. Every other async function in a Next project, a helper in a page
included, ends in `Async`. `configs.api` and `configs.browser` have no such exemption.

## Versions

Each release is an annotated tag `vX.Y.Z` on `main`, on the commit that sets the same
`version` in `package.json`. A change to what a rule reports is a new version. Pin the tag,
as in the install line above.

## Releasing

A release is a pull request that raises `version` in `package.json`. Once it merges to
`main`, the `release-tag` workflow runs lint and the type check and creates the tag
`v<version>` on that commit. It never moves an existing tag, and it refuses a version at or
below the newest tag.

## Development

```sh
npm ci
npm test
npm run typecheck
npm run lint
```

The repository lints itself with `configs.api`. `tsconfig.lint.json` gives the rules that read
types their type information for `src`, `tests` and `eslint.config.js`.

## License

[MIT](LICENSE)
