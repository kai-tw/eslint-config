# `@kai-tw/require-listener-name`

Names a function that is registered as a listener after the event it handles: `onScroll`, not
`handleScroll` or `scroll`. A listener is read at the call that registers it, and again at
the call that removes it, so its name says what it is. It is the JavaScript form of
`listener_naming` in the `dart_lints` package.

Enabled as a warning by `configs.next`, `configs.api` and `configs.browser`.

## What it reports

A function of the file that is passed to a call that registers a listener, when its name does
not start with `on` and a capital. The calls are `on`, `off`, `once` and `subscribe`, and every
method named `add…Listener` or `remove…Listener`, `addEventListener` among them. The function is:

- a function declaration;
- a variable that holds an arrow function or a function expression;
- a method of the class around the call, or a field that holds a function, read as
  `this.name` or `this.name.bind(this)`.

```ts
function scroll() {}
window.addEventListener('scroll', scroll);

const handleData = () => {};
stream.on('data', handleData);

class Lantern {
  private handleResize(): void {}

  start(): void {
    window.addEventListener('resize', this.handleResize);
  }
}
```

A function that is passed to several calls is reported once, at its declaration.

A name starts with the prefix when a capital follows it: `onScroll`, `_onScroll` and
`$onScroll` do, `scroll`, `onscroll` and a bare `on` do not.

## What it does not report

- A closure: `window.addEventListener('scroll', () => {})`.
- A parameter, an import, and a name that nothing in the file declares: the rule only names
  what the file declares.
- A member that the class does not declare, and a member of another object:
  `this.owner.scroll`.
- A function passed to a call that registers nothing: `run(scroll)`, `server.listen(ready)`.
- JSX props: `onClick={handleClick}` is an attribute and not a call.

```ts
function onScroll() {}
window.addEventListener('scroll', onScroll);
```

## Suggestion

Each report suggests the name that the rule asks for: `handleScroll` and `scroll` become
`onScroll`, and `_scroll` becomes `_onScroll`. The suggestion renames the function and every
use of it in the file. It is offered when it cannot break the code:

- for a function or a variable that is not exported, when the new name is not declared or
  read in the file;
- for a method or field that only its class can reach, a `#private` one or one marked
  `private`, when the class has no member of the new name. It is renamed in the class and in
  every `this.name` read in it.

There is none for an exported function, for a public method, which a subclass or another file
can call, or for a name that is only the prefix.

## Options

```json
{ "prefix": "handle" }
```

### `prefix`

The word a listener's name starts with, `on` when it is left out. A project that names its
listeners `handleScroll` sets `"handle"`.
