# `@kai-tw/require-question-getter`

Ties a yes-or-no question to its name, in both directions. A getter that answers with a
boolean starts its name with a question word, and a name that starts with a question word
belongs to a getter that answers with a boolean. It is the TypeScript form of
`bool_getter_naming` in the `dart_lints` package.

Enabled as a warning by `configs.next`, `configs.api` and `configs.browser`.

## What it reports

- A getter that returns a boolean and whose name does not start with a question word:
  `get aborted(): boolean`.
- A getter named as a question that returns something else: `get isCount(): number`.
- A method named as a question that takes no parameters: `isReady(): boolean`. It has
  nothing to compute from but `this`, so it should be a getter.

```ts
class Lantern {
  get lit(): boolean {
    return true;
  }

  get isCount(): number {
    return 1;
  }

  hasOil(): boolean {
    return true;
  }

  isAvailable(): Promise<boolean> {
    return Promise.resolve(true);
  }
}
```

The question words are `is`, `can`, `has` and `was`, and a name starts with one when a
capital letter follows it: `isEmpty`, `canPop`, `hasError` and `wasSent` do, `issued`,
`cancelled` and a bare `has` do not. A leading `_`, `#` or `$` is not part of the name.

"Boolean" is `boolean`, `true`, `false` or `Promise<boolean>`, and `null` or `undefined` may
join the union in either place: an async yes-or-no is still a yes-or-no, and `null` is the
answer "unknown". `boolean[]`, `Promise<number>` and `boolean | number` are not boolean.

A getter or method in a class, in an interface or type literal, or in an object literal is
checked, `static` and `abstract` ones too.

## What it does not report

- A method that takes parameters or type parameters (`isAtLeast(other: number)`,
  `isA<T>()`), since a getter can have neither.
- A generator, and a method that returns a type predicate (`isLantern(): this is Lantern`),
  since neither can be a getter.
- A property, a function in a variable and a function in an object property
  (`isReady = () => true`): a `boolean` property is a getter from the outside.
- A top-level function and a function inside another function: a function cannot be a
  getter outside a class or an object.
- A member marked `override`, whose name was chosen where it is declared.
- A getter without a return type, which the rule cannot classify; a setter; a constructor.
- A computed key (`get [key]()`) and a string key (`get 'ready'()`).

```ts
class Lantern extends Base {
  get isLit(): boolean {
    return true;
  }

  get isEmpty(): Promise<boolean> {
    return Promise.resolve(true);
  }

  isAtLeast(other: number): boolean {
    return true;
  }

  readonly enabled: boolean = true;

  override get wantKeepAlive(): boolean {
    return true;
  }
}
```

## Suggestion

A method named as a question that takes nothing gets the suggestion "Make it a getter",
which writes `get` before its name. It is a suggestion and not a fix, because every caller
has to change from `isReady()` to `isReady`, and the rule sees one file. There is no
suggestion for an `async` method or an optional one, which a getter cannot be.

The other two reports have no suggestion. Renaming `aborted` to `isAborted` has to rename
every use of it, and a getter named as a question that returns a number has to be renamed or
retyped by someone who knows which of the two is wrong.

## Options

```json
{ "prefixes": ["is", "can", "has", "was", "should"] }
```

### `prefixes`

The words a boolean getter's name may start with. It replaces the default list
`["is", "can", "has", "was"]`, so name the default words again to keep them.
