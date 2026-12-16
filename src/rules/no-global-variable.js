/** @import { TSESLint, TSESTree } from '@typescript-eslint/utils' */

/** @typedef {'moduleVariable' | 'globalObjectWrite'} NoGlobalVariableMessageId */

/**
 * @typedef {object} NoGlobalVariableOptions
 * @property {boolean} [globalObjectWrites] whether a write to a property of the global object is reported; `true` when left out
 * @property {string[]} [allowedGlobalObjects] the names of the global object, such as `window`, whose writes are not reported
 */

// The names under which code reaches the global object: `globalThis` everywhere, `global` in
// Node, `window` and `self` in a browser.
const globalObjectNames = new Set(['globalThis', 'global', 'window', 'self']);
const definingMethods = new Set(['assign', 'defineProperty', 'defineProperties']);
// A property the platform defines on a global object and a program is meant to set, as it is
// no variable of the program: `window.location = url` and an event handler, `window.onload`.
const platformPropertyName = /^(?:location|on[a-z]+)$/;

class GlobalVariableReporter {
  /** @param {Readonly<TSESLint.RuleContext<NoGlobalVariableMessageId, [NoGlobalVariableOptions?]>>} context */
  constructor(context) {
    this.context = context;
    this.sourceCode = context.sourceCode;
    this.allowedGlobalObjects = new Set(context.options[0]?.allowedGlobalObjects ?? []);
  }

  /**
   * A `let` or `var` that is a statement of the module itself, exported or not.
   * @param {TSESTree.Program} program
   */
  reportModuleVariables(program) {
    for (const statement of program.body) {
      const declaration = this.declarationOf(statement);
      if (declaration === null || !this.isMutable(declaration)) {
        continue;
      }
      for (const declarator of declaration.declarations) {
        this.context.report({
          node: declarator,
          messageId: 'moduleVariable',
          data: { kind: declaration.kind, names: this.namesOf(declarator) },
        });
      }
    }
  }

  /**
   * The target of `globalThis.x = 1`, `window.x += 1` and `globalThis.x++`.
   * @param {TSESTree.Node} target
   */
  reportMemberWrite(target) {
    if (target.type !== 'MemberExpression' || this.reportedGlobalObjectNameOf(target.object) === null) {
      return;
    }
    const property = this.propertyNameOf(target);
    if (property !== null && platformPropertyName.test(property)) {
      return;
    }
    this.context.report({
      node: target,
      messageId: 'globalObjectWrite',
      data: { target: this.sourceCode.getText(target) },
    });
  }

  /**
   * `Object.assign(globalThis, …)`, `Object.defineProperty(globalThis, …)` and
   * `Object.defineProperties(globalThis, …)`.
   * @param {TSESTree.CallExpression} call
   */
  reportDefinition(call) {
    const method = this.definingMethodOf(call.callee);
    const [first] = call.arguments;
    if (method === null || first === undefined) {
      return;
    }
    const objectName = this.reportedGlobalObjectNameOf(first);
    if (objectName !== null) {
      this.context.report({
        node: call,
        messageId: 'globalObjectWrite',
        data: { target: `Object.${method}(${objectName}, …)` },
      });
    }
  }

  /**
   * @param {TSESTree.ProgramStatement} statement
   * @returns {TSESTree.VariableDeclaration | null}
   */
  declarationOf(statement) {
    if (statement.type === 'VariableDeclaration') {
      return statement;
    }
    if (statement.type === 'ExportNamedDeclaration' && statement.declaration?.type === 'VariableDeclaration') {
      return statement.declaration;
    }
    return null;
  }

  /**
   * `let` and `var` hold a value that can change; an ambient `declare let` holds none at run time.
   * @param {TSESTree.VariableDeclaration} declaration
   */
  isMutable(declaration) {
    return (declaration.kind === 'let' || declaration.kind === 'var') && !declaration.declare;
  }

  /** @param {TSESTree.VariableDeclarator} declarator */
  namesOf(declarator) {
    return this.sourceCode
      .getDeclaredVariables(declarator)
      .map((variable) => variable.name)
      .join(', ');
  }

  /**
   * The method of `Object.<method>` that defines properties; null for any other callee.
   * @param {TSESTree.Expression} callee
   * @returns {string | null}
   */
  definingMethodOf(callee) {
    if (callee.type !== 'MemberExpression' || callee.computed) {
      return null;
    }
    const isObject = callee.object.type === 'Identifier' && callee.object.name === 'Object';
    if (!isObject || callee.property.type !== 'Identifier') {
      return null;
    }
    return definingMethods.has(callee.property.name) ? callee.property.name : null;
  }

  /**
   * The name of the global object a node stands for, null when `allowedGlobalObjects` names it.
   * @param {TSESTree.Node} node
   * @returns {string | null}
   */
  reportedGlobalObjectNameOf(node) {
    const name = this.globalObjectNameOf(node);
    return name !== null && this.allowedGlobalObjects.has(name) ? null : name;
  }

  /**
   * The name of the global object a node stands for, seen through `as`, `satisfies` and `!`;
   * null for anything else, and for a name that a variable of the program shadows.
   * @param {TSESTree.Node} node
   * @returns {string | null}
   */
  globalObjectNameOf(node) {
    let inner = node;
    while (
      inner.type === 'TSAsExpression' ||
      inner.type === 'TSNonNullExpression' ||
      inner.type === 'TSSatisfiesExpression' ||
      inner.type === 'TSTypeAssertion'
    ) {
      inner = inner.expression;
    }
    if (inner.type !== 'Identifier' || !globalObjectNames.has(inner.name)) {
      return null;
    }
    return this.isShadowed(inner) ? null : inner.name;
  }

  /**
   * Whether a variable the program declares, such as a parameter named `window`, hides the
   * global of that name. A global that no config declares, or that a lib or `globals` declares,
   * has no definition in the program.
   * @param {TSESTree.Identifier} identifier
   */
  isShadowed(identifier) {
    /** @type {TSESLint.Scope.Scope | null} */
    let scope = this.sourceCode.getScope(identifier);
    while (scope !== null) {
      const variable = scope.set.get(identifier.name);
      if (variable !== undefined) {
        return variable.defs.length > 0;
      }
      scope = scope.upper;
    }
    return false;
  }

  /**
   * The name a member expression reads, or null for one that is computed from a value.
   * @param {TSESTree.MemberExpression} member
   * @returns {string | null}
   */
  propertyNameOf(member) {
    const { property } = member;
    if (member.computed) {
      return property.type === 'Literal' && typeof property.value === 'string' ? property.value : null;
    }
    return property.type === 'Identifier' ? property.name : null;
  }
}

/** @type {TSESLint.RuleModule<NoGlobalVariableMessageId, [NoGlobalVariableOptions?]>} */
export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow module-level let and var, and writes to a property of the global object',
      url: 'https://github.com/kai-tw/eslint-config/blob/main/docs/rules/no-global-variable.md',
    },
    schema: [
      {
        type: 'object',
        properties: {
          globalObjectWrites: { type: 'boolean' },
          allowedGlobalObjects: {
            type: 'array',
            items: { type: 'string', enum: [...globalObjectNames] },
            uniqueItems: true,
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      moduleVariable:
        'Module-level `{{kind}} {{names}}` is state shared by everything that imports this module. Keep it in a class that callers create with `new`, or use `const` for a value that never changes.',
      globalObjectWrite:
        '`{{target}}` creates or changes a global variable. Keep the value in a class that callers create with `new`.',
    },
  },
  create(context) {
    const reporter = new GlobalVariableReporter(context);
    const [options] = context.options;
    /** @type {TSESLint.RuleListener} */
    const moduleVisitors = {
      'Program:exit': (node) => reporter.reportModuleVariables(node),
    };
    if (options?.globalObjectWrites === false) {
      return moduleVisitors;
    }
    return {
      ...moduleVisitors,
      AssignmentExpression: (node) => reporter.reportMemberWrite(node.left),
      UpdateExpression: (node) => reporter.reportMemberWrite(node.argument),
      CallExpression: (node) => reporter.reportDefinition(node),
    };
  },
};
