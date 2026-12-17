# `@kai-tw/prefer-function-declaration`

Requires a named function to be declared with `function`, and not bound to a variable.
`async` follows the same way: `async function Name() {}`. An anonymous function is a
different case, and `@kai-tw/prefer-arrow-function` asks for an arrow function there.

Enabled as a warning by `configs.next`, `configs.api` and `configs.browser`. It has no
options.

## What it reports

A `const`, `let` or `var` bound to an arrow function or a function expression, including one
wrapped in `as` or `satisfies`, and including a variable that has a type annotation.

```ts
const total = () => 1;

export const load = async () => fetchTotal();

const parse = function (text: string) {
  return text;
};

const handler: Handler = (request) => respond(request);
```

## What it does not report

- A `function` declaration, `async` or not, exported or not.
- An arrow function that is not bound to a variable: a callback, an object property value, a
  class field value, `export default () => 1`.
- The result of a call, even when a function is passed into it:
  `const task = wrapTask(() => 1)`.
- A method, a getter or a setter, in a class or in an object.
- An anonymous `function` expression that is not bound to a variable.

```ts
export function total(): number {
  return 1;
}

export async function load(): Promise<number> {
  return fetchTotal();
}

const tools = { run: () => 1 };

[1, 2].map((n) => n * 2);
```

## Fix

`eslint --fix` replaces the variable with a function declaration. It keeps `export`,
`async`, a generator's `*`, the type parameters, the parameters and the return type. An
arrow function with an expression body gets a block with a `return`.

```ts
export const add = async <T>(a: T, b: T): Promise<T[]> => [a, b];
```

```ts
export async function add<T>(a: T, b: T): Promise<T[]> { return [a, b]; }
```

The rule reports and leaves the code alone when the declaration would not do the same:

- the statement declares more than one variable;
- the variable has a type annotation, which a declaration cannot carry: `const handler: Handler`;
- the function is wrapped in `as` or `satisfies`;
- the function is a named function expression, which sees its own name inside;
- the variable is assigned again;
- an arrow function reads `this`, `arguments`, `new.target` or `super` of the function around
  it, which a declaration would bind to itself;
- the declaration is not a statement of its own, as in the head of a `for`.

For the type annotation, give the parameters and the return value their own types:

```ts
function handle(request: Request): Response {
  return new Response();
}
```

## With `no-top-level-function`

This rule covers every function in a file, and `@kai-tw/no-top-level-function` covers the
top level. Where a file keeps a top-level function through `allowExports` or
`allowComponents`, this rule still decides how it is written, so a component is
`export function PriceTag() {}` and not `export const PriceTag = () => {}`. A top-level
`const total = () => 1` is reported by both rules.
