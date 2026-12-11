# `@kai-tw/no-global-variable`

Disallows state that lives outside any class and is shared by everything that can reach it:
a `let` or `var` at the top level of a module, and a property that a program adds to the
global object. State belongs in a class that callers create with `new`, so each owner holds
its own copy and the code that uses it receives it through the constructor.

Enabled as an error by `configs.next`, `configs.api` and `configs.browser`. It has no
options.

## What it reports

- A `let` or `var` that is a statement of the module itself, exported or not. One report for
  each declarator, so `let first = 1, second = 2` is two.
- An assignment to a property of `globalThis`, `global`, `window` or `self`, with `=`, with
  a compound operator such as `+=` or `??=`, and an increment or decrement.
- `Object.assign`, `Object.defineProperty` and `Object.defineProperties` called with one of
  those four as the target.

A global object is also seen through `as`, `satisfies`, `!` and a type assertion, so
`(globalThis as any).prisma = client` is reported.

```ts
let count = 0;

export let cache: Map<string, number> | undefined;

globalThis.count = 1;

window['total'] = 2;

Object.assign(globalThis, { count: 1 });
```

## What it does not report

- A top-level `const`, which cannot be bound again: `export const MAX_ITEMS = 50`.
- A `let` or `var` inside a function, a method, a block or a `for` statement, and an ambient
  `declare let`.
- A read of a global, and a call of its methods: `window.scrollTo(0, 0)`.
- A property that the platform defines and a program is meant to set: `window.location = url`
  and an event handler, a name of `on` and lowercase letters, such as `window.onload = start`.
- A write further down the chain, which changes an object and not the global object:
  `window.location.href = url`.
- A name that a variable of the program hides, such as a parameter called `window`.

```ts
export const MAX_ITEMS = 50;

export class Lantern {
  private count = 0;

  total(): number {
    this.count += 1;
    return this.count;
  }
}
```

## Limits

The rule reads syntax, so it cannot follow a global object once it has another name.
`const shared = globalThis; shared.count = 1` and the cache idiom
`const holder = globalThis as unknown as { prisma?: Client }; holder.prisma = client` are not
reported. It does not report a `const` that holds a mutable object either:
`const cache = new Map()` is shared state that no top-level `let` declares.

## A global kept on purpose

Some code keeps a global on purpose, such as a database client that a dev server reuses
across reloads: `globalThis.prisma = client`. Switch the rule off for that file with an
object placed after the package's configs:

```js
{
  files: ['src/lib/db.ts'],
  rules: { '@kai-tw/no-global-variable': 'off' },
}
```

## No fix

The rule has no fix and no suggestion. Moving state into a class decides what the class is,
who creates it and who receives it, and no rewrite of one file can decide that.
