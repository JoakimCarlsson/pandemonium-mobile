import type { Change } from '../wire/types.ts';

/** The changes of one repository of a folder. */
export interface Changed {
  /** The repository, as a path from the folder, or `null` for the folder's own. */
  repository: string | null;
  changes: Change[];
}

/** The repository `change` is in, the innermost when one is inside another, or `null` for the folder's own. */
function homeOf({ submodule, repository }: Change): string | null {
  return submodule ?? repository ?? null;
}

/**
 * Groups changes by the repository they are in.
 *
 * @param changes - The files that differ in a folder.
 * @returns A group for each repository with changes: the folder's own first, then the others by name.
 */
export function byRepository(changes: readonly Change[]): Changed[] {
  const homes = [...new Set(changes.map(homeOf))];
  return homes
    .sort((one, other) => (one ?? '').localeCompare(other ?? ''))
    .map((repository) => ({
      repository,
      changes: changes.filter((change) => homeOf(change) === repository),
    }));
}

/**
 * The path of a changed file from the repository it is in.
 *
 * @param path - The path from the folder.
 * @param repository - The repository, as a path from the folder, or `null` for the folder's own.
 * @returns The path from the repository.
 */
export function pathIn(path: string, repository: string | null): string {
  return repository !== null && path.startsWith(`${repository}/`)
    ? path.slice(repository.length + 1)
    : path;
}
