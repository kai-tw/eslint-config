# `@kai-tw/no-high-complexity`

ESLint's [`complexity`](https://eslint.org/docs/latest/rules/complexity) under a second name,
with the same options and the same reports. A config gives a rule one severity, and a
function's complexity has two lines: past the lower one it is worth a look in review, past the
higher one the run fails. So the configs turn `complexity` on as a warning with `max` 15, and
this rule on as an error with `max` 25. It is the error line of
`avoid_high_cyclomatic_complexity` in the `dart_lints` package.

Enabled as an error, with `max` 25, by `configs.next`, `configs.api` and `configs.browser`.

## What it reports

A function with more than `max` paths through it. A function past 25 is reported twice: as a
warning by `complexity` and as an error by this rule.

## What it does not report

A function at or below `max`. Between 16 and 25 only `complexity` reports it, as a warning.
