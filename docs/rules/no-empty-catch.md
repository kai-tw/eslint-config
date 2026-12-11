# `@kai-tw/no-empty-catch`

Disallows a `catch` block that swallows an error and says nothing about why. An empty
`catch` hides a failure from the reader and from the program, so the code that follows goes
on as if nothing had happened. It is the JavaScript form of `empty_catches` in the Dart
linter, and it allows the same two ways of saying that the error is ignored on purpose.

Enabled as an error by `configs.next`, `configs.api` and `configs.browser`. It has no
options. The configs set the core `no-empty` rule to `allowEmptyCatch`, so that it checks
every other empty block and leaves the `catch` to this rule.

## What it reports

A `catch` clause whose block holds no statement and no comment, unless its parameter starts
with an underscore. It reports `catch {}` with no parameter as well.

```ts
try {
  lantern.light();
} catch (error) {}

try {
  lantern.light();
} catch {}
```

## What it does not report

- A `catch` with a comment in its block, which gives the reason for ignoring the error.
- A `catch` whose parameter is named with a leading underscore, such as `_` or `_error`,
  which says that the error is skipped on purpose.
- A `catch` with a statement in it, whatever the statement does.

```ts
try {
  lantern.light();
} catch (error) {
  // The lantern may already be lit.
}

try {
  lantern.light();
} catch (_error) {}
```

## No fix

The rule has no fix and no suggestion. What to do with the error, or why it is safe to
ignore, is for the author to say.
