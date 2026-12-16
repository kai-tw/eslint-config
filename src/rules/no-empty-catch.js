/** @import { TSESLint, TSESTree } from '@typescript-eslint/utils' */

/** @typedef {'droppedError' | 'droppedRejection'} NoEmptyCatchMessageId */

/** @typedef {TSESTree.FunctionExpression | TSESTree.ArrowFunctionExpression} HandlerFunction */

/**
 * A catch drops the error when it does nothing: its block is empty, or it only gives back
 * `undefined`. Logging the error or answering with a value is doing something.
 */
class DroppedErrorReporter {
  /** @param {Readonly<TSESLint.RuleContext<NoEmptyCatchMessageId, []>>} context */
  constructor(context) {
    this.context = context;
  }

  /** @param {TSESTree.CatchClause} clause */
  reportClause(clause) {
    if (this.isNoOp(clause.body)) {
      this.context.report({ node: clause, messageId: 'droppedError' });
    }
  }

  /**
   * The function of `promise.catch(function)`, which is a catch clause for a rejection.
   * @param {TSESTree.CallExpression} call
   */
  reportRejectionHandler(call) {
    const handler = this.handlerOf(call);
    if (handler !== null && this.isNoOp(handler.body)) {
      this.context.report({ node: handler, messageId: 'droppedRejection' });
    }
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
   * An empty block, a block of one `return` that gives back `undefined`, or an arrow
   * function's body that is `undefined`.
   * @param {TSESTree.BlockStatement | TSESTree.Expression} body
   */
  isNoOp(body) {
    if (body.type !== 'BlockStatement') {
      return this.isUndefined(body);
    }
    const [only] = body.body;
    return (
      only === undefined ||
      (body.body.length === 1 && only.type === 'ReturnStatement' && this.isUndefined(only.argument))
    );
  }

  /** @param {TSESTree.Expression | null} expression */
  isUndefined(expression) {
    return (
      expression === null ||
      (expression.type === 'Identifier' && expression.name === 'undefined') ||
      (expression.type === 'UnaryExpression' && expression.operator === 'void')
    );
  }
}

/** @type {TSESLint.RuleModule<NoEmptyCatchMessageId, []>} */
export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow a catch that does nothing: an empty block, or one that only gives back `undefined`',
      url: 'https://github.com/kai-tw/eslint-config/blob/main/docs/rules/no-empty-catch.md',
    },
    schema: [],
    messages: {
      droppedError:
        'A `catch` must not drop the error. Log it, rethrow it, or answer with a value the caller can act on.',
      droppedRejection:
        'A `.catch()` handler must not drop the rejection. Log it, rethrow it, or answer with a value the caller can act on.',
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
