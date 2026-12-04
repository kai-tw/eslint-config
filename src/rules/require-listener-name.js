/** @import { TSESLint, TSESTree } from '@typescript-eslint/utils' */
import BindingRenamer from '../support/binding-renamer.js';

/**
 * @typedef {object} ListenerNameOptions
 * @property {string} [prefix] the word that a listener's name starts with; `on` when left out
 */

/** @typedef {'notListenerName' | 'renameListener'} ListenerNameMessageId */

/** @typedef {TSESTree.Identifier | TSESTree.PrivateIdentifier} NameNode */

/**
 * A function of this file that is passed to a call that registers listeners. It is a
 * variable that holds a function, or a method or field of the class around the call.
 * @typedef {object} BindingListener
 * @property {'binding'} kind
 * @property {string} method the registering method it is passed to
 * @property {TSESTree.Identifier} nameNode
 * @property {TSESTree.Node} declaration the function declaration or the variable declarator
 */

/**
 * @typedef {object} MemberListener
 * @property {'member'} kind
 * @property {string} method
 * @property {NameNode} nameNode
 * @property {TSESTree.MethodDefinition | TSESTree.PropertyDefinition} member
 * @property {TSESTree.ClassBody} classBody
 */

/** @typedef {BindingListener | MemberListener} Listener */

/**
 * A read of a member, `this.handleScroll` or `this.#handleScroll`, and the class body around it.
 * @typedef {object} MemberAccess
 * @property {NameNode} property
 */

// Calls that register a listener: `on`, `off`, `once` and `subscribe`, and every `add…Listener`
// and `remove…Listener`, such as `addEventListener`.
const registeringMethods = new Set(['on', 'off', 'once', 'subscribe']);
const registeringPattern = /^(?:add|remove)\w*Listener$/u;

class ListenerNameReporter {
  /** @param {Readonly<TSESLint.RuleContext<ListenerNameMessageId, [ListenerNameOptions?]>>} context */
  constructor(context) {
    const [options] = context.options;
    this.context = context;
    this.prefix = options?.prefix ?? 'on';
    this.renamer = new BindingRenamer(context.sourceCode);
    /** @type {Map<TSESTree.Node, Listener>} each listener once, by where it is declared */
    this.listeners = new Map();
    /** @type {MemberAccess[]} */
    this.accesses = [];
  }

  /** @param {TSESTree.MemberExpression} node */
  recordAccess(node) {
    if (!node.computed && (node.property.type === 'Identifier' || node.property.type === 'PrivateIdentifier')) {
      this.accesses.push({ property: node.property });
    }
  }

  /** @param {TSESTree.CallExpression} call */
  recordCall(call) {
    const method = this.registeringMethod(call.callee);
    if (method === null) {
      return;
    }
    for (const argument of call.arguments) {
      const listener = this.listenerOf(argument, call, method);
      if (listener !== null && !this.listeners.has(this.declarationOf(listener))) {
        this.listeners.set(this.declarationOf(listener), listener);
      }
    }
  }

  reportListeners() {
    for (const listener of this.listeners.values()) {
      const { name } = listener.nameNode;
      if (this.isListenerName(name)) {
        continue;
      }
      const expected = this.expectedName(name);
      this.context.report({
        node: listener.nameNode,
        messageId: 'notListenerName',
        data: { name, method: listener.method, prefix: this.prefix, expected: expected ?? `${this.prefix}…` },
        suggest: this.suggestion(listener, name, expected),
      });
    }
  }

  /**
   * @param {Listener} listener
   * @param {string} name
   * @param {string | null} expected
   * @returns {TSESLint.ReportSuggestionArray<ListenerNameMessageId>}
   */
  suggestion(listener, name, expected) {
    if (expected === null) {
      return [];
    }
    const fix =
      listener.kind === 'binding'
        ? this.renamer.planRename(listener.declaration, name, expected)
        : this.planMemberRename(listener, name, expected);
    return fix === null ? [] : [{ messageId: 'renameListener', data: { name, expected }, fix }];
  }

  /**
   * Renames a member that only its own class can reach, in the class and in every read of it
   * there. A member that a subclass or another file can reach keeps its name.
   * @param {MemberListener} listener
   * @param {string} name
   * @param {string} expected
   * @returns {import('../support/binding-renamer.js').RenameFix | null}
   */
  planMemberRename({ member, nameNode, classBody }, name, expected) {
    const isPrivate = nameNode.type === 'PrivateIdentifier' || member.accessibility === 'private';
    const isTaken = classBody.body.some(
      (other) => 'key' in other && !other.computed && 'name' in other.key && other.key.name === expected,
    );
    if (!isPrivate || isTaken) {
      return null;
    }
    const [bodyStart, bodyEnd] = classBody.range;
    const properties = this.accesses
      .map(({ property }) => property)
      .filter(({ range }) => range[0] >= bodyStart && range[1] <= bodyEnd);
    const targets = [nameNode, ...properties.filter((property) => property.name === name)];
    return (fixer) =>
      targets.map((target) =>
        fixer.replaceText(target, target.type === 'PrivateIdentifier' ? `#${expected}` : expected),
      );
  }

  /**
   * The name of the method a call registers listeners with, or null when it registers none.
   * @param {TSESTree.Expression} callee
   * @returns {string | null}
   */
  registeringMethod(callee) {
    if (callee.type !== 'MemberExpression' || callee.computed || callee.property.type !== 'Identifier') {
      return null;
    }
    const { name } = callee.property;
    return registeringMethods.has(name) || registeringPattern.test(name) ? name : null;
  }

  /**
   * The function of this file that the argument names, as `handler`, `this.onScroll` or
   * `this.onScroll.bind(this)`. A closure, a parameter and something imported are not one.
   * @param {TSESTree.CallExpressionArgument} argument
   * @param {TSESTree.Node} call
   * @param {string} method
   * @returns {Listener | null}
   */
  listenerOf(argument, call, method) {
    const expression = this.unwrapBind(argument);
    if (expression.type === 'Identifier') {
      return this.bindingListener(expression, call, method);
    }
    if (
      expression.type === 'MemberExpression' &&
      expression.object.type === 'ThisExpression' &&
      !expression.computed &&
      (expression.property.type === 'Identifier' || expression.property.type === 'PrivateIdentifier')
    ) {
      return this.memberListener(expression.property, call, method);
    }
    return null;
  }

  /**
   * `handler.bind(this)` hands over `handler`.
   * @param {TSESTree.Node} node
   * @returns {TSESTree.Node}
   */
  unwrapBind(node) {
    if (
      node.type === 'CallExpression' &&
      node.callee.type === 'MemberExpression' &&
      !node.callee.computed &&
      node.callee.property.type === 'Identifier' &&
      node.callee.property.name === 'bind'
    ) {
      return node.callee.object;
    }
    return node;
  }

  /**
   * @param {TSESTree.Identifier} identifier
   * @param {TSESTree.Node} call
   * @param {string} method
   * @returns {BindingListener | null}
   */
  bindingListener(identifier, call, method) {
    /** @type {TSESLint.Scope.Scope | null} */
    let scope = this.context.sourceCode.getScope(call);
    while (scope !== null) {
      const variable = scope.set.get(identifier.name);
      if (variable !== undefined) {
        return this.listenerOfVariable(variable, method);
      }
      scope = scope.upper;
    }
    return null;
  }

  /**
   * @param {TSESLint.Scope.Variable} variable
   * @param {string} method
   * @returns {BindingListener | null}
   */
  listenerOfVariable(variable, method) {
    const definition = variable.defs[0];
    if (definition?.type === 'FunctionName') {
      return { kind: 'binding', method, nameNode: definition.name, declaration: definition.node };
    }
    if (definition?.type === 'Variable' && definition.name.type === 'Identifier' && this.holdsFunction(definition.node.init)) {
      return { kind: 'binding', method, nameNode: definition.name, declaration: definition.node };
    }
    return null;
  }

  /**
   * Whether the expression is a function, seen through `as` and `satisfies`.
   * @param {TSESTree.Expression | null} expression
   * @returns {boolean}
   */
  holdsFunction(expression) {
    if (expression === null) {
      return false;
    }
    if (expression.type === 'TSAsExpression' || expression.type === 'TSSatisfiesExpression') {
      return this.holdsFunction(expression.expression);
    }
    return expression.type === 'ArrowFunctionExpression' || expression.type === 'FunctionExpression';
  }

  /**
   * @param {NameNode} property the `onScroll` of `this.onScroll`
   * @param {TSESTree.Node} call
   * @param {string} method
   * @returns {MemberListener | null}
   */
  memberListener(property, call, method) {
    /** @type {TSESTree.Node | undefined} */
    let node = call;
    while (node !== undefined && node.type !== 'ClassBody') {
      node = node.parent;
    }
    if (node === undefined) {
      return null;
    }
    const classBody = node;
    for (const member of classBody.body) {
      if (member.type !== 'MethodDefinition' && member.type !== 'PropertyDefinition') {
        continue;
      }
      const nameNode = this.functionMemberName(member, property.name);
      if (nameNode !== null) {
        return { kind: 'member', method, nameNode, member, classBody };
      }
    }
    return null;
  }

  /**
   * The name of a method, or of a field that holds a function, when it is called `name`.
   * @param {TSESTree.MethodDefinition | TSESTree.PropertyDefinition} member
   * @param {string} name
   * @returns {NameNode | null}
   */
  functionMemberName(member, name) {
    const { key } = member;
    if (member.computed || (key.type !== 'Identifier' && key.type !== 'PrivateIdentifier') || key.name !== name) {
      return null;
    }
    const isFunction = member.type === 'MethodDefinition' ? member.kind === 'method' : this.holdsFunction(member.value);
    return isFunction ? key : null;
  }

  /**
   * @param {Listener} listener
   * @returns {TSESTree.Node}
   */
  declarationOf(listener) {
    return listener.kind === 'binding' ? listener.declaration : listener.member;
  }

  /**
   * Whether the name starts with the prefix followed by a capital: `onScroll`, `_onScroll`
   * and `$onScroll` do, `scroll`, `onscroll` and `on` do not.
   * @param {string} name
   */
  isListenerName(name) {
    const bare = name.replace(/^[_$]+/u, '');
    if (bare.length <= this.prefix.length || !bare.startsWith(this.prefix)) {
      return false;
    }
    const next = bare.charAt(this.prefix.length);
    return next !== next.toLowerCase();
  }

  /**
   * The name the rule asks for: `handleScroll` and `scroll` become `onScroll`. Null when
   * nothing is left of the name to build it from.
   * @param {string} name
   * @returns {string | null}
   */
  expectedName(name) {
    const lead = /^[_$]*/u.exec(name)?.[0] ?? '';
    let rest = name.slice(lead.length).replace(/^handle(?=[A-Z])/u, '');
    if (rest.startsWith(this.prefix)) {
      rest = rest.slice(this.prefix.length);
    }
    if (rest === '') {
      return null;
    }
    return `${lead}${this.prefix}${rest.charAt(0).toUpperCase()}${rest.slice(1)}`;
  }
}

/** @type {TSESLint.RuleModule<ListenerNameMessageId, [ListenerNameOptions?]>} */
export default {
  meta: {
    type: 'suggestion',
    hasSuggestions: true,
    docs: {
      description: 'Name a function that is registered as a listener after the event it handles: onXxx',
      url: 'https://github.com/kai-tw/eslint-config/blob/main/docs/rules/require-listener-name.md',
    },
    schema: [
      {
        type: 'object',
        properties: { prefix: { type: 'string', minLength: 1 } },
        additionalProperties: false,
      },
    ],
    messages: {
      notListenerName:
        "'{{name}}' is passed to `{{method}}` as a listener, so its name starts with `{{prefix}}` and a capital: `{{expected}}`.",
      renameListener: "Rename '{{name}}' to '{{expected}}', here and in every use of it in this file.",
    },
  },
  create(context) {
    const reporter = new ListenerNameReporter(context);
    return {
      MemberExpression: (node) => reporter.recordAccess(node),
      CallExpression: (node) => reporter.recordCall(node),
      'Program:exit': () => reporter.reportListeners(),
    };
  },
};
