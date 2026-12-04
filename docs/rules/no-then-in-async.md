# `@kai-tw/no-then-in-async`

Disallows `.then()` inside an `async` function. There `await` says the same with the rest
of the function waiting for the result, and with a `try`/`catch` around it that sees the
error. A `.then()` leaves both out. It is the JavaScript form of `avoid_then_in_async` in the
`dart_lints` package.

Enabled as an error by `configs.next`, `configs.api` and `configs.browser`. It has no
options.

## What it reports

A call of `.then`, also as `?.then` and `['then']`, in the body of an `async` function, a
method or an arrow function.

```ts
async function load() {
  fetchData().then((data) => process(data));
}

class Lantern {
  async light() {
    return warm().then(burn);
  }
}
```

## What it does not report

- A `.then()` in a function that is not `async`, and at the top level of a module.
- A `.then()` in a function inside an `async` one, when that function is not `async` itself:
  `await` cannot be used there.
- A `.then()` in a class static block.
- `.catch()` and `.finally()`, and a read of `.then` that is not a call.

```ts
async function load() {
  const data = await fetchData();
  process(data);
}

function loadLater() {
  return fetchData().then(process);
}
```

The rule reads syntax, not types, so any object with a method named `then` is reported.

## No fix

The rule has no fix and no suggestion. `fetchData().then(process)` as a statement does not
make the function wait, and `await fetchData()` does, so a rewrite changes when the rest of
the function runs. It also moves the callback's parameter into the scope of the function.
