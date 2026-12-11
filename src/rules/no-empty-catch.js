/** @import { TSESLint, TSESTree } from '@typescript-eslint/utils' */

/** @typedef {'emptyCatch'} NoEmptyCatchMessageId */

class EmptyCatchReporter {
  /** @param {Readonly<TSESLint.RuleContext<NoEmptyCatchMessageId, []>>} context */
  constructor(context) {
    this.context = context;
    this.sourceCode = context.sourceCode;
  }

  /** @param {TSESTree.CatchClause} clause */
  reportClause(clause) {
    if (clause.body.body.length > 0 || this.isExplained(clause)) {
      return;
    }
    this.context.report({ node: clause, messageId: 'emptyCatch' });
  }

  /**
   * A catch that says it ignores the error on purpose: a comment in its block, or a
   * parameter named with a leading underscore, as `catch (_error)`.
   * @param {TSESTree.CatchClause} clause
   */
  isExplained(clause) {
    return this.hasComment(clause.body) || this.isIgnoredParameter(clause.param);
  }

  /** @param {TSESTree.BlockStatement} block */
  hasComment(block) {
    return this.sourceCode.getCommentsInside(block).length > 0;
  }

  /** @param {TSESTree.CatchClause['param']} param */
  isIgnoredParameter(param) {
    return param?.type === 'Identifier' && param.name.startsWith('_');
  }
}

/** @type {TSESLint.RuleModule<NoEmptyCatchMessageId, []>} */
export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow an empty catch block that gives no reason for swallowing the error',
      url: 'https://github.com/kai-tw/eslint-config/blob/main/docs/rules/no-empty-catch.md',
    },
    schema: [],
    messages: {
      emptyCatch:
        'Handle the error, or say why it is ignored: put a comment in the block, or name the parameter with a leading underscore, as `catch (_error)`.',
    },
  },
  create(context) {
    const reporter = new EmptyCatchReporter(context);
    return {
      CatchClause: (node) => reporter.reportClause(node),
    };
  },
};
