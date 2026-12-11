/** @import { TSESLint, TSESTree } from '@typescript-eslint/utils' */

/** @typedef {'droppedError' | 'droppedRejection'} NoEmptyCatchMessageId */

/** @typedef {TSESTree.FunctionExpression | TSESTree.ArrowFunctionExpression} HandlerFunction */

class DroppedErrorReporter {
  /** @param {Readonly<TSESLint.RuleContext<NoEmptyCatchMessageId, []>>} context */
  constructor(context) {
    this.context = context;
    this.sourceCode = context.sourceCode;
  }

  /** @param {TSESTree.CatchClause} clause */
  reportClause(clause) {
    const parameters = clause.param === null ? [] : [clause.param];
    if (this.isHandled(clause.body, parameters, this.sourceCode.getDeclaredVariables(clause))) {
      return;
    }
    this.context.report({ node: clause, messageId: 'droppedError' });
  }

  /**
   * The function of `promise.catch(function)`, which is a catch clause for a rejection.
   * @param {TSESTree.CallExpression} call
   */
  reportRejectionHandler(call) {
    const handler = this.handlerOf(call);
    if (handler === null) {
      return;
    }
    const variables = this.sourceCode.getDeclaredVariables(handler);
    if (this.isHandled(handler.body, handler.params.slice(0, 1), variables)) {
      return;
    }
    this.context.report({ node: handler, messageId: 'droppedRejection' });
  }

  /**
   * @param {TSESTree.CallExpression} call
   * @returns {HandlerFunction | null}
   */
  handlerOf(call) {
    const [handler] = call.arguments;
    const isFunction =
      handler?.type === 'ArrowFunctionExpression' || handler?.type === 'FunctionExpression';
    return this.isCatchCall(call.callee) && call.arguments.length === 1 && isFunction ? handler : null;
  }

  /** @param {TSESTree.Expression} callee */
  isCatchCall(callee) {
    return (
      callee.type === 'MemberExpression' &&
      !callee.computed &&
      callee.property.type === 'Identifier' &&
      callee.property.name === 'catch'
    );
  }

  /**
   * The error is not dropped when the block uses it, when the parameter is named with a
   * leading underscore to say it is ignored on purpose, or when an empty block gives a reason
   * in a comment.
   * @param {TSESTree.BlockStatement | TSESTree.Expression} body
   * @param {TSESTree.Node[]} parameters
   * @param {readonly TSESLint.Scope.Variable[]} variables
   */
  isHandled(body, parameters, variables) {
    return (
      this.isUsed(variables, parameters) ||
      this.isIgnoredParameter(parameters[0]) ||
      this.isExplainedEmptyBlock(body)
    );
  }

  /**
   * @param {readonly TSESLint.Scope.Variable[]} variables
   * @param {TSESTree.Node[]} parameters
   */
  isUsed(variables, parameters) {
    return variables.some(
      (variable) =>
        variable.references.length > 0 &&
        variable.defs.some((definition) => parameters.some((node) => this.contains(node, definition.name))),
    );
  }

  /**
   * @param {TSESTree.Node} outer
   * @param {TSESTree.Node} inner
   */
  contains(outer, inner) {
    return outer.range[0] <= inner.range[0] && inner.range[1] <= outer.range[1];
  }

  /** @param {TSESTree.Node | undefined} parameter */
  isIgnoredParameter(parameter) {
    return parameter?.type === 'Identifier' && parameter.name.startsWith('_');
  }

  /** @param {TSESTree.Node} body */
  isExplainedEmptyBlock(body) {
    return (
      body.type === 'BlockStatement' &&
      body.body.length === 0 &&
      this.sourceCode.getCommentsInside(body).length > 0
    );
  }
}

/** @type {TSESLint.RuleModule<NoEmptyCatchMessageId, []>} */
export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow a catch that drops the error: an empty block, or one that never uses it',
      url: 'https://github.com/kai-tw/eslint-config/blob/main/docs/rules/no-empty-catch.md',
    },
    schema: [],
    messages: {
      droppedError:
        'A `catch` must not drop the error. Rethrow it, log it, or pass it on as a `cause`. To ignore it on purpose, name the parameter with a leading underscore, as `catch (_error)`, or give the reason in a comment in an empty block.',
      droppedRejection:
        'A `.catch()` handler must not drop the rejection. Rethrow it, log it, or pass it on as a `cause`. To ignore it on purpose, name the parameter with a leading underscore, as `(_error) => …`, or give the reason in a comment in an empty block.',
    },
  },
  create(context) {
    const reporter = new DroppedErrorReporter(context);
    return {
      CatchClause: (node) => reporter.reportClause(node),
      CallExpression: (node) => reporter.reportRejectionHandler(node),
    };
  },
};
