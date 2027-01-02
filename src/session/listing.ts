import type { SessionInfo, Standing } from '../wire/types.ts';

/** Sessions listed together. */
export interface Group {
  key: string;
  title: string;
  /** The folder of the workspace, or `null` for the chats. */
  project: string | null;
  /** The repository inside the workspace, from its folder, or `null` for the workspace itself. */
  repository: string | null;
  /** The folder a repository is in, from what holds it, ending in a slash, or nothing when it is directly in it. */
  folder: string;
  /** How deep a repository is inside the workspace, from 1, or 0 for the workspace itself. */
  depth: number;
  data: SessionInfo[];
}

/** The most characters a title made from a prompt has. */
const TITLE = 40;

/** How soon a standing needs the reader, the soonest first. */
const URGENCY: Record<Standing, number> = { waiting: 0, working: 1, idle: 2 };

/** The place of `info` among sessions by how it stands. */
function urgency(info: SessionInfo): number {
  return URGENCY[info.standing ?? 'idle'];
}

/**
 * Groups sessions by their workspace and the repository inside it they work in.
 * In each group those that wait for the reader come first, then the ones at
 * work, then the latest changed. Sessions of a folder that is no longer a
 * workspace are left out, as on the desktop.
 *
 * @param sessions - The sessions to list.
 * @param projects - The folders of the workspaces, which are listed with or without sessions.
 * @param repositories - The paths of the repositories inside each workspace, from its folder, each before those inside it.
 * @returns The groups: the chats when there are any, then every workspace, each followed by its repositories.
 */
export function grouped(
  sessions: readonly SessionInfo[],
  projects: readonly string[],
  repositories: Readonly<Record<string, readonly string[]>>,
): Group[] {
  const sorted = [...sessions].sort(
    (one, other) => urgency(one) - urgency(other) || other.updated - one.updated,
  );
  const chats = sorted.filter(({ chat }) => chat);
  const others = sorted.filter(({ chat }) => !chat);
  const groups = projects.flatMap((project): Group[] => {
    const paths = repositories[project] ?? [];
    const members = others.filter(({ repository }) => repository === project);
    const listed = ({ submodule }: SessionInfo) => !!submodule && paths.includes(submodule);
    return [
      {
        key: `project:${project}`,
        title: nameOf(project),
        project,
        repository: null,
        folder: '',
        depth: 0,
        data: members.filter((info) => !listed(info)),
      },
      ...paths.map((path) => ({
        key: `repository:${project}:${path}`,
        project,
        repository: path,
        ...placed(path, paths),
        data: members.filter(({ submodule }) => submodule === path),
      })),
    ];
  });
  return chats.length > 0
    ? [
        {
          key: 'chats',
          title: 'Chats',
          project: null,
          repository: null,
          folder: '',
          depth: 0,
          data: chats,
        },
        ...groups,
      ]
    : groups;
}

/** What the repository at `path` is called, the folder it is in from the repository of `paths` around it, and how many of them are around it, itself included. */
function placed(path: string, paths: readonly string[]): Pick<Group, 'title' | 'folder' | 'depth'> {
  const around = paths.filter((held) => path.startsWith(`${held}/`));
  const nearest = Math.max(0, ...around.map((held) => held.length + 1));
  const title = nameOf(path);
  return {
    title,
    folder: path.slice(nearest, -title.length),
    depth: around.length + 1,
  };
}

/**
 * Groups sessions by the day they last changed on, the latest changed first.
 *
 * @param sessions - The sessions.
 * @param now - The time now, in milliseconds since the epoch.
 * @returns The groups that hold any: today, yesterday and earlier, by the phone's calendar.
 */
export function byDay(
  sessions: readonly SessionInfo[],
  now: number,
): { title: string; data: SessionInfo[] }[] {
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  const today = midnight.getTime();
  const yesterday = midnight.setDate(midnight.getDate() - 1);
  const sorted = [...sessions].sort((one, other) => other.updated - one.updated);
  return [
    { title: 'Today', data: sorted.filter(({ updated }) => updated >= today) },
    {
      title: 'Yesterday',
      data: sorted.filter(({ updated }) => updated >= yesterday && updated < today),
    },
    { title: 'Earlier', data: sorted.filter(({ updated }) => updated < yesterday) },
  ].filter(({ data }) => data.length > 0);
}

/**
 * What a folder is called.
 *
 * @param path - The folder.
 * @returns The last name in its path, or the path when it has none.
 */
export function nameOf(path: string): string {
  return path.split(/[\\/]/).findLast(Boolean) ?? path;
}

/**
 * What the project of a session is called.
 *
 * @param info - The session.
 * @returns The name of the project's folder, with the repository inside it the
 * session works in, or `Chat` for a session without one.
 */
export function projectOf(info: SessionInfo): string {
  return info.chat ? 'Chat' : [nameOf(info.repository), info.submodule].filter(Boolean).join('/');
}

/**
 * What a session is called until its agent names it: the first line of its
 * prompt, cut at a word when it is long.
 *
 * @param prompt - The first prompt.
 * @returns The title.
 */
export function titleOf(prompt: string): string {
  const line = prompt.trim().split('\n')[0]?.trim() ?? '';
  const letters = [...line];
  if (letters.length <= TITLE) {
    return line;
  }
  const cut = letters.slice(0, TITLE).join('');
  const space = cut.lastIndexOf(' ');
  return space > 0 ? cut.slice(0, space) : cut;
}

/**
 * The folder a folder is in.
 *
 * @param path - The absolute path of the folder.
 * @returns The path of the one around it, or `null` for the outermost.
 */
export function parentOf(path: string): string | null {
  const cut = path.search(/[\\/][^\\/]+[\\/]?$/);
  return cut < 0 ? null : path.slice(0, cut + 1).replace(/(?<=[^:\\/])[\\/]$/, '');
}

/**
 * The path of a folder inside another.
 *
 * @param path - The absolute path of the outer folder.
 * @param name - The name of the inner one.
 * @returns The path of the inner one.
 */
export function inside(path: string, name: string): string {
  const slash = path.includes('\\') ? '\\' : '/';
  return /[\\/]$/.test(path) ? path + name : path + slash + name;
}

/**
 * How long ago something was, in a few words.
 *
 * @param then - When it was, in milliseconds since the epoch.
 * @param now - The time now, in the same terms.
 * @returns Such as `just now`, `5m ago`, `3h ago` or `2d ago`.
 */
export function ago(then: number, now: number): string {
  const minutes = Math.floor((now - then) / 60_000);
  if (minutes < 1) {
    return 'just now';
  }
  if (minutes < 60) {
    return `${minutes}m ago`;
  }
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
}
