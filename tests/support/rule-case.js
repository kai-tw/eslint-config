import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';

/**
 * Runs one RuleTester case against one rule module of this package.
 *
 * Under node:test there is no global `describe` or `it`, so RuleTester runs the
 * case synchronously and throws on a mismatch, which fails the calling test.
 * The module is imported per case, so a missing module fails every case on its own.
 */
export class RuleCase {
  /** @param {string} ruleName the rule's file name under `src/rules/`, without `.js` */
  constructor(ruleName) {
    this.ruleName = ruleName;
    this.moduleUrl = new URL(`../../src/rules/${ruleName}.js`, import.meta.url);
    this.tester = new RuleTester({ languageOptions: { parser: tseslint.parser } });
  }

  /** @param {import('eslint').RuleTester.ValidTestCase} testCase */
  async validAsync(testCase) {
    this.tester.run(this.ruleName, await this.loadRuleAsync(), { valid: [testCase], invalid: [] });
  }

  /** @param {import('eslint').RuleTester.InvalidTestCase} testCase */
  async invalidAsync(testCase) {
    this.tester.run(this.ruleName, await this.loadRuleAsync(), { valid: [], invalid: [testCase] });
  }

  /** @returns {Promise<import('eslint').Rule.RuleModule>} */
  async loadRuleAsync() {
    const ruleModule = await import(this.moduleUrl.href);
    return ruleModule.default;
  }
}
