/** @import { TSESLint, TSESTree } from '@typescript-eslint/utils' */

/** @typedef {'doubleAssertion'} NoDoubleAssertionMessageId */

// The types that make any later assertion legal: nothing is checked against them.
const bridgeTypes = new Set(['TSUnknownKeyword', 'TSAnyKeyword']);

class DoubleAssertionReporter {
  /** @param {Readonly<TSESLint.RuleContext<NoDoubleAssertionMessageId, []>>} context */
  constructor(context) {
    this.context = context;
  }

  /**
   * `value as unknown as T`, `value as any as T`, and the form `<T><unknown>value`.
   * @param {TSESTree.TSAsExpression | TSESTree.TSTypeAssertion} outer
   */
  reportAssertion(outer) {
    const inner = outer.expression;
    if (this.isAssertion(inner) && bridgeTypes.has(inner.typeAnnotation.type)) {
      this.context.report({ node: outer, messageId: 'doubleAssertion' });
    }
  }

  /**
   * @param {TSESTree.Node} node
   * @returns {node is TSESTree.TSAsExpression | TSESTree.TSTypeAssertion}
   */
  isAssertion(node) {
    return node.type === 'TSAsExpression' || node.type === 'TSTypeAssertion';
  }
}

/** @type {TSESLint.RuleModule<NoDoubleAssertionMessageId, []>} */
export default {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow a type assertion through `unknown` or `any`, as `value as unknown as T`',
      url: 'https://github.com/kai-tw/eslint-config/blob/main/docs/rules/no-double-assertion.md',
    },
    schema: [],
    messages: {
      doubleAssertion:
        'Do not assert through `unknown` or `any`. It switches the type check off for this value; fix the type at its source, or parse the value.',
    },
  },
  create(context) {
    const reporter = new DoubleAssertionReporter(context);
    return {
      TSAsExpression: (node) => reporter.reportAssertion(node),
      TSTypeAssertion: (node) => reporter.reportAssertion(node),
    };
  },
};
