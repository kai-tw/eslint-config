/** @import { Rule } from 'eslint' */
import { builtinRules } from 'eslint/use-at-your-own-risk';

// ESLint's `complexity`, under a second name. A config gives a rule one severity, and the
// complexity of a function has two lines: past the lower one it is worth a look in review,
// past the higher one the run fails. So `complexity` is the warning and this is the error.
const complexity = builtinRules.get('complexity');
if (complexity === undefined) {
  throw new TypeError('ESLint no longer exports its rule `complexity`');
}

/** @type {Rule.RuleModule} */
export default {
  ...complexity,
  meta: {
    ...complexity.meta,
    docs: {
      ...complexity.meta?.docs,
      description: 'Enforce a maximum cyclomatic complexity, as an error beside `complexity`',
      url: 'https://github.com/kai-tw/eslint-config/blob/main/docs/rules/no-high-complexity.md',
    },
  },
};
