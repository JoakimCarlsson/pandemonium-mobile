import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';

import { Folders } from '../../components/Folders.tsx';
import { repositoryName } from '../../session/cloning.ts';
import { useServer } from '../../session/ServerProvider.tsx';

/**
 * The screen that picks the folder the repository its address names is cloned
 * into, clones it there and adds it as a workspace. Leaving the screen does not
 * stop the clone.
 *
 * @returns The screen.
 */
export default function Into() {
  const { url } = useLocalSearchParams<{ url: string }>();
  const { workbench } = useServer();
  const shown = useRef(true);
  const name = repositoryName(url);

  useEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);

  return (
    <Folders
      label={(folder) => `Clone ${name} into ${folder}`.trim()}
      working={`Cloning ${name}…`}
      onPick={async (under) => {
        const project = await workbench?.clone(url, under);
        if (project && shown.current) {
          router.dismissAll();
          router.push({ pathname: '/new', params: { project } });
        }
      }}
    />
  );
}
