# `@kai-tw/prefer-arrow-function`

Requires an anonymous function to be written as an arrow function: `() => {}`, or
`async () => {}` for an `async` one. A named function is a different case, and
`@kai-tw/prefer-function-declaration` asks for a `function` declaration there.

Enabled as a warning by `configs.next`, `configs.api` and `configs.browser`. It has no
options.

## What it reports

An anonymous `function` expression that an arrow function can replace.

```ts
[1, 2].map(function (n) {
  return n * 2;
});

run(async function () {
  await warm();
});

const tools = { run: function () { return 1; } };
```

## What it does not report

- A `function` declaration, and an arrow function.
- A `function` expression bound to a variable: `const total = function () {}`. That is a
  named function, and `prefer-function-declaration` reports it.
- A method, a getter or a setter, in a class or in an object.
- A named function expression: `run(function tick() {})`.
- A `function` expression that an arrow function cannot replace: one that reads `this`,
  `arguments` or `new.target`, one that has a `this` parameter, and a generator.

```ts
[1, 2].map((n) => n * 2);

run(function () {
  return this.size;
});
```

## Fix

`eslint --fix` turns the `function` expression into an arrow function with the same
parameters, comments among them, type parameters, return type and body.

```ts
run(async function (/* count */ n = 1): Promise<number> { return n; });
```

```ts
run(async (/* count */ n = 1): Promise<number> => { return n; });
```

The rule reports and leaves the code alone when an arrow function would not stand there:

- the function is an operand without parentheses of its own, as in `flag || function () {}`,
  where an arrow function is a syntax error;
- the function is constructed, as in `new (function () {})()`;
- the function has type parameters and the file is `.tsx`, where `<T>(a: T) => a` reads as JSX.
