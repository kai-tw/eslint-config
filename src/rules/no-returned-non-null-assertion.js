/** @import { TSESLint, TSESTree } from '@typescript-eslint/utils' */

/** @typedef {'returnedNonNull'} NoReturnedNonNullAssertionMessageId */

class ReturnedNonNullReporter {
  /** @param {Readonly<TSESLint.RuleContext<NoReturnedNonNullAssertionMessageId, []>>} context */
  constructor(context) {
    this.context = context;
  }

  /** @param {TSESTree.Node | null} returned what a `return` or an arrow function's expression body gives back */
  reportReturned(returned) {
    if (returned?.type === 'TSNonNullExpression') {
      this.context.report({ node: returned, messageId: 'returnedNonNull' });
    }
  }
}

/** @type {TSESLint.RuleModule<NoReturnedNonNullAssertionMessageId, []>} */
export default {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow returning a value with a non-null assertion, as `return value!`',
      url: 'https://github.com/kai-tw/eslint-config/blob/main/docs/rules/no-returned-non-null-assertion.md',
    },
    schema: [],
    messages: {
      returnedNonNull:
        'Do not return a value with `!`. It claims the value is there without checking. Read it into a `const` and test it: return a fallback, or throw an error of the domain when its absence breaks a contract.',
    },
  },
  create(context) {
    const reporter = new ReturnedNonNullReporter(context);
    return {
      ReturnStatement: (node) => reporter.reportReturned(node.argument),
      ArrowFunctionExpression: (node) => reporter.reportReturned(node.expression ? node.body : null),
    };
  },
};
