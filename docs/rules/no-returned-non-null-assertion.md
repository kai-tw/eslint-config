# `@kai-tw/no-returned-non-null-assertion`

Disallows returning a value with a non-null assertion: `return lantern.wick!`. The `!` claims
the value is there without checking, and when the claim is wrong the caller gets a
`TypeError` far from the line that made it. It grew from `avoid_production_null_assertion` in
`dart_lints`.

Enabled as an error by `configs.next`, `configs.api` and `configs.browser`. It has no
options.

## What it reports

A `return` whose value is a non-null assertion, and an arrow function whose expression body
is one.

```ts
function findWick(): Wick {
  return lantern.wick!;
}

const readWick = (): Wick => lantern.wick!;
```

## What it does not report

- A `!` anywhere else: in a variable, an argument, or inside the returned expression, as
  `return lantern.wick!.length`.
- A value read into a `const` and checked before it is returned.

```ts
function findWick(): Wick {
  const wick = lantern.wick;
  if (wick === undefined) {
    throw new MissingWickError();
  }
  return wick;
}
```

## No fix

The rule has no fix and no suggestion. Whether a missing value has a fallback or breaks a
contract is for the author to say.
