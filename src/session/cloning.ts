import { nameOf } from './listing.ts';

/**
 * Tells whether `text` is written as the address of a repository rather than
 * as words to search for.
 *
 * @param text - What the reader typed.
 * @returns Whether git can be asked to clone it.
 */
export function isAddress(text: string): boolean {
  const address = text.trim();
  return address.includes('://') || address.startsWith('git@') || address.endsWith('.git');
}

/**
 * What the repository at an address is called.
 *
 * @param address - The address, such as `git@github.com:owner/name.git`.
 * @returns The last name in it, without a `.git` ending.
 */
export function repositoryName(address: string): string {
  return nameOf(address.trim().replaceAll(':', '/')).replace(/\.git$/, '');
}

/**
 * Tells whether something has every word the reader searches for, in any case.
 *
 * @param typed - The words.
 * @param said - What is said about the thing, such as its name and description.
 * @returns Whether it matches.
 */
export function matches(typed: string, ...said: string[]): boolean {
  const all = said.join(' ').toLowerCase();
  return typed
    .toLowerCase()
    .split(/\s+/)
    .every((word) => all.includes(word));
}
