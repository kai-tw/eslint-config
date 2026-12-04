# `@kai-tw/no-throw-generic-error`

Disallows throwing the generic `Error`. A caller that catches an error asks what went wrong,
and `Error` only says that something did. An error class named for the failure, such as
`LanternOutError`, answers that, and a caller can tell it from the others with `instanceof`.
It is the JavaScript form of `avoid_throwing_generic_exception` in the `dart_lints` package.

Enabled as an error by `configs.next`, `configs.api` and `configs.browser`. It has no
options.

## What it reports

A `throw` of `new Error(…)` or `Error(…)`, with any arguments.

```ts
throw new Error('lantern is out');

throw Error('lantern is out');

throw new Error('lantern is out', { cause });
```

## What it does not report

- An error class of the domain, and a built-in that names a kind of failure: `TypeError`,
  `RangeError` and the others.
- A rethrown error: `throw error`.
- An `Error` that is built apart and thrown by its variable, and one that is not thrown:
  `reject(new Error('out'))`. The rule reads the `throw` statement and nothing else.
- An `Error` that belongs to a namespace: `throw new errors.Error('out')`.

```ts
throw new LanternOutError('lantern is out');

throw new TypeError('wick must be a number');
```

## No fix

The rule has no fix and no suggestion. Which class names the failure, and where it lives, is
a design choice that the rule cannot make. `@kai-tw/require-error-suffix` asks that the class
you write ends in `Error`.
