import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';

// The files these tests lint do not exist on disk, so the rules that read types have no
// type information to read. `TypedProject` lints them in a project of real files.
const typeAwareRulesOff = {
  '@typescript-eslint/no-floating-promises': 'off',
  '@typescript-eslint/no-unsafe-enum-comparison': 'off',
  '@typescript-eslint/prefer-nullish-coalescing': 'off',
  '@typescript-eslint/prefer-optional-chain': 'off',
  '@typescript-eslint/switch-exhaustiveness-check': 'off',
};

/**
 * The flat config a consumer writes: typescript-eslint's parser and plugin, a `files`
 * entry for TypeScript and JSX, the named configs of this package in the order given,
 * then the consumer's own objects.
 */
export class ConsumerConfig {
  /**
   * @param {string[]} configNames keys of the package's `configs`, spread in this order
   * @param {import('eslint').Linter.Config[]} consumerObjects objects placed after the package's configs
   */
  constructor(configNames, consumerObjects) {
    this.configNames = configNames;
    this.consumerObjects = consumerObjects;
    this.cwd = fileURLToPath(new URL('../..', import.meta.url));
  }

  /**
   * The rule's entry as ESLint computes it for the file, severity normalized to a number.
   * @param {string} filePath relative to the consumer's root
   * @param {string} ruleId
   */
  async ruleEntryAsync(filePath, ruleId) {
    const eslint = await this.createESLintAsync();
    const config = await eslint.calculateConfigForFile(filePath);
    return config.rules[ruleId];
  }

  /**
   * Every message ESLint reports for the code at the path. A parse error fails the test,
   * so a broken fixture is never read as "nothing reported".
   * @param {string} filePath relative to the consumer's root; the file need not exist
   * @param {string} code
   */
  async lintAsync(filePath, code) {
    const eslint = await this.createESLintAsync();
    const [result] = await eslint.lintText(code, { filePath });
    assert.deepEqual(result.messages.filter((message) => message.fatal), []);
    return result.messages;
  }

  /**
   * What `eslint --fix` makes of the code, with the messages that are left. ESLint fixes in
   * up to ten passes, so a fix that uncovers another is applied too.
   * @param {string} filePath relative to the consumer's root; the file need not exist
   * @param {string} code
   */
  async fixAsync(filePath, code) {
    const eslint = await this.createESLintAsync(true);
    const [result] = await eslint.lintText(code, { filePath });
    assert.deepEqual(result.messages.filter((message) => message.fatal), []);
    return { output: result.output ?? code, messages: result.messages };
  }

  /** @param {boolean} [fix] */
  async createESLintAsync(fix = false) {
    const { default: plugin } = await import('@kai-tw/eslint-config');
    const packageObjects = this.configNames.flatMap((name) => [plugin.configs[name]].flat());
    return new ESLint({
      cwd: this.cwd,
      fix,
      overrideConfigFile: true,
      overrideConfig: [
        tseslint.configs.base,
        { files: ['**/*.ts', '**/*.tsx', '**/*.jsx'] },
        ...packageObjects,
        { rules: typeAwareRulesOff },
        ...this.consumerObjects,
      ],
    });
  }
}
