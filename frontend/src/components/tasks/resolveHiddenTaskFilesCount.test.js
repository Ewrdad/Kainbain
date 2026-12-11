// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { resolveHiddenTaskFilesCount } from './resolveHiddenTaskFilesCount';

/***
 * MARK: resolveHiddenTaskFilesCount tests
 * @description Verifies the hidden-task-files count normalizer behind the
 *   docs-only review hint: real counts pass through, numeric strings are
 *   accepted, and every malformed value (missing, booleans, NaN, Infinity,
 *   negatives) fails safe to 0 so the page keeps its generic empty copy.
 ***/
describe('resolveHiddenTaskFilesCount', () => {
  test('passes a positive count through unchanged', () => {
    expect(resolveHiddenTaskFilesCount({ filteredTaskFilesCount: 2 })).toBe(2);
  });

  test('accepts a numeric string count', () => {
    expect(resolveHiddenTaskFilesCount({ filteredTaskFilesCount: '2' })).toBe(2);
  });

  test('floors a fractional count instead of rendering a fraction', () => {
    expect(resolveHiddenTaskFilesCount({ filteredTaskFilesCount: 2.9 })).toBe(2);
  });

  test('resolves a missing count to 0', () => {
    expect(resolveHiddenTaskFilesCount({})).toBe(0);
    expect(resolveHiddenTaskFilesCount({ filteredTaskFilesCount: undefined })).toBe(0);
    expect(resolveHiddenTaskFilesCount({ filteredTaskFilesCount: null })).toBe(0);
    expect(resolveHiddenTaskFilesCount()).toBe(0);
  });

  test('resolves zero and negative counts to 0', () => {
    expect(resolveHiddenTaskFilesCount({ filteredTaskFilesCount: 0 })).toBe(0);
    expect(resolveHiddenTaskFilesCount({ filteredTaskFilesCount: -2 })).toBe(0);
  });

  test('resolves non-numeric and non-finite counts to 0', () => {
    expect(resolveHiddenTaskFilesCount({ filteredTaskFilesCount: 'many' })).toBe(0);
    expect(resolveHiddenTaskFilesCount({ filteredTaskFilesCount: NaN })).toBe(0);
    expect(resolveHiddenTaskFilesCount({ filteredTaskFilesCount: Infinity })).toBe(0);
    expect(resolveHiddenTaskFilesCount({ filteredTaskFilesCount: true })).toBe(0);
    expect(resolveHiddenTaskFilesCount({ filteredTaskFilesCount: {} })).toBe(0);
  });
});
