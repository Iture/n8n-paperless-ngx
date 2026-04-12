/**
 * Jest setup file executed after the test framework is installed.
 * Patches jest-mock-extended's calledWith matching to use Jest's deep equality
 * (via @jest/expect-utils `equals`) instead of strict reference equality (===).
 * This allows calledWith({}) to match any call where the argument is deeply equal to {}.
 */
import { equals } from '@jest/expect-utils';

// Patch jest-mock-extended's CalledWithFn module to use deep equality
const calledWithFnModule = require('jest-mock-extended/lib/CalledWithFn');

// Store a reference to the original calledWithFn factory
const originalCalledWithFn = calledWithFnModule.calledWithFn;

/**
 * Replacement for jest-mock-extended's internal checkCalledWith that uses
 * deep equality (Jest's `equals`) for non-Matcher, non-asymmetric arguments.
 */
function checkCalledWithDeepEqual(
  calledWithStack: Array<{ args: unknown[]; calledWithFn: (...args: unknown[]) => unknown }>,
  actualArgs: unknown[],
  fallbackMockImplementation: ((...args: unknown[]) => unknown) | undefined,
): unknown {
  const { Matcher } = require('jest-mock-extended/lib/Matchers');

  function isJestAsymmetricMatcher(obj: unknown): obj is { asymmetricMatch: (val: unknown) => boolean } {
    return (
      !!obj &&
      typeof obj === 'object' &&
      'asymmetricMatch' in (obj as object) &&
      typeof (obj as Record<string, unknown>).asymmetricMatch === 'function'
    );
  }

  const calledWithInstance = calledWithStack.find((instance) =>
    instance.args.every((matcher, i) => {
      if (matcher instanceof Matcher) {
        return (matcher as unknown as { asymmetricMatch: (val: unknown) => boolean }).asymmetricMatch(actualArgs[i]);
      }
      if (isJestAsymmetricMatcher(matcher)) {
        return (matcher as unknown as { asymmetricMatch: (val: unknown) => boolean }).asymmetricMatch(actualArgs[i]);
      }
      // Use deep equality instead of strict reference equality
      return equals(actualArgs[i], matcher);
    }),
  );

  return calledWithInstance
    ? calledWithInstance.calledWithFn(...actualArgs)
    : fallbackMockImplementation && fallbackMockImplementation(...actualArgs);
}

// Replace the calledWithFn factory with a patched version
calledWithFnModule.calledWithFn = function patchedCalledWithFn(
  options: { fallbackMockImplementation?: (...args: unknown[]) => unknown } = {},
) {
  const { fallbackMockImplementation } = options;
  const { jest: jestGlobal } = require('@jest/globals');
  const fn = jestGlobal.fn(fallbackMockImplementation);
  let calledWithStack: Array<{ args: unknown[]; calledWithFn: (...args: unknown[]) => unknown }> = [];

  fn.calledWith = (...args: unknown[]) => {
    const calledWithFn = jestGlobal.fn(fallbackMockImplementation);
    const mockImplementation = fn.getMockImplementation();
    if (!mockImplementation || mockImplementation === fallbackMockImplementation) {
      fn.mockImplementation((...callArgs: unknown[]) =>
        checkCalledWithDeepEqual(calledWithStack, callArgs, fallbackMockImplementation),
      );
      calledWithStack = [];
    }
    calledWithStack.unshift({ args, calledWithFn });
    return calledWithFn;
  };

  return fn;
};

// Patch the default export as well
calledWithFnModule.default = calledWithFnModule.calledWithFn;

// Suppress the unused variable warning for originalCalledWithFn
void originalCalledWithFn;
