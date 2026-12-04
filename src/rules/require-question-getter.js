/** @import { TSESLint, TSESTree } from '@typescript-eslint/utils' */

/**
 * @typedef {object} QuestionGetterOptions
 * @property {string[]} [prefixes] the words a boolean getter's name may start with; replaces the default list
 */

/** @typedef {'notQuestion' | 'notBoolean' | 'shouldBeGetter' | 'convertToGetter'} QuestionGetterMessageId */

/**
 * The parts of a member that the rule reads, whether it was written in a class, in an
 * interface or in an object literal.
 * @typedef {object} MemberShape
 * @property {TSESTree.Node} key
 * @property {boolean} computed
 * @property {'get' | 'method'} kind
 * @property {readonly TSESTree.Parameter[]} params
 * @property {boolean} hasTypeParameters
 * @property {boolean} isGenerator
 * @property {boolean} isAsync
 * @property {boolean} isOptional
 * @property {TSESTree.TSTypeAnnotation | undefined} returnType
 */

/** @type {string[]} */
const defaultPrefixes = ['is', 'can', 'has', 'was'];

class QuestionGetterReporter {
  /** @param {Readonly<TSESLint.RuleContext<QuestionGetterMessageId, [QuestionGetterOptions?]>>} context */
  constructor(context) {
    const [options] = context.options;
    this.context = context;
    this.prefixes = options?.prefixes ?? defaultPrefixes;
  }

  /**
   * A getter or method of a class. A setter, a constructor and a member marked `override`
   * are left alone: the last one took its name from where it was declared.
   * @param {TSESTree.MethodDefinition | TSESTree.TSAbstractMethodDefinition} node
   */
  reportClassMember(node) {
    if (node.kind === 'constructor' || node.kind === 'set' || node.override) {
      return;
    }
    this.check({
      key: node.key,
      computed: node.computed,
      kind: node.kind,
      params: node.value.params,
      hasTypeParameters: node.value.typeParameters !== undefined,
      isGenerator: node.value.generator,
      isAsync: node.value.async,
      isOptional: node.optional,
      returnType: node.value.returnType,
    });
  }

  /** @param {TSESTree.TSMethodSignature} node a getter or method of an interface or a type literal */
  reportSignature(node) {
    if (node.kind === 'set') {
      return;
    }
    this.check({
      key: node.key,
      computed: node.computed,
      kind: node.kind,
      params: node.params,
      hasTypeParameters: node.typeParameters !== undefined,
      isGenerator: false,
      isAsync: false,
      isOptional: node.optional,
      returnType: node.returnType,
    });
  }

  /** @param {TSESTree.Property} node a getter or method of an object literal */
  reportObjectMember(node) {
    if (node.value.type !== 'FunctionExpression' || node.kind === 'set') {
      return;
    }
    if (node.kind !== 'get' && !node.method) {
      return;
    }
    this.check({
      key: node.key,
      computed: node.computed,
      kind: node.kind === 'get' ? 'get' : 'method',
      params: node.value.params,
      hasTypeParameters: node.value.typeParameters !== undefined,
      isGenerator: node.value.generator,
      isAsync: node.value.async,
      isOptional: false,
      returnType: node.value.returnType,
    });
  }

  /** @param {MemberShape} member */
  check(member) {
    const name = this.declaredName(member);
    if (name === null) {
      return;
    }
    if (member.kind === 'get') {
      this.checkGetter(member.key, name, member.returnType);
    } else if (this.isBareMethod(member) && this.isQuestion(name)) {
      this.context.report({
        node: member.key,
        messageId: 'shouldBeGetter',
        data: { name },
        suggest: this.canSuggestGetter(member) ? [this.getterSuggestion(member.key, name)] : [],
      });
    }
  }

  /**
   * A suggestion, not a fix: callers have to change from `isReady()` to `isReady`, and the
   * rule sees one file. A getter cannot be `async` or optional.
   * @param {MemberShape} member
   */
  canSuggestGetter({ isAsync, isOptional }) {
    return !isAsync && !isOptional;
  }

  /**
   * @param {TSESTree.Node} key
   * @param {string} name
   * @returns {TSESLint.ReportSuggestionArray<QuestionGetterMessageId>[number]}
   */
  getterSuggestion(key, name) {
    return { messageId: 'convertToGetter', data: { name }, fix: (fixer) => fixer.insertTextBefore(key, 'get ') };
  }

  /**
   * @param {TSESTree.Node} key
   * @param {string} name
   * @param {TSESTree.TSTypeAnnotation | undefined} returnType
   */
  checkGetter(key, name, returnType) {
    // Without a written return type the rule cannot tell what the getter answers with.
    if (returnType === undefined) {
      return;
    }
    const isQuestion = this.isQuestion(name);
    const isBoolean = this.isBoolean(returnType.typeAnnotation);
    if (isBoolean && !isQuestion) {
      this.context.report({
        node: key,
        messageId: 'notQuestion',
        data: { name, prefixes: this.prefixes.map((prefix) => `\`${prefix}\``).join(', ') },
      });
    } else if (!isBoolean && isQuestion) {
      this.context.report({
        node: key,
        messageId: 'notBoolean',
        data: { name, type: this.context.sourceCode.getText(returnType.typeAnnotation) },
      });
    }
  }

  /**
   * The name a member is declared with; null for a computed key or a string or number key.
   * @param {MemberShape} member
   * @returns {string | null}
   */
  declaredName({ key, computed }) {
    if (computed) {
      return null;
    }
    if (key.type === 'Identifier') {
      return key.name;
    }
    return key.type === 'PrivateIdentifier' ? `#${key.name}` : null;
  }

  /**
   * A method that has nothing to compute from but `this`, and that a getter could replace.
   * A generator and a method that returns a type predicate cannot be a getter.
   * @param {MemberShape} member
   */
  isBareMethod({ params, hasTypeParameters, isGenerator, returnType }) {
    return (
      params.length === 0 &&
      !hasTypeParameters &&
      !isGenerator &&
      returnType?.typeAnnotation.type !== 'TSTypePredicate'
    );
  }

  /**
   * Whether the name starts with a question word followed by a capital: `isEmpty`, `_canPop`
   * and `#hasError` do, `issue` and `cancel` do not.
   * @param {string} name
   */
  isQuestion(name) {
    const bare = name.replace(/^[_#$]+/, '');
    return this.prefixes.some((prefix) => {
      if (bare.length <= prefix.length || !bare.startsWith(prefix)) {
        return false;
      }
      const next = bare.charAt(prefix.length);
      return next !== next.toLowerCase();
    });
  }

  /**
   * Whether the type is `boolean` or `Promise<boolean>`, with `null` or `undefined` allowed
   * in either place: an async yes-or-no is still a yes-or-no, and `null` means unknown.
   * @param {TSESTree.TypeNode} type
   */
  isBoolean(type) {
    const members = this.nonEmptyMembers(type);
    return (
      members.length > 0 &&
      members.every((member) => this.isBoolKind(member) || this.isPromiseOfBoolean(member))
    );
  }

  /** @param {TSESTree.TypeNode} type */
  isPromiseOfBoolean(type) {
    if (
      type.type !== 'TSTypeReference' ||
      type.typeName.type !== 'Identifier' ||
      type.typeName.name !== 'Promise'
    ) {
      return false;
    }
    const argument = type.typeArguments?.params;
    if (argument?.length !== 1) {
      return false;
    }
    const members = this.nonEmptyMembers(argument[0]);
    return members.length > 0 && members.every((member) => this.isBoolKind(member));
  }

  /** @param {TSESTree.TypeNode} type */
  isBoolKind(type) {
    if (type.type === 'TSBooleanKeyword') {
      return true;
    }
    return (
      type.type === 'TSLiteralType' &&
      type.literal.type === 'Literal' &&
      typeof type.literal.value === 'boolean'
    );
  }

  /**
   * The members of a union without `null` and `undefined`; the type itself when it is not a union.
   * @param {TSESTree.TypeNode} type
   * @returns {TSESTree.TypeNode[]}
   */
  nonEmptyMembers(type) {
    const members = type.type === 'TSUnionType' ? type.types : [type];
    return members.filter(
      (member) => member.type !== 'TSNullKeyword' && member.type !== 'TSUndefinedKeyword',
    );
  }
}

/** @type {TSESLint.RuleModule<QuestionGetterMessageId, [QuestionGetterOptions?]>} */
export default {
  meta: {
    type: 'suggestion',
    hasSuggestions: true,
    docs: {
      description:
        'Name a boolean getter as a question (isXxx, canXxx, hasXxx, wasXxx), and use those names only for boolean getters',
      url: 'https://github.com/kai-tw/eslint-config/blob/main/docs/rules/require-question-getter.md',
    },
    schema: [
      {
        type: 'object',
        properties: {
          prefixes: { type: 'array', items: { type: 'string', minLength: 1 }, minItems: 1, uniqueItems: true },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      notQuestion:
        "Boolean getter '{{name}}' should be named as a question: start it with {{prefixes}}.",
      notBoolean:
        "'{{name}}' is named as a yes-or-no question but returns `{{type}}`. Return `boolean`, or rename it.",
      shouldBeGetter:
        "`{{name}}()` takes no arguments and is named as a yes-or-no question, so it should be a boolean getter: `get {{name}}`.",
      convertToGetter: 'Make `{{name}}` a getter. Callers read it as `{{name}}`, without the call.',
    },
  },
  create(context) {
    const reporter = new QuestionGetterReporter(context);
    return {
      MethodDefinition: (node) => reporter.reportClassMember(node),
      TSAbstractMethodDefinition: (node) => reporter.reportClassMember(node),
      TSMethodSignature: (node) => reporter.reportSignature(node),
      'ObjectExpression > Property': (node) => reporter.reportObjectMember(node),
    };
  },
};
