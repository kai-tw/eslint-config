# `@kai-tw/no-empty-catch`

Disallows a `catch` that drops the error. An empty `catch` hides a failure from the reader
and from the program, and so does a `catch` that answers with a default and never looks at
what went wrong. The error is rethrown, logged, or passed on as a `cause`. It grew from
`empty_catches` in the Dart linter and takes its two ways of saying that an error is ignored
on purpose.

Enabled as an error by `configs.next`, `configs.api` and `configs.browser`. It has no
options. The configs set the core `no-empty` rule to `allowEmptyCatch`, so that it checks
every other empty block and leaves the `catch` to this rule.

## What it reports

- A `catch` clause that never uses its parameter, or that has no parameter. The block may be
  empty or hold statements: `catch (error) { return null; }` drops the error.
- A `.catch()` handler, a function written in the call, that never uses its first parameter:
  `.catch(() => {})` and `.catch((error) => null)`.

Using the parameter is any read of it, in any form: `report(error)`, `throw error`,
`{ cause: error }`, `error.message`, `error instanceof OutError`. A destructured parameter is
used when any of its names is read. A `throw new LanternError()` that leaves the error out
drops it too.

```ts
try {
  lantern.light();
} catch (error) {}

try {
  return lantern.light();
} catch {
  return null;
}

load().catch(() => {});
```

## What it does not report

- A `catch` or a handler that uses the error.
- A parameter named with a leading underscore, such as `_` or `_error`, which says that the
  error is skipped on purpose. The block may do anything else.
- An empty block with a comment in it, which gives the reason for ignoring the error.
- A `.catch()` that is given a function by name, `.catch(report)`, and a `.then()` with two
  handlers. The rule reads only a function written in the call.

```ts
try {
  lantern.light();
} catch (error) {
  report(error);
}

try {
  return lantern.light();
} catch (_error) {
  return null;
}

try {
  lantern.light();
} catch {
  // The lantern may already be lit.
}

load().catch((error) => report(error));
```

## No fix

The rule has no fix and no suggestion. What to do with the error, or why it is safe to
ignore, is for the author to say.
