import { describe, expect, it, jest } from '@jest/globals';

import { AsyncResult, err, ok } from '../result.js';

describe('Result', () => {
  it('maps the value of an ok result', () => {
    expect(
      ok(2)
        .map((value) => value * 3)
        .unwrapOr(0),
    ).toBe(6);
  });

  it('skips map on an error result', () => {
    const mapper = jest.fn((value: number) => value * 3);

    const result = err<number, string>('boom').map(mapper);

    expect(mapper).not.toHaveBeenCalled();
    expect(result.isErr()).toBe(true);
  });

  it('chains steps with andThen and stops at the first error', () => {
    const half = (value: number) => (value % 2 === 0 ? ok(value / 2) : err('ODD'));

    expect(ok(8).andThen(half).andThen(half).unwrapOr(-1)).toBe(2);
    expect(ok(6).andThen(half).andThen(half).isErr()).toBe(true);
  });

  it('maps the error without touching ok values', () => {
    const mapped = err('not_found').mapErr((code) => code.toUpperCase());
    expect(mapped.isErr() && mapped.error).toBe('NOT_FOUND');
    expect(
      ok(1)
        .mapErr(() => 'never')
        .isOk(),
    ).toBe(true);
  });

  it('runs the matching branch', () => {
    const describe = (value: number) =>
      (value > 0 ? ok(value) : err('NEGATIVE')).match({
        ok: (n) => `ok:${n}`,
        err: (code) => `err:${code}`,
      });

    expect(describe(1)).toBe('ok:1');
    expect(describe(-1)).toBe('err:NEGATIVE');
  });

  it('exposes the value and error through type guards', () => {
    const success = ok('value');
    const failure = err<string, string>('ERROR');

    expect(success.isOk() && success.value).toBe('value');
    expect(failure.isErr() && failure.error).toBe('ERROR');
    expect(failure.unwrapOr('fallback')).toBe('fallback');
    expect(success.isErr()).toBe(false);
    expect(failure.isOk()).toBe(false);
  });
});

describe('AsyncResult', () => {
  const findUser = (id: string) =>
    AsyncResult.from(
      Promise.resolve(
        id === '1' ? ok({ id, name: 'Yesid' }) : err<never, string>('USER_NOT_FOUND'),
      ),
    );

  it('chains async steps and awaits to a Result', async () => {
    const result = await findUser('1')
      .map((user) => user.name)
      .andThen(async (name) => ok(`hello ${name}`));

    expect(result.unwrapOr('')).toBe('hello Yesid');
  });

  it('short circuits on the first failing step', async () => {
    const next = jest.fn(async () => ok('unreachable'));

    const result = await findUser('2').andThen(next);

    expect(next).not.toHaveBeenCalled();
    expect(result.isErr() && result.error).toBe('USER_NOT_FOUND');
  });

  it('accepts sync results in andThen and maps errors', async () => {
    const result = await findUser('2')
      .andThen((user) => ok(user.id))
      .mapErr((code) => ({ code }));

    expect(result.isErr() && result.error).toEqual({ code: 'USER_NOT_FOUND' });
  });

  it('wraps a promise, turning rejections into errors', async () => {
    const resolved = await AsyncResult.fromPromise(Promise.resolve(5), () => 'DB_ERROR');
    const rejected = await AsyncResult.fromPromise(
      Promise.reject(new Error('down')),
      () => 'DB_ERROR',
    );

    expect(resolved.unwrapOr(0)).toBe(5);
    expect(rejected.isErr() && rejected.error).toBe('DB_ERROR');
  });

  it('can match asynchronously', async () => {
    const message = await findUser('1').match({ ok: (user) => user.name, err: (code) => code });

    expect(message).toBe('Yesid');
  });
});

describe('AsyncResult.orElse', () => {
  it('recovers from an error and skips successful results', async () => {
    const recovered = await AsyncResult.from(err<number, string>('boom')).orElse((error) =>
      ok<number, string>(error.length),
    );
    const untouched = await AsyncResult.from(ok<number, string>(1)).orElse(() =>
      ok<number, string>(2),
    );

    expect(recovered.unwrapOr(0)).toBe(4);
    expect(untouched.unwrapOr(0)).toBe(1);
  });
});
