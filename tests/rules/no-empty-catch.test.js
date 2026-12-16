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
  ['an empty catch with a parameter named _', 'try { run(); } catch (_) { }', droppedError],
  ['an empty catch with a comment', 'try { run(); } catch {\n  // The lantern may already be out.\n}', droppedError],
  ['a catch that only returns', 'try { run(); } catch (error) { return; }', droppedError],
  ['a catch that only returns undefined', 'try { run(); } catch (_error) { return undefined; }', droppedError],
  ['a catch that only returns void', 'try { run(); } catch { return void 0; }', droppedError],
  ['an empty catch in a catch that handles the error', 'try { run(); } catch (error) { report(error); try { retry(); } catch (second) { } }', droppedError],
  ['a .catch() with an empty arrow function', 'load().catch(() => {});', droppedRejection],
  ['a .catch() with an empty function', 'load().catch(function () {});', droppedRejection],
  ['a .catch() that gives back undefined', 'load().catch((_error) => undefined);', droppedRejection],
  ['a .catch() that gives back void', 'load().catch(() => void 0);', droppedRejection],
  ['a .catch() whose block only returns', 'load().catch((error) => { return; });', droppedRejection],
  ['a .catch() with an empty block and a comment', 'load().catch(() => {\n  // The lantern may already be out.\n});', droppedRejection],
  ['an optional ?.catch()', 'load()?.catch(() => {});', droppedRejection],
];

/** @type {[string, string][]} title, code */
const validCases = [
  ['a catch that logs the error', 'try { run(); } catch (error) { report(error); }'],
  ['a catch that rethrows', 'try { run(); } catch (error) { throw error; }'],
  ['a catch that passes the error as a cause', 'try { run(); } catch (error) { throw new LanternError("out", { cause: error }); }'],
  ['a catch that answers with a value', 'try { run(); } catch (error) { return null; }'],
  ['a catch without a parameter that answers with a value', 'try { run(); } catch { return false; }'],
  ['a catch that does something else', 'try { run(); } catch { retry(); }'],
  ['a catch that logs and then returns', 'try { run(); } catch (error) { report(error); return; }'],
  ['a try with a finally and no catch', 'try { run(); } finally { close(); }'],
  ['an empty function body', 'class Lantern { light() { } }'],
  ['an empty if block', 'if (ready) { }'],
  ['a .catch() that logs the error', 'load().catch((error) => report(error));'],
  ['a .catch() that answers with a value', 'load().catch(() => null);'],
  ['a .catch() that rethrows', 'load().catch((error) => { throw wrap(error); });'],
  ['a .catch() with a handler passed by name', 'load().catch(report);'],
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
