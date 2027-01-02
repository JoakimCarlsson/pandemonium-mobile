import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { useMemo, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  SectionList,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { feelHold, feelTap } from '../haptics.ts';
import { ago, grouped, type Group } from '../session/listing.ts';
import { useServer, useSnapshot } from '../session/ServerProvider.tsx';
import { squareColour, useTheme } from '../theme.ts';
import type { SessionInfo, Standing } from '../wire/types.ts';
import { ConnectionBar } from './controls.tsx';
import { SessionMenu } from './SessionMenu.tsx';
import { WorkspaceMenu } from './WorkspaceMenu.tsx';

/** The least height of a row, in points. */
const ROW = 48;

/** How far what is inside a workspace or a repository is set in from it, in points. */
const INDENT = 16;

/** The sign of how a session stands, and of whether it is marked as unread while it is idle. */
function StandingSign({ standing, unread }: { standing: Standing; unread: boolean }) {
  const theme = useTheme();
  return (
    <View style={{ width: 20, alignItems: 'center' }}>
      {standing === 'working' ? (
        <ActivityIndicator accessibilityLabel="Working" size={14} color={theme.muted} />
      ) : standing === 'waiting' ? (
        <Ionicons
          accessibilityLabel="Needs input"
          name="chatbubble-outline"
          size={16}
          color={theme.warning}
        />
      ) : (
        <View
          accessibilityLabel={unread ? 'Unread' : 'Idle'}
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            borderWidth: 1,
            borderColor: unread ? theme.accent : theme.subtle,
            backgroundColor: unread ? theme.accent : 'transparent',
          }}
        />
      )}
    </View>
  );
}

/** One session of the list. */
function Row({
  info,
  now,
  indent,
  selected,
  unread,
  onOpen,
  onHold,
}: {
  info: SessionInfo;
  now: number;
  indent: number;
  selected: boolean;
  unread: boolean;
  onOpen: () => void;
  onHold: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onOpen}
      onLongPress={() => {
        feelHold();
        onHold();
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        minHeight: ROW,
        marginHorizontal: 8,
        paddingLeft: 10 + indent,
        paddingRight: 10,
        borderRadius: 10,
        backgroundColor: selected || pressed ? theme.surfaceActive : 'transparent',
      })}
    >
      <StandingSign standing={info.standing ?? 'idle'} unread={unread} />
      <Text
        numberOfLines={1}
        style={{
          flex: 1,
          color: theme.text,
          fontSize: 16,
          fontWeight: unread ? '700' : '400',
        }}
      >
        {info.title}
      </Text>
      <Text style={{ color: theme.subtle, fontSize: 13 }}>{ago(info.updated, now)}</Text>
    </Pressable>
  );
}

/** A way to start something: a glyph and a label. */
function Entry({
  icon,
  label,
  hint = label,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  hint?: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        minHeight: ROW,
        marginHorizontal: 8,
        paddingHorizontal: 10,
        borderRadius: 10,
        backgroundColor: pressed ? theme.surfaceActive : 'transparent',
      })}
    >
      <View style={{ width: 20, alignItems: 'center' }}>
        <Ionicons name={icon} size={19} color={theme.muted} />
      </View>
      <Text style={{ color: theme.muted, fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

/** The quiet words over a part of the list. */
function Heading({ words }: { words: string }) {
  const theme = useTheme();
  return (
    <Text
      accessibilityRole="header"
      style={{
        color: theme.subtle,
        fontSize: 13,
        paddingHorizontal: 18,
        paddingTop: 16,
        paddingBottom: 6,
      }}
    >
      {words}
    </Text>
  );
}

/** The name of a workspace beside its square, which has the colour it has on the desktop, and a button for its menu. */
function Workspace({ name, path, onMore }: { name: string; path: string; onMore: () => void }) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        minHeight: ROW,
        paddingLeft: 18,
        paddingRight: 8,
      }}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: squareColour(path),
        }}
      >
        <Text style={{ color: '#ffffff', fontSize: 13, fontWeight: '600' }}>
          {name.charAt(0).toUpperCase()}
        </Text>
      </View>
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        style={{ flex: 1, color: theme.text, fontSize: 16, fontWeight: '500' }}
      >
        {name}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`More for ${name}`}
        onPress={() => {
          feelTap();
          onMore();
        }}
        style={{ width: 48, height: ROW, alignItems: 'center', justifyContent: 'center' }}
      >
        <Ionicons name="ellipsis-horizontal" size={18} color={theme.muted} />
      </Pressable>
    </View>
  );
}

/** A repository inside a workspace, in the workspace's colour, which starts a session in it when pressed. */
function Repository({
  group: { title, folder, depth },
  colour,
  onStart,
}: {
  group: Group;
  colour: string;
  onStart: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`New session in ${folder}${title}`}
      onPress={onStart}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        minHeight: ROW,
        marginHorizontal: 8,
        paddingLeft: 10 + depth * INDENT,
        paddingRight: 15,
        borderRadius: 10,
        backgroundColor: pressed ? theme.surfaceActive : 'transparent',
      })}
    >
      <Ionicons name="git-branch-outline" size={17} color={colour} />
      <Text numberOfLines={1} style={{ flex: 1, color: theme.text, fontSize: 15 }}>
        {title}
        {folder ? <Text style={{ color: theme.subtle, fontSize: 13 }}> {folder}</Text> : null}
      </Text>
      <Ionicons name="add" size={18} color={theme.muted} />
    </Pressable>
  );
}

/**
 * The ways to start work, the chats and the workspaces with their sessions,
 * under the name of the server's machine.
 *
 * @param props - The session shown beside the list, when one is, and what
 * leads to another screen.
 * @returns The list, filling the room it is given.
 */
export function SessionList({
  selected = null,
  go,
}: {
  selected?: number | null;
  go: (href: Href) => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { server, workbench } = useServer();
  const sessions = useSnapshot((snapshot) => snapshot.sessions);
  const projects = useSnapshot((snapshot) => snapshot.projects);
  const repositories = useSnapshot((snapshot) => snapshot.repositories);
  const unread = useSnapshot((snapshot) => snapshot.unread);
  const [held, setHeld] = useState<SessionInfo | null>(null);
  const [managed, setManaged] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const groups = useMemo(
    () => (sessions ? grouped(sessions, projects, repositories) : []),
    [sessions, projects, repositories],
  );
  const first = groups.find(({ project }) => project !== null);

  /** Asks for the sessions again. */
  const refresh = async () => {
    feelTap();
    setRefreshing(true);
    await workbench?.refresh().catch(() => undefined);
    setNow(Date.now());
    setRefreshing(false);
  };

  /** What stands over the sessions of `group`. */
  const over = (group: Group) => {
    const { project, repository, title } = group;
    if (project === null) {
      return <Heading words={title} />;
    }
    if (repository !== null) {
      return (
        <Repository
          group={group}
          colour={squareColour(project)}
          onStart={() => go({ pathname: '/new', params: { project, repository } })}
        />
      );
    }
    return (
      <View style={{ paddingTop: group === first ? 0 : 10 }}>
        {group === first ? <Heading words="Workspaces" /> : null}
        <Workspace name={title} path={project} onMore={() => setManaged(project)} />
      </View>
    );
  };

  /** What stands under the sessions of `group`. */
  const under = ({ project, repository, title }: Group) =>
    project === null || repository !== null ? null : (
      <Entry
        icon="add"
        label="New session"
        hint={`New session in ${title}`}
        onPress={() => go({ pathname: '/new', params: { project } })}
      />
    );

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingLeft: 20,
          paddingRight: 8,
          paddingVertical: 8,
        }}
      >
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          style={{ flex: 1, color: theme.text, fontSize: 21, fontWeight: '700' }}
        >
          {server?.name}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Computer"
          onPress={() => router.push('/connect')}
          style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="settings-outline" size={22} color={theme.muted} />
        </Pressable>
      </View>
      <ConnectionBar />
      <SectionList
        sections={groups}
        extraData={[selected, unread]}
        keyExtractor={(info) => `${info.session}`}
        renderItem={({ item, section }) => (
          <Row
            info={item}
            now={Math.max(now, item.updated)}
            indent={section.depth * INDENT}
            selected={item.session === selected}
            unread={unread.includes(item.session)}
            onOpen={() => go(`/session/${item.session}`)}
            onHold={() => setHeld(item)}
          />
        )}
        ListHeaderComponent={
          <View>
            <Entry icon="chatbubble-outline" label="New chat" onPress={() => go('/new')} />
            <Entry icon="add" label="New workspace" onPress={() => go('/add')} />
            <Entry icon="time-outline" label="History" onPress={() => go('/history')} />
          </View>
        }
        renderSectionHeader={({ section }) => over(section)}
        renderSectionFooter={({ section }) => under(section)}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 8 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={theme.muted}
            colors={[theme.accent]}
          />
        }
      />
      {held ? (
        <SessionMenu
          info={held}
          selected={held.session === selected}
          onClose={() => setHeld(null)}
        />
      ) : null}
      {managed !== null ? (
        <WorkspaceMenu project={managed} go={go} onClose={() => setManaged(null)} />
      ) : null}
    </View>
  );
}
