# `@kai-tw/require-error-suffix`

Names an error class as one, in both directions. A class that extends an error class ends its
name in `Error`, and a class whose name ends in `Error` extends an error class. A reader then
knows from a name what `catch` will hand them. It is the JavaScript form of the `Error` half
of `failure_type_naming` in the `dart_lints` package.

Enabled as a warning by `configs.next`, `configs.api` and `configs.browser`. It has no
options.

## What it reports

- A class that extends an error class and does not end in `Error`: `class LanternOut extends Error`.
- A class that ends in `Error` and does not extend an error class: `class LanternError {}`.

```ts
class LanternOut extends Error {}

class LanternError {}

class SpoolError extends Array {}
```

An error class is:

- `Error`, and the built-in `AggregateError`, `DOMException`, `EvalError`, `RangeError`,
  `ReferenceError`, `SyntaxError`, `TypeError` and `URIError`;
- a class of the same file that extends an error class, however many classes apart;
- a class from elsewhere, imported or read from a namespace, whose name ends in `Error`. The
  rule asks the same of that class in its own file, so its name settles it.

## What it does not report

- A class whose superclass is from elsewhere and whose name does not end in `Error`: the file
  does not say whether it is an error class. `class Lantern extends Base` and
  `class LanternError extends Base` are both left alone when `Base` is imported.
- A class that extends the result of a call, such as a mixin.
- An anonymous class: `export default class extends Error {}`.
- A class that extends something that is not an error and has no suffix.

```ts
class LanternError extends Error {}

class DarkError extends LanternError {}

class Lantern extends EventTarget {}
```

## Suggestion

A class declaration that extends an error class gets the suggestion "Rename" to its name with
`Error` at the end, and `LanternException` becomes `LanternError`. The rename covers the
declaration and every use of it in the file, in types too, and keeps the key of a shorthand
property: `{ LanternOut }` becomes `{ LanternOut: LanternOutError }`.

It is a suggestion and not a fix, because the name of a class can be read at run time, in
`constructor.name`, in stack traces and in logs. It is offered only when it cannot break the
code:

- not for an exported class, which other files import by its name;
- not when the new name is declared in the file, or read there from the global scope;
- not for a class expression.

A class named as an error that is not one has no suggestion: whether it should extend
`Error` or lose its suffix is for the author to say.
