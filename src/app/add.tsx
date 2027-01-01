import { router } from 'expo-router';

import { ListRow } from '../components/controls.tsx';
import { Folders } from '../components/Folders.tsx';
import { useServer } from '../session/ServerProvider.tsx';

/**
 * The screen that adds a workspace: a folder of the computer, or a repository
 * that is cloned first.
 *
 * @returns The screen.
 */
export default function Add() {
  const { workbench } = useServer();
  return (
    <Folders
      header={
        <ListRow
          icon="cloud-download-outline"
          name="Clone a repository"
          detail="From GitHub or any Git address"
          onPress={() => router.push('/clone')}
        />
      }
      label={(name) => `Add ${name}`.trim()}
      working="Adding the workspace…"
      onPick={async (project) => {
        await workbench?.addProject(project);
        router.replace({ pathname: '/new', params: { project } });
      }}
    />
  );
}
