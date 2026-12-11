import { test } from 'node:test';
import { RuleCase } from '../support/rule-case.js';

const rule = new RuleCase('no-empty-catch');

const filename = 'src/domain/lantern.ts';
const emptyCatch = { messageId: 'emptyCatch' };

/** @type {[string, string][]} title, code */
const invalidCases = [
  ['an empty catch with a parameter', 'try { run(); } catch (error) { }'],
  ['an empty catch without a parameter', 'try { run(); } catch { }'],
  ['an empty catch with a finally', 'try { run(); } catch (error) { } finally { close(); }'],
  ['an empty catch in a method', 'class Lantern { light() { try { run(); } catch (error) { } } }'],
  ['an empty catch with a typed parameter', 'try { run(); } catch (error: unknown) { }'],
  ['an empty catch with a name that only contains an underscore', 'try { run(); } catch (error_) { }'],
  ['an empty catch with a destructured parameter', 'try { run(); } catch ({ message }) { }'],
  ['an empty catch inside a catch that handles the error', 'try { run(); } catch (error) { try { retry(); } catch (second) { } }'],
];

/** @type {[string, string][]} title, code */
const validCases = [
  ['a catch that handles the error', 'try { run(); } catch (error) { report(error); }'],
  ['a catch that rethrows', 'try { run(); } catch (error) { throw wrap(error); }'],
  ['a catch with a line comment', 'try { run(); } catch (error) {\n  // The lantern may already be out.\n}'],
  ['a catch with a block comment', 'try { run(); } catch { /* already out */ }'],
  ['a catch with a parameter named _', 'try { run(); } catch (_) { }'],
  ['a catch with a parameter named _error', 'try { run(); } catch (_error) { }'],
  ['a catch with a typed parameter named _error', 'try { run(); } catch (_error: unknown) { }'],
  ['a try with a finally and no catch', 'try { run(); } finally { close(); }'],
  ['an empty function body', 'class Lantern { light() { } }'],
  ['an empty if block', 'if (ready) { }'],
];

for (const [title, code] of invalidCases) {
  test(`reports ${title}`, async () => {
    await rule.invalidAsync({ code, filename, errors: [emptyCatch] });
  });
}

for (const [title, code] of validCases) {
  test(`does not report ${title}`, async () => {
    await rule.validAsync({ code, filename });
  });
}
