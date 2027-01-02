/** A storage namespace tied to the authenticated account, never its mutable name. */
export function accountStoragePrefix(userId: string) {
  return `gauntlex:account:${encodeURIComponent(userId)}:`;
}
export function accountStorageKey(userId: string, kind: string, ...parts: string[]) {
  return accountStoragePrefix(userId) + [kind, ...parts.map(encodeURIComponent)].join(":");
}
/** Unscoped legacy data cannot be attributed to a particular account safely. */
export function accountKeys(storage: Pick<Storage,"length"|"key">, userId: string, kind?: string) {
  const prefix = kind ? accountStorageKey(userId, kind) + ":" : accountStoragePrefix(userId);
  return Array.from({length: storage.length}, (_,index) => storage.key(index)).filter((key): key is string => Boolean(key?.startsWith(prefix)));
}
