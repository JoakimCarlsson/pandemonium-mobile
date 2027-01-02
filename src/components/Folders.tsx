import { useEffect, useState, type ReactElement } from 'react';
import { ActivityIndicator, FlatList, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { COLUMN } from '../layout.ts';
import { inside, nameOf, parentOf } from '../session/listing.ts';
import { useServer, useSnapshot } from '../session/ServerProvider.tsx';
import { useTheme } from '../theme.ts';
import type { Responses } from '../wire/types.ts';
import { Button, ConnectionBar, ListRow } from './controls.tsx';

/**
 * The folders of the computer, from the home folder on, to pick one from.
 *
 * @param props - What stands over the folders, what the button that picks the
 * folder with a name says, what is said while `onPick` is at work, and
 * `onPick`, which is given the path of the folder and whose failure is shown.
 * @returns The folders, filling the screen.
 */
export function Folders({
  header,
  label,
  working,
  onPick,
}: {
  header?: ReactElement;
  label: (name: string) => string;
  working: string;
  onPick: (path: string) => Promise<void>;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { workbench } = useServer();
  const connected = useSnapshot(({ connection }) => connection.state === 'ready');
  const [path, setPath] = useState('~');
  const [folder, setFolder] = useState<Responses['folders'] | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const parent = folder && parentOf(folder.path);

  useEffect(() => {
    if (!workbench || !connected) {
      return;
    }
    let left = false;
    workbench.client.request({ request: 'folders', path }).then(
      (found) => {
        if (!left) {
          setFolder(found);
          setProblem(null);
        }
      },
      (error: Error) => {
        if (!left) {
          setProblem(error.message);
        }
      },
    );
    return () => {
      left = true;
    };
  }, [workbench, connected, path]);

  /** Hands on the folder shown. */
  const pick = async (picked: string) => {
    setBusy(true);
    setProblem(null);
    try {
      await onPick(picked);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'The request failed');
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, width: '100%', maxWidth: COLUMN, alignSelf: 'center' }}>
      <ConnectionBar />
      {header}
      <Text style={{ color: theme.muted, fontSize: 14, paddingHorizontal: 20, paddingVertical: 8 }}>
        {folder?.path}
      </Text>
      <FlatList
        key={folder?.path}
        data={folder?.names}
        keyExtractor={(name) => name}
        ListHeaderComponent={
          parent ? (
            <ListRow
              icon="arrow-up"
              name={nameOf(parent)}
              disabled={busy}
              onPress={() => setPath(parent)}
            />
          ) : undefined
        }
        renderItem={({ item }) => (
          <ListRow
            icon="folder-outline"
            name={item}
            disabled={busy}
            onPress={() => folder && setPath(inside(folder.path, item))}
          />
        )}
        style={{ flex: 1 }}
      />
      <View style={{ padding: 20, paddingTop: 12, paddingBottom: 12 + insets.bottom, gap: 12 }}>
        {busy ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <ActivityIndicator size="small" color={theme.muted} />
            <Text
              accessibilityLiveRegion="polite"
              style={{ flex: 1, color: theme.muted, fontSize: 14 }}
            >
              {working}
            </Text>
          </View>
        ) : null}
        {problem ? (
          <Text accessibilityLiveRegion="polite" style={{ color: theme.danger, fontSize: 14 }}>
            {problem}
          </Text>
        ) : null}
        <Button
          label={label(folder ? nameOf(folder.path) : '')}
          variant="primary"
          disabled={!folder || busy || !connected}
          onPress={() => folder && pick(folder.path)}
        />
      </View>
    </View>
  );
}
