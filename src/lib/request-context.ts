export interface RequestContextStore {
  requestId?: string;
}

interface AsyncLocalStorageLike<T> {
  run<R>(store: T, callback: () => R): R;
  getStore(): T | undefined;
}

function createStorage(): AsyncLocalStorageLike<RequestContextStore> | null {
  if (typeof window !== "undefined") {
    return null;
  }
  const proc = globalThis.process as unknown as
    | { getBuiltinModule?: (id: string) => unknown }
    | undefined;
  const mod = proc?.getBuiltinModule?.("node:async_hooks") as
    | { AsyncLocalStorage?: new <T>() => AsyncLocalStorageLike<T> }
    | undefined;
  if (mod?.AsyncLocalStorage) {
    return new mod.AsyncLocalStorage<RequestContextStore>();
  }
  return null;
}

const storage = createStorage();

export function runWithRequestContext<T>(
  ctx: RequestContextStore,
  fn: () => T,
): T {
  if (!storage) {
    return fn();
  }
  return storage.run(ctx, fn);
}

export function getRequestId(): string | undefined {
  return storage?.getStore()?.requestId;
}
