/** @import { TSESLint, TSESTree } from '@typescript-eslint/utils' */

/** @typedef {'anonymousFunction'} PreferArrowFunctionMessageId */

/**
 * One function that has its own `this` and `arguments`: a `function` declaration or expression.
 * @typedef {object} OwnBindingFrame
 * @property {boolean} used whether the body reads `this`, `arguments` or `new.target`
 */

// The parents in which an arrow function stands anywhere the function expression stood.
const anywhereParents = new Set(['ArrayExpression', 'ReturnStatement', 'SpreadElement', 'ArrowFunctionExpression']);
// The parents that take the function expression as a value in one place only, and the key of that place.
const valueSlots = new Map([
  ['Property', 'value'],
  ['PropertyDefinition', 'value'],
  ['VariableDeclarator', 'init'],
  ['AssignmentExpression', 'right'],
  ['AssignmentPattern', 'right'],
]);
// The parents in which one place cannot take an arrow function: a function that is constructed
// cannot be one, and the test of a conditional would have to be parenthesized.
const barredSlots = new Map([
  ['NewExpression', 'callee'],
  ['ConditionalExpression', 'test'],
]);

class ArrowFunctionReporter {
  /** @param {Readonly<TSESLint.RuleContext<PreferArrowFunctionMessageId, []>>} context */
  constructor(context) {
    this.context = context;
    /** @type {OwnBindingFrame[]} the `function`s being walked, the innermost last */
    this.frames = [];
  }

  enterFunction() {
    this.frames.push({ used: false });
  }

  exitDeclaration() {
    this.frames.pop();
  }

  /** `this`, `arguments` and `new.target` of an arrow function belong to the `function` around it. */
  recordOwnBinding() {
    const frame = this.frames.at(-1);
    if (frame !== undefined) {
      frame.used = true;
    }
  }

  /** @param {TSESTree.MetaProperty} metaProperty */
  recordMetaProperty(metaProperty) {
    if (metaProperty.meta.name === 'new') {
      this.recordOwnBinding();
    }
  }

  /** @param {TSESTree.Identifier} identifier */
  recordIdentifier(identifier) {
    if (identifier.name === 'arguments' && this.isReference(identifier)) {
      this.recordOwnBinding();
    }
  }

  /**
   * An anonymous `function` expression that an arrow function can replace.
   * @param {TSESTree.FunctionExpression} expression
   */
  exitExpression(expression) {
    const frame = this.frames.pop();
    // A variable names the function: `prefer-function-declaration` asks for a declaration.
    if (this.needsFunctionKeyword(expression, frame) || this.isBoundToVariable(expression)) {
      return;
    }
    this.context.report({
      node: expression,
      messageId: 'anonymousFunction',
      data: { arrow: expression.async ? 'async () => {}' : '() => {}' },
      fix: this.canReplace(expression)
        ? (fixer) => fixer.replaceTextRange([expression.range[0], expression.body.range[0]], this.arrowHead(expression))
        : null,
    });
  }

  /**
   * Whether the function expression has to stay one: it is named, it is a generator, it reads
   * `this`, `arguments` or `new.target`, it has a `this` parameter, or it is a method.
   * @param {TSESTree.FunctionExpression} expression
   * @param {OwnBindingFrame | undefined} frame
   */
  needsFunctionKeyword(expression, frame) {
    return (
      expression.id !== null ||
      expression.generator ||
      frame?.used === true ||
      this.hasThisParameter(expression) ||
      this.isMethodValue(expression)
    );
  }

  /**
   * Everything of the arrow function before its body: `async <T>(a: T): T => `.
   * @param {TSESTree.FunctionExpression} expression
   */
  arrowHead(expression) {
    const { sourceCode } = this.context;
    const typeParameters =
      expression.typeParameters === undefined ? '' : sourceCode.getText(expression.typeParameters);
    const returnType = expression.returnType === undefined ? '' : sourceCode.getText(expression.returnType);
    return `${expression.async ? 'async ' : ''}${typeParameters}${this.parametersText(expression)}${returnType} => `;
  }

  /**
   * The parameters as written, with their parentheses and the comments between them.
   * @param {TSESTree.FunctionExpression} expression
   */
  parametersText(expression) {
    const { sourceCode } = this.context;
    const searchFrom = expression.typeParameters?.range[1] ?? expression.range[0];
    const open = sourceCode.getFirstToken(expression, {
      filter: (token) => token.value === '(' && token.range[0] >= searchFrom,
    });
    const close = sourceCode.getTokenBefore(expression.returnType ?? expression.body);
    if (open === null || close === null) {
      return '()';
    }
    return sourceCode.text.slice(open.range[0], close.range[1]);
  }

  /**
   * Whether an arrow function can stand where the function expression stands, without
   * parentheses that the source does not have, and in a file that parses it.
   * @param {TSESTree.FunctionExpression} expression
   */
  canReplace(expression) {
    // In a .tsx file `<T>(a: T) => a` reads as JSX.
    if (expression.typeParameters !== undefined && this.context.filename.endsWith('x')) {
      return false;
    }
    return this.fitsParent(expression);
  }

  /**
   * Whether the parent takes an arrow function where it has the function expression.
   * @param {TSESTree.FunctionExpression} expression
   */
  fitsParent(expression) {
    const { parent } = expression;
    if (anywhereParents.has(parent.type)) {
      return true;
    }
    const valueSlot = valueSlots.get(parent.type);
    if (valueSlot !== undefined) {
      return Reflect.get(parent, valueSlot) === expression;
    }
    const barredSlot = barredSlots.get(parent.type);
    if (barredSlot !== undefined) {
      return Reflect.get(parent, barredSlot) !== expression;
    }
    if (parent.type === 'CallExpression') {
      return parent.callee !== expression || this.isParenthesized(expression);
    }
    return this.isParenthesized(expression);
  }

  /** @param {TSESTree.Node} node */
  isParenthesized(node) {
    const { sourceCode } = this.context;
    return sourceCode.getTokenBefore(node)?.value === '(' && sourceCode.getTokenAfter(node)?.value === ')';
  }

  /**
   * Whether a variable names the function expression, seen through `as` and `satisfies`.
   * @param {TSESTree.FunctionExpression} expression
   */
  isBoundToVariable(expression) {
    /** @type {TSESTree.Node} */
    let node = expression;
    while (node.parent?.type === 'TSAsExpression' || node.parent?.type === 'TSSatisfiesExpression') {
      node = node.parent;
    }
    const { parent } = node;
    return parent?.type === 'VariableDeclarator' && parent.init === node && parent.id.type === 'Identifier';
  }

  /**
   * A method, getter or setter is a function expression in the syntax tree, and has no
   * `function` keyword to replace.
   * @param {TSESTree.FunctionExpression} expression
   */
  isMethodValue(expression) {
    const { parent } = expression;
    if (parent.type === 'MethodDefinition') {
      return true;
    }
    return parent.type === 'Property' && (parent.method || parent.kind !== 'init');
  }

  /** @param {TSESTree.FunctionExpression} expression */
  hasThisParameter(expression) {
    const [first] = expression.params;
    return first?.type === 'Identifier' && first.name === 'this';
  }

  /**
   * Whether the identifier reads a variable, and is not a member or key that only shares its name.
   * @param {TSESTree.Identifier} identifier
   */
  isReference(identifier) {
    const { parent } = identifier;
    switch (parent.type) {
      case 'MemberExpression':
        return parent.object === identifier || parent.computed;
      case 'Property':
      case 'PropertyDefinition':
      case 'MethodDefinition':
        return parent.key !== identifier || parent.computed;
      default:
        return true;
    }
  }
}

/** @type {TSESLint.RuleModule<PreferArrowFunctionMessageId, []>} */
export default {
  meta: {
    type: 'suggestion',
    fixable: 'code',
    docs: {
      description: 'Require an anonymous function to be written as an arrow function',
      url: 'https://github.com/kai-tw/eslint-config/blob/main/docs/rules/prefer-arrow-function.md',
    },
    schema: [],
    messages: {
      anonymousFunction: 'Write an anonymous function as `{{arrow}}`.',
    },
  },
  create(context) {
    const reporter = new ArrowFunctionReporter(context);
    return {
      FunctionDeclaration: () => reporter.enterFunction(),
      'FunctionDeclaration:exit': () => reporter.exitDeclaration(),
      FunctionExpression: () => reporter.enterFunction(),
      'FunctionExpression:exit': (node) => reporter.exitExpression(node),
      ThisExpression: () => reporter.recordOwnBinding(),
      MetaProperty: (node) => reporter.recordMetaProperty(node),
      Identifier: (node) => reporter.recordIdentifier(node),
    };
  },
};
