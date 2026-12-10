import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';

/**
 * A TypeScript project of real files in a temporary folder, linted with one config of the
 * package and the type information a consumer sets up with `parserOptions.projectService`.
 * The rules that read types need it, and they cannot read a file that does not exist.
 */
export class TypedProject {
  /** @param {string} configName key of the package's `configs` */
  constructor(configName) {
    this.configName = configName;
    /** @type {string | null} */
    this.root = null;
  }

  /** The messages ESLint reports for the code, written to the path inside the project. */
  async lintAsync(/** @type {string} */ relativePath, /** @type {string} */ code) {
    const root = await this.createRootAsync();
    const filePath = join(root, relativePath);
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, code);
    const { default: plugin } = await import('@kai-tw/eslint-config');
    const eslint = new ESLint({
      cwd: root,
      overrideConfigFile: true,
      overrideConfig: [
        tseslint.configs.base,
        {
          files: ['**/*.ts', '**/*.tsx'],
          languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: root } },
        },
        ...[plugin.configs[this.configName]].flat(),
      ],
    });
    const [result] = await eslint.lintFiles([filePath]);
    assert.deepEqual(result.messages.filter((message) => message.fatal), []);
    return result.messages;
  }

  async closeAsync() {
    if (this.root !== null) {
      await rm(this.root, { recursive: true, force: true });
    }
  }

  /** @returns {Promise<string>} */
  async createRootAsync() {
    if (this.root !== null) {
      return this.root;
    }
    this.root = await mkdtemp(join(tmpdir(), 'kai-tw-eslint-config-typed-'));
    const compilerOptions = {
      strict: true,
      target: 'es2023',
      module: 'nodenext',
      moduleResolution: 'nodenext',
      noEmit: true,
      jsx: 'preserve',
    };
    await writeFile(
      join(this.root, 'tsconfig.json'),
      JSON.stringify({ compilerOptions, include: ['src'] }),
    );
    return this.root;
  }
}
