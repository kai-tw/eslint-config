/** @import { TSESLint, TSESTree } from '@typescript-eslint/utils' */

/** @typedef {'namedFunction'} PreferFunctionDeclarationMessageId */
/** @typedef {TSESTree.ArrowFunctionExpression | TSESTree.FunctionExpression} FunctionValue */

/**
 * One function being walked, to learn whether an arrow function reads `this`, `arguments`,
 * `new.target` or `super` from the function around it.
 * @typedef {object} BindingFrame
 * @property {boolean} isArrow
 * @property {boolean} used whether the body reads one of those bindings
 */

/** Statements that hold a declaration the fix can replace with a function declaration. */
const declarationParents = new Set([
  'Program',
  'BlockStatement',
  'StaticBlock',
  'TSModuleBlock',
  'ExportNamedDeclaration',
]);

class FunctionDeclarationReporter {
  /** @param {Readonly<TSESLint.RuleContext<PreferFunctionDeclarationMessageId, []>>} context */
  constructor(context) {
    this.context = context;
    /** @type {BindingFrame[]} the functions being walked, the innermost last */
    this.frames = [];
    /** @type {Set<TSESTree.Node>} arrow functions that read a binding of the function around them */
    this.arrowsUsingOuterBindings = new Set();
  }

  /** @param {boolean} isArrow */
  enterFunction(isArrow) {
    this.frames.push({ isArrow, used: false });
  }

  /** @param {TSESTree.ArrowFunctionExpression | TSESTree.FunctionDeclaration | TSESTree.FunctionExpression} node */
  exitFunction(node) {
    const frame = this.frames.pop();
    if (node.type === 'ArrowFunctionExpression' && frame?.used === true) {
      this.arrowsUsingOuterBindings.add(node);
    }
  }

  /**
   * `this`, `arguments`, `new.target` and `super` belong to the nearest `function`, so an
   * arrow function between it and the read takes them from there.
   */
  recordOuterBinding() {
    for (const frame of [...this.frames].reverse()) {
      frame.used = true;
      if (!frame.isArrow) {
        return;
      }
    }
  }

  /** @param {TSESTree.MetaProperty} metaProperty */
  recordMetaProperty(metaProperty) {
    if (metaProperty.meta.name === 'new') {
      this.recordOuterBinding();
    }
  }

  /** @param {TSESTree.Identifier} identifier */
  recordIdentifier(identifier) {
    if (identifier.name === 'arguments' && this.isReference(identifier)) {
      this.recordOuterBinding();
    }
  }

  /**
   * A `const`, `let` or `var` bound to an arrow function or a function expression. It is
   * visited on exit, when the function inside it has been walked.
   * @param {TSESTree.VariableDeclarator} declarator
   */
  reportBinding(declarator) {
    if (declarator.id.type !== 'Identifier' || declarator.init === null) {
      return;
    }
    const functionNode = this.functionExpressionOf(declarator.init);
    if (functionNode === null) {
      return;
    }
    const { name } = declarator.id;
    const declaration = `${functionNode.async ? 'async ' : ''}function${functionNode.generator ? '*' : ''} ${name}`;
    const replacement = this.replacementOf(declarator, functionNode);
    this.context.report({
      node: declarator,
      messageId: 'namedFunction',
      data: { name, declaration },
      fix: replacement === null ? null : (fixer) => fixer.replaceText(replacement.statement, replacement.text),
    });
  }

  /**
   * The function declaration that does what the variable's function does, when swapping it
   * in changes nothing else: one declarator without a type annotation, a function that is
   * written directly, not wrapped in `as`, and a variable that is never assigned again.
   * @param {TSESTree.VariableDeclarator} declarator
   * @param {FunctionValue} functionNode
   * @returns {{ statement: TSESTree.VariableDeclaration, text: string } | null}
   */
  replacementOf(declarator, functionNode) {
    const statement = declarator.parent;
    if (statement.type !== 'VariableDeclaration' || declarator.id.type !== 'Identifier') {
      return null;
    }
    if (!this.isOnlyDeclarator(statement) || !this.isPlainBinding(declarator, functionNode)) {
      return null;
    }
    return { statement, text: this.declarationText(declarator.id.name, functionNode) };
  }

  /**
   * Whether the statement declares the one variable, in a place where a declaration can stand.
   * @param {TSESTree.VariableDeclaration} statement
   */
  isOnlyDeclarator(statement) {
    return (
      statement.declarations.length === 1 && !statement.declare && declarationParents.has(statement.parent.type)
    );
  }

  /**
   * Whether nothing of the variable is lost when a declaration takes its place: it has no type
   * annotation, its function is written directly and has no name, it is never assigned again,
   * and the function does not read bindings of the function around it.
   * @param {TSESTree.VariableDeclarator} declarator
   * @param {FunctionValue} functionNode
   */
  isPlainBinding(declarator, functionNode) {
    return (
      declarator.id.typeAnnotation === undefined &&
      !declarator.definite &&
      declarator.init === functionNode &&
      !this.isAssignedAgain(declarator) &&
      !this.hasOwnName(functionNode) &&
      !this.arrowsUsingOuterBindings.has(functionNode)
    );
  }

  /**
   * A named function expression is visible by its own name inside, which a declaration is not.
   * @param {FunctionValue} functionNode
   */
  hasOwnName(functionNode) {
    return functionNode.type === 'FunctionExpression' && functionNode.id !== null;
  }

  /**
   * @param {string} name
   * @param {FunctionValue} functionNode
   */
  declarationText(name, functionNode) {
    const { sourceCode } = this.context;
    const typeParameters =
      functionNode.typeParameters === undefined ? '' : sourceCode.getText(functionNode.typeParameters);
    const returnType = functionNode.returnType === undefined ? '' : sourceCode.getText(functionNode.returnType);
    const { body } = functionNode;
    const bodyText =
      body.type === 'BlockStatement' ? sourceCode.getText(body) : `{ return ${sourceCode.getText(body)}; }`;
    const keyword = `${functionNode.async ? 'async ' : ''}function${functionNode.generator ? '*' : ''}`;
    return `${keyword} ${name}${typeParameters}${this.parametersText(functionNode)}${returnType} ${bodyText}`;
  }

  /**
   * The parameters in parentheses, which an arrow function with one parameter may leave out.
   * @param {FunctionValue} functionNode
   */
  parametersText(functionNode) {
    const first = functionNode.params[0];
    const last = functionNode.params.at(-1);
    if (first === undefined || last === undefined) {
      return '()';
    }
    return `(${this.context.sourceCode.text.slice(first.range[0], last.range[1])})`;
  }

  /** @param {TSESTree.VariableDeclarator} declarator */
  isAssignedAgain(declarator) {
    return this.context.sourceCode
      .getDeclaredVariables(declarator)
      .some((variable) => variable.references.some((reference) => reference.isWrite() && reference.init !== true));
  }

  /**
   * The function a node evaluates to, seen through `as` and `satisfies`; null when it is
   * anything else, such as the result of a call.
   * @param {TSESTree.Node} node
   * @returns {FunctionValue | null}
   */
  functionExpressionOf(node) {
    let inner = node;
    while (inner.type === 'TSAsExpression' || inner.type === 'TSSatisfiesExpression') {
      inner = inner.expression;
    }
    if (inner.type === 'ArrowFunctionExpression' || inner.type === 'FunctionExpression') {
      return inner;
    }
    return null;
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

/** @type {TSESLint.RuleModule<PreferFunctionDeclarationMessageId, []>} */
export default {
  meta: {
    type: 'suggestion',
    fixable: 'code',
    docs: {
      description: 'Require a named function to be declared with `function`, not bound to a variable',
      url: 'https://github.com/kai-tw/eslint-config/blob/main/docs/rules/prefer-function-declaration.md',
    },
    schema: [],
    messages: {
      namedFunction:
        "Declare '{{name}}' with `{{declaration}}() {}` instead of binding a function to a variable.",
    },
  },
  create(context) {
    const reporter = new FunctionDeclarationReporter(context);
    return {
      FunctionDeclaration: () => reporter.enterFunction(false),
      'FunctionDeclaration:exit': (node) => reporter.exitFunction(node),
      FunctionExpression: () => reporter.enterFunction(false),
      'FunctionExpression:exit': (node) => reporter.exitFunction(node),
      ArrowFunctionExpression: () => reporter.enterFunction(true),
      'ArrowFunctionExpression:exit': (node) => reporter.exitFunction(node),
      ThisExpression: () => reporter.recordOuterBinding(),
      Super: () => reporter.recordOuterBinding(),
      MetaProperty: (node) => reporter.recordMetaProperty(node),
      Identifier: (node) => reporter.recordIdentifier(node),
      'VariableDeclarator:exit': (node) => reporter.reportBinding(node),
    };
  },
};
