/** @import { TSESLint, TSESTree } from '@typescript-eslint/utils' */

/** @typedef {'genericError'} NoThrowGenericErrorMessageId */

class GenericErrorReporter {
  /** @param {Readonly<TSESLint.RuleContext<NoThrowGenericErrorMessageId, []>>} context */
  constructor(context) {
    this.context = context;
  }

  /** @param {TSESTree.ThrowStatement} statement */
  reportThrow({ argument }) {
    if (this.isGenericError(argument)) {
      this.context.report({ node: argument, messageId: 'genericError' });
    }
  }

  /**
   * `new Error(…)` and `Error(…)`. `TypeError` and the other built-in errors name a kind of
   * failure, so they are left alone.
   * @param {TSESTree.Expression} expression
   */
  isGenericError(expression) {
    return (
      (expression.type === 'NewExpression' || expression.type === 'CallExpression') &&
      expression.callee.type === 'Identifier' &&
      expression.callee.name === 'Error'
    );
  }
}

/** @type {TSESLint.RuleModule<NoThrowGenericErrorMessageId, []>} */
export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow throwing the generic Error; throw an error class that names the failure',
      url: 'https://github.com/kai-tw/eslint-config/blob/main/docs/rules/no-throw-generic-error.md',
    },
    schema: [],
    messages: {
      genericError:
        '`Error` says nothing about what went wrong. Throw an error class that names the failure, such as `new LanternOutError(…)`.',
    },
  },
  create(context) {
    const reporter = new GenericErrorReporter(context);
    return { ThrowStatement: (node) => reporter.reportThrow(node) };
  },
};
