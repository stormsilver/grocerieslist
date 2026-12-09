const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export function sortByName<T extends { name: string | null | undefined }>(a: T, b: T): number {
  return collator.compare((a.name ?? '').toUpperCase(), (b.name ?? '').toUpperCase());
}
