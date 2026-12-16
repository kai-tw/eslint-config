# `@kai-tw/no-empty-catch`

Disallows a `catch` that does nothing with the error: an empty block, or one that only gives
back `undefined`. Such a catch hides a failure from the reader and from the program. A catch
that logs the error, rethrows it, or answers with a value the caller can act on is doing
something, and passes. It grew from `avoid_empty_catch` in `dart_lints`.

Enabled as an error by `configs.next`, `configs.api` and `configs.browser`. It has no
options. The configs set the core `no-empty` rule to `allowEmptyCatch`, so that it checks
every other empty block and leaves the `catch` to this rule.

## What it reports

- A `catch` clause whose block is empty, with or without a comment or a parameter named
  with a leading `_`.
- A `catch` clause whose block is one `return` that gives back nothing, `undefined` or
  `void …`.
- A `.catch()` handler, a function written in the call, of the same shapes, and an arrow
  function whose body is `undefined` or `void …`.

```ts
try {
  lantern.light();
} catch {
  // The lantern may already be lit.
}

try {
  lantern.light();
} catch (_error) {
  return;
}

load().catch((_error) => undefined);
```

## What it does not report

- A `catch` or a handler that does anything else: logs, rethrows, retries, or returns a
  value, `null` included. It need not read the error.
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
} catch {
  return null;
}

load().catch((error) => report(error));
```

## No fix

The rule has no fix and no suggestion. What to do with the error is for the author to say.
