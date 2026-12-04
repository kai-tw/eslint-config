/** @import { TSESLint, TSESTree } from '@typescript-eslint/utils' */

/** @typedef {'thenInAsync'} NoThenInAsyncMessageId */

class ThenReporter {
  /** @param {Readonly<TSESLint.RuleContext<NoThenInAsyncMessageId, []>>} context */
  constructor(context) {
    this.context = context;
    /** @type {boolean[]} for each function or static block being walked, innermost last, whether `await` is allowed in it */
    this.awaitable = [];
  }

  /** @param {TSESTree.FunctionDeclaration | TSESTree.FunctionExpression | TSESTree.ArrowFunctionExpression} node */
  enterFunction(node) {
    this.awaitable.push(node.async);
  }

  /** A class static block is a body in which `await` is not allowed. */
  enterStaticBlock() {
    this.awaitable.push(false);
  }

  exitBody() {
    this.awaitable.pop();
  }

  /** @param {TSESTree.CallExpression} call */
  reportCall(call) {
    if (this.awaitable.at(-1) !== true) {
      return;
    }
    const property = this.thenProperty(call.callee);
    if (property !== null) {
      this.context.report({ node: property, messageId: 'thenInAsync' });
    }
  }

  /**
   * The `then` of `promise.then`, `promise?.then` and `promise['then']`.
   * @param {TSESTree.Expression} callee
   * @returns {TSESTree.Node | null}
   */
  thenProperty(callee) {
    if (callee.type !== 'MemberExpression') {
      return null;
    }
    const { property } = callee;
    if (callee.computed) {
      return property.type === 'Literal' && property.value === 'then' ? property : null;
    }
    return property.type === 'Identifier' && property.name === 'then' ? property : null;
  }
}

/** @type {TSESLint.RuleModule<NoThenInAsyncMessageId, []>} */
export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow .then() inside an async function; use await',
      url: 'https://github.com/kai-tw/eslint-config/blob/main/docs/rules/no-then-in-async.md',
    },
    schema: [],
    messages: {
      thenInAsync:
        'Use `await` in an async function. `.then()` leaves the error out of the try/catch around it and the rest of the function does not wait for the result.',
    },
  },
  create(context) {
    const reporter = new ThenReporter(context);
    return {
      FunctionDeclaration: (node) => reporter.enterFunction(node),
      'FunctionDeclaration:exit': () => reporter.exitBody(),
      FunctionExpression: (node) => reporter.enterFunction(node),
      'FunctionExpression:exit': () => reporter.exitBody(),
      ArrowFunctionExpression: (node) => reporter.enterFunction(node),
      'ArrowFunctionExpression:exit': () => reporter.exitBody(),
      StaticBlock: () => reporter.enterStaticBlock(),
      'StaticBlock:exit': () => reporter.exitBody(),
      CallExpression: (node) => reporter.reportCall(node),
    };
  },
};
