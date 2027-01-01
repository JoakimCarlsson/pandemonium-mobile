import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ComponentProps } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConnectionBar, Field, ListRow } from '../../components/controls.tsx';
import { COLUMN } from '../../layout.ts';
import { isAddress, matches } from '../../session/cloning.ts';
import { useServer, useSnapshot } from '../../session/ServerProvider.tsx';
import type { Workbench } from '../../session/workbench.ts';
import { useTheme } from '../../theme.ts';

/** How long GitHub may take to list everything of an account, in milliseconds. */
const LISTING = 120_000;

/** An account or a repository to pick. */
interface Entry {
  key: string;
  icon: ComponentProps<typeof ListRow>['icon'];
  name: string;
  detail: string;
  onPick: () => void;
}

/** Goes on to the folder the repository at `url` is cloned into. */
function cloneFrom(url: string) {
  router.push({ pathname: '/clone/into', params: { url } });
}

/** Lists the GitHub accounts the computer can reach, or the repositories of `owner` when one is given. */
async function list(
  { client }: Workbench,
  owner: string | undefined,
  organization: boolean,
): Promise<Entry[]> {
  if (owner === undefined) {
    const { owners } = await client.request({ request: 'owners' }, LISTING);
    return owners.map((found) => ({
      key: found.login,
      icon: found.organization ? 'people-outline' : 'person-outline',
      name: found.login,
      detail: found.organization ? 'Organization' : 'Your account',
      onPick: () =>
        router.push({
          pathname: '/clone',
          params: { owner: found.login, organization: `${found.organization}` },
        }),
    }));
  }
  const { repositories } = await client.request(
    { request: 'repositories', owner, organization },
    LISTING,
  );
  return repositories.map(({ name, description, url, private: hidden }) => ({
    key: name,
    icon: hidden ? 'lock-closed-outline' : 'git-branch-outline',
    name,
    detail: [hidden ? 'Private' : '', description].filter(Boolean).join(' · '),
    onPick: () => cloneFrom(url),
  }));
}

/**
 * The screen that finds a repository to clone: among the GitHub accounts the
 * computer is signed in to, among the repositories of the one its address
 * names, or by an address typed.
 *
 * @returns The screen.
 */
export default function Clone() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { owner, organization } = useLocalSearchParams<{
    owner?: string;
    organization?: string;
  }>();
  const { workbench } = useServer();
  const connected = useSnapshot(({ connection }) => connection.state === 'ready');
  const [typed, setTyped] = useState('');
  const [found, setFound] = useState<Entry[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!workbench || !connected) {
      return;
    }
    let left = false;
    list(workbench, owner, organization === 'true').then(
      (entries) => {
        if (!left) {
          setFound(entries);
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
  }, [workbench, connected, owner, organization]);

  const address = typed.trim();
  const entries = (found ?? []).filter(({ name, detail }) => matches(typed, name, detail));
  const rows: Entry[] = isAddress(address)
    ? [
        {
          key: 'address',
          icon: 'link-outline',
          name: address,
          detail: 'Clone from this address',
          onPick: () => cloneFrom(address),
        },
      ]
    : entries;

  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={{ flex: 1, width: '100%', maxWidth: COLUMN, alignSelf: 'center' }}
    >
      <Stack.Screen options={{ title: owner ?? 'Clone a repository' }} />
      <ConnectionBar />
      <Field
        accessibilityLabel="Search or Git address"
        placeholder={`Search ${owner ? 'repositories' : 'accounts'}, or paste a Git address`}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        value={typed}
        onChangeText={setTyped}
        style={{ marginHorizontal: 16, marginVertical: 8 }}
      />
      {problem ? (
        <Text
          accessibilityLiveRegion="polite"
          style={{
            color: theme.danger,
            fontSize: 14,
            lineHeight: 20,
            paddingHorizontal: 20,
            paddingVertical: 8,
          }}
        >
          {problem}
        </Text>
      ) : null}
      <FlatList
        data={rows}
        keyExtractor={({ key }) => key}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 8 }}
        renderItem={({ item }) => (
          <ListRow icon={item.icon} name={item.name} detail={item.detail} onPress={item.onPick} />
        )}
        ListEmptyComponent={
          problem ? undefined : found ? (
            <Text style={{ color: theme.muted, fontSize: 15, padding: 20 }}>
              {found.length > 0 ? 'Nothing matches' : 'No repositories'}
            </Text>
          ) : (
            <ActivityIndicator
              accessibilityLabel={owner ? 'Loading repositories' : 'Loading accounts'}
              color={theme.muted}
              style={{ padding: 20 }}
            />
          )
        }
      />
    </KeyboardAvoidingView>
  );
}
