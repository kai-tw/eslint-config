# `@kai-tw/no-multi-document-jsdoc`

Disallows a Markdown heading of level two or deeper, `##`, in a JSDoc comment. An author
reaches for a heading to start a second section, so the comment holds more than one
document. Each section belongs on the declaration it is about: the class keeps its contract,
a method its behaviour, a field its reason. It grew from `avoid_multi_document_dartdoc` in
`dart_lints`.

Enabled as a warning by `configs.next`, `configs.api` and `configs.browser`. It has no
options.

## What it reports

A `/** … */` comment with a line that starts with `##` or more, after the leading `*`.

```ts
/**
 * Lights the lantern.
 *
 * ## Retry policy
 * Retries three times.
 */
export class Lantern {}
```

## What it does not report

- A level-one heading, `# Title`.
- `##` inside a line, as in `##private`.
- A block comment that is not JSDoc, `/* … */`, and a line comment.

## No fix

The rule has no fix and no suggestion. Which declaration each section belongs to is for the
author to say.
