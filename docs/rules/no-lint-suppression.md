# `@kai-tw/no-lint-suppression`

Disallows the comments that switch an ESLint rule off. Every other rule catches a mistake;
this one catches the way around them. A suppression hides what a rule found, in one comment
that a diff does not make stand out. It is the ESLint form of `avoid_lint_suppression` in the
`dart_lints` package.

Enabled as an error by `configs.next`, `configs.api` and `configs.browser`. It has no
options.

## What it reports

A comment, line or block, that starts with `eslint-disable`, `eslint-disable-line` or
`eslint-disable-next-line`, with rule names or without, and with or without a reason after
`--`.

```ts
// eslint-disable-next-line no-console
console.log(total);

const spare = load(); // eslint-disable-line prefer-const

/* eslint-disable no-console -- the CLI prints here */
```

## What it does not report

- `eslint-enable`, which only ends a suppression.
- A comment that sets a rule or declares a global: `/* eslint no-console: "error" */`,
  `/* global lantern */`. With `noInlineConfig` set, ESLint ignores these and warns.
- `@ts-ignore` and `@ts-nocheck`, which `@typescript-eslint/ban-ts-comment` reports.
- A comment that only mentions a directive in its text, and a string that holds one.

## Suggestion

Each report has the suggestion "Remove the comment", so that the rule it hid reports again.
It removes the lines the comment fills when it has them to itself, and otherwise the comment
with the blanks that set it apart from the code.

## A suppression that names no rule

ESLint applies `/* eslint-disable */` and `// eslint-disable-line` to every rule, and this
one is a rule. A report of it on such a comment is thrown away with the rest, so on its own
the rule reports a comment that names a rule and cannot report one that names none.

The configs of this package close that gap with `linterOptions: { noInlineConfig: true }`.
ESLint then ignores every inline config comment, so nothing hides the report, and it warns
about each comment it ignores: "'// eslint-disable-next-line' has no effect because you have
'noInlineConfig' setting in your config". The comments `/* eslint rule: … */` and
`/* global … */` are ignored too, and warned about in the same way.

A project that uses the rule without these configs sets `noInlineConfig` itself to get the
same.

## No exceptions

The rule has no option that allows a suppression. A project that needs one for the files of
a kind turns the rule off for those files in its config, with a comment that says why. That
puts the exception in one place that a review sees.

```js
{
  // The generated client breaks `no-console` by design.
  files: ['src/generated/**'],
  rules: { '@kai-tw/no-lint-suppression': 'off' },
}
```
