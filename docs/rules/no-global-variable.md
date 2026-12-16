# `@kai-tw/no-global-variable`

Disallows state that lives outside any class and is shared by everything that can reach it:
a `let` or `var` at the top level of a module, and a property that a program adds to the
global object. State belongs in a class that callers create with `new`, so each owner holds
its own copy and the code that uses it receives it through the constructor.

Enabled as an error by `configs.next`, `configs.api` and `configs.browser`. `configs.browser`
sets `globalObjectWrites` to `false`, so it checks the module-level `let` and `var` only.
`configs.next` sets `allowedGlobalObjects` to `["window"]`, so it reports no write to `window`.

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

## Options

The options may be left out. Left out, the rule reports both forms.

```json
{ "globalObjectWrites": false, "allowedGlobalObjects": ["window"] }
```

### `globalObjectWrites`

When `false`, a write to a property of the global object is not reported, and a module-level
`let` or `var` still is. `configs.browser` sets it, because a browser page meets its host
through globals that it must write: a WebView bridge such as `window.communicationService`,
an analytics queue, a debug token like `FIREBASE_APPCHECK_DEBUG_TOKEN`, a patch of a built-in
like `window.requestAnimationFrame`. Each of these is a contract with something outside the
program, and not a state that the program keeps by accident.

### `allowedGlobalObjects`

The names of the global object, from `globalThis`, `global`, `window` and `self`, whose writes
are not reported; a write through any other name still is. `configs.next` sets `["window"]`.
`window` exists only in the browser, where a third-party script reads what the page writes
to it: the queue `window.dataLayer` of an analytics tag, or a flag such as
`window['ga-disable-ID']`. Code in a Next app can also run on the server, where a write through
`globalThis` or `global` is state shared by every request, so those are still reported.

```ts
window.dataLayer = window.dataLayer ?? [];
```

When several config objects set this rule for one file, ESLint takes the options of the last
one and drops the others. An object that turns the rule on again for a narrower set of files
must therefore state the option too.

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
