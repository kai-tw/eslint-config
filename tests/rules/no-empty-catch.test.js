import { test } from 'node:test';
import { RuleCase } from '../support/rule-case.js';

const rule = new RuleCase('no-empty-catch');

const filename = 'src/domain/lantern.ts';
const droppedError = { messageId: 'droppedError' };
const droppedRejection = { messageId: 'droppedRejection' };

/** @type {[string, string, { messageId: string }][]} title, code, the report */
const invalidCases = [
  ['an empty catch with a parameter', 'try { run(); } catch (error) { }', droppedError],
  ['an empty catch without a parameter', 'try { run(); } catch { }', droppedError],
  ['an empty catch with a finally', 'try { run(); } catch (error) { } finally { close(); }', droppedError],
  ['an empty catch in a method', 'class Lantern { light() { try { run(); } catch (error) { } } }', droppedError],
  ['an empty catch with a name that only contains an underscore', 'try { run(); } catch (error_) { }', droppedError],
  ['an empty catch with a destructured parameter', 'try { run(); } catch ({ message }) { }', droppedError],
  ['a catch that answers and never reads the error', 'try { run(); } catch (error) { return null; }', droppedError],
  ['a catch with no parameter that answers', 'try { run(); } catch { return null; }', droppedError],
  ['a catch that throws a new error without a cause', 'try { run(); } catch (error) { throw new LanternError(); }', droppedError],
  ['a catch with a comment and a statement that never reads the error', 'try { run(); } catch (error) {\n  // gone\n  retry();\n}', droppedError],
  ['a catch that reads another variable with the same name', 'try { run(); } catch (error) { const other = 1; report(other); }', droppedError],
  ['an empty catch in a catch that handles the error', 'try { run(); } catch (error) { report(error); try { retry(); } catch (second) { } }', droppedError],
  ['a .catch() with an empty arrow function', 'load().catch(() => {});', droppedRejection],
  ['a .catch() with an empty function', 'load().catch(function () {});', droppedRejection],
  ['a .catch() that never reads the error', 'load().catch((error) => null);', droppedRejection],
  ['a .catch() whose block answers and never reads the error', 'load().catch((error) => { return fallback; });', droppedRejection],
  ['an optional ?.catch()', 'load()?.catch(() => {});', droppedRejection],
];

/** @type {[string, string][]} title, code */
const validCases = [
  ['a catch that logs the error', 'try { run(); } catch (error) { report(error); }'],
  ['a catch that rethrows', 'try { run(); } catch (error) { throw error; }'],
  ['a catch that passes the error as a cause', 'try { run(); } catch (error) { throw new LanternError("out", { cause: error }); }'],
  ['a catch that reads one field of the error', 'try { run(); } catch (error) { report(error.message); }'],
  ['a catch that tests the error and rethrows the rest', 'try { run(); } catch (error) { if (error instanceof OutError) { return null; } throw error; }'],
  ['a catch that destructures and reads the error', 'try { run(); } catch ({ message }) { report(message); }'],
  ['a catch with a typed parameter that is read', 'try { run(); } catch (error: unknown) { report(error); }'],
  ['an empty catch with a line comment', 'try { run(); } catch (error) {\n  // The lantern may already be out.\n}'],
  ['an empty catch with a block comment', 'try { run(); } catch { /* already out */ }'],
  ['a catch with a parameter named _', 'try { run(); } catch (_) { }'],
  ['a catch with a parameter named _error that answers', 'try { run(); } catch (_error) { return null; }'],
  ['a catch with a typed parameter named _error', 'try { run(); } catch (_error: unknown) { }'],
  ['a try with a finally and no catch', 'try { run(); } finally { close(); }'],
  ['an empty function body', 'class Lantern { light() { } }'],
  ['an empty if block', 'if (ready) { }'],
  ['a .catch() that logs the error', 'load().catch((error) => report(error));'],
  ['a .catch() that rethrows', 'load().catch((error) => { throw wrap(error); });'],
  ['a .catch() with a handler passed by name', 'load().catch(report);'],
  ['a .catch() with a parameter named _', 'load().catch((_) => {});'],
  ['a .catch() with a parameter named _error that answers', 'load().catch((_error) => null);'],
  ['a .catch() with an empty block and a comment', 'load().catch(() => {\n  // The lantern may already be out.\n});'],
  ['a .catch() with a function that logs the error', 'load().catch(function (error) { report(error); });'],
  ['a .catch() with two arguments', 'catalog.catch(() => {}, 1);'],
  ['a method called catch with a non-function argument', 'cache.catch(key);'],
  ['a .then() with two handlers', 'load().then(use, () => {});'],
];

for (const [title, code, error] of invalidCases) {
  test(`reports ${title}`, async () => {
    await rule.invalidAsync({ code, filename, errors: [error] });
  });
}

for (const [title, code] of validCases) {
  test(`does not report ${title}`, async () => {
    await rule.validAsync({ code, filename });
  });
}
