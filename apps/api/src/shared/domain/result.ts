export interface ResultMatcher<T, E, R> {
  ok: (value: T) => R;
  err: (error: E) => R;
}

export class Ok<T, E = never> {
  readonly kind = 'ok' as const;

  constructor(readonly value: T) {}

  isOk(): this is Ok<T, E> {
    return true;
  }

  isErr(): this is Err<T, E> {
    return false;
  }

  map<U>(fn: (value: T) => U): Result<U, E> {
    return new Ok(fn(this.value));
  }

  mapErr<F>(_fn: (error: E) => F): Result<T, F> {
    return new Ok(this.value);
  }

  andThen<U, F>(fn: (value: T) => Result<U, F>): Result<U, E | F> {
    return fn(this.value);
  }

  match<R>(matcher: ResultMatcher<T, E, R>): R {
    return matcher.ok(this.value);
  }

  unwrapOr(_fallback: T): T {
    return this.value;
  }
}

export class Err<T, E> {
  readonly kind = 'err' as const;

  constructor(readonly error: E) {}

  isOk(): this is Ok<T, E> {
    return false;
  }

  isErr(): this is Err<T, E> {
    return true;
  }

  map<U>(_fn: (value: T) => U): Result<U, E> {
    return new Err(this.error);
  }

  mapErr<F>(fn: (error: E) => F): Result<T, F> {
    return new Err(fn(this.error));
  }

  andThen<U, F>(_fn: (value: T) => Result<U, F>): Result<U, E | F> {
    return new Err(this.error);
  }

  match<R>(matcher: ResultMatcher<T, E, R>): R {
    return matcher.err(this.error);
  }

  unwrapOr(fallback: T): T {
    return fallback;
  }
}

export type Result<T, E> = Ok<T, E> | Err<T, E>;

export const ok = <T, E = never>(value: T): Result<T, E> => new Ok(value);

export const err = <T = never, E = unknown>(error: E): Result<T, E> => new Err(error);

type Awaitable<T> = T | PromiseLike<T>;

export class AsyncResult<T, E> implements PromiseLike<Result<T, E>> {
  private constructor(private readonly promise: Promise<Result<T, E>>) {}

  static from<T, E>(result: Awaitable<Result<T, E>>): AsyncResult<T, E> {
    return new AsyncResult(Promise.resolve(result));
  }

  static fromPromise<T, E>(promise: Promise<T>, onError: (cause: unknown) => E): AsyncResult<T, E> {
    return new AsyncResult(
      promise.then(
        (value) => ok<T, E>(value),
        (cause: unknown) => err<T, E>(onError(cause)),
      ),
    );
  }

  map<U>(fn: (value: T) => Awaitable<U>): AsyncResult<U, E> {
    return new AsyncResult(
      this.promise.then(async (result) =>
        result.isOk() ? ok<U, E>(await fn(result.value)) : err<U, E>(result.error),
      ),
    );
  }

  mapErr<F>(fn: (error: E) => F): AsyncResult<T, F> {
    return new AsyncResult(this.promise.then((result) => result.mapErr(fn)));
  }

  andThen<U, F>(fn: (value: T) => Awaitable<Result<U, F>>): AsyncResult<U, E | F> {
    return new AsyncResult(
      this.promise.then((result): Awaitable<Result<U, E | F>> =>
        result.isOk() ? fn(result.value) : err<U, E | F>(result.error),
      ),
    );
  }

  orElse<F>(fn: (error: E) => Awaitable<Result<T, F>>): AsyncResult<T, F> {
    return new AsyncResult(
      this.promise.then((result): Awaitable<Result<T, F>> =>
        result.isOk() ? ok<T, F>(result.value) : fn(result.error),
      ),
    );
  }

  match<R>(matcher: ResultMatcher<T, E, R>): Promise<R> {
    return this.promise.then((result) => result.match(matcher));
  }

  then<TResult1 = Result<T, E>, TResult2 = never>(
    onfulfilled?: ((value: Result<T, E>) => Awaitable<TResult1>) | null,
    onrejected?: ((reason: unknown) => Awaitable<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    return this.promise.then(onfulfilled, onrejected);
  }
}
