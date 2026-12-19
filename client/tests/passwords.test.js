import { test } from 'node:test';
import assert from 'node:assert/strict';
import { passwordError } from '../src/lib/passwords.js';

test('account passwords accept phrases with spaces and respect the UTF-8 byte limit', () => {
  assert.ok(passwordError('a'.repeat(14)));
  assert.ok(passwordError(' '.repeat(15)));
  assert.equal(passwordError('a longer phrase'), '');
  assert.equal(passwordError('é'.repeat(36)), '');
  assert.ok(passwordError('é'.repeat(37)));
});

test('meeting passcodes are optional and do not silently trim spaces', () => {
  assert.equal(passwordError('', true), '');
  assert.equal(passwordError('012345', true), '');
  assert.ok(passwordError('12345', true));
  assert.ok(passwordError('123456 ', true));
  assert.ok(passwordError('      ', true));
});
