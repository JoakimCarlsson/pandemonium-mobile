import { router, useGlobalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';

import { feelDone, feelFailure } from '../haptics.ts';
import { nameOf } from '../session/listing.ts';
import { useServer } from '../session/ServerProvider.tsx';
import { Sheet, type Row } from './Sheet.tsx';

/**
 * The menu of a workspace: starts a session in it, or removes it from the
 * list. Removing it leaves its files and sessions on the computer, so nothing
 * is asked first.
 *
 * @param props - The folder of the workspace, what leads to another screen and
 * what closes the menu.
 * @returns The menu.
 */
export function WorkspaceMenu({
  project,
  go,
  onClose,
}: {
  project: string;
  go: (href: Href) => void;
  onClose: () => void;
}) {
  const { workbench } = useServer();
  const { project: shown } = useGlobalSearchParams<{ project?: string }>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  /** Removes the workspace, and leaves the page for a new session in it when that is shown. */
  const remove = async () => {
    setProblem(undefined);
    setBusy(true);
    try {
      await workbench?.removeProject(project);
      feelDone();
      onClose();
      if (shown === project) {
        router.dismissTo('/');
      }
    } catch (error) {
      feelFailure();
      setProblem(error instanceof Error ? error.message : 'The workspace could not be removed');
      setBusy(false);
    }
  };

  const rows: Row[] = [
    {
      key: 'new',
      name: 'New session',
      icon: 'add',
      onPick: () => {
        onClose();
        go({ pathname: '/new', params: { project } });
      },
    },
    {
      key: 'remove',
      name: 'Remove workspace',
      description: 'Its files and sessions stay on the computer',
      icon: 'remove-circle-outline',
      onPick: remove,
    },
  ];
  return (
    <Sheet
      title={nameOf(project)}
      detail={busy ? 'Working…' : problem}
      rows={busy ? [] : rows}
      onClose={onClose}
    />
  );
}
