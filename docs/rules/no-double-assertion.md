# `@kai-tw/no-double-assertion`

Disallows a type assertion through `unknown` or `any`: `value as unknown as Lantern`. The
first assertion widens the value to a type that anything may be asserted from, so the second
one is never checked, and the compiler stops checking the value. The type is fixed at its
source, or the value is parsed, and a value of a wrong type no longer reaches a place that
trusts it.

Enabled as an error by `configs.next`, `configs.api` and `configs.browser`. It has no
options.

## What it reports

An assertion whose operand is itself an assertion to `unknown` or `any`, in the `as` form and
in the angle-bracket form.

```ts
const lantern = value as unknown as Lantern;

const other = value as any as Lantern;

const third = <Lantern>(<unknown>value);
```

## What it does not report

- A single assertion, also one to `unknown` or `any`: `value as unknown`.
- Two assertions through a named type, `value as Lamp as Lantern`, which the compiler checks.
- `as const`, `satisfies` and a non-null assertion.

```ts
const lantern = value as Lantern;

const bridge = value as unknown;
```

## The cache idiom

`const holder = globalThis as unknown as { prisma?: Client }` is reported too. Give the
global object a type in a `declare global` block, or switch the rule off for the file that
keeps it, with an object placed after the package's configs.

## No fix

The rule has no fix and no suggestion. Which type is right, and where it comes from, is for
the author to say.
