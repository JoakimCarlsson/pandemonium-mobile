import assert from 'node:assert/strict';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { existsSync, globSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

import { Workbench } from '../session/workbench.ts';
import { Client, type Connection } from './client.ts';
import { pair } from './pair.ts';
import type { Request, ServerMessage } from './types.ts';

/** The server to check the app against, as a path in `PANDEMONIUM_SERVER`. */
const program = process.env.PANDEMONIUM_SERVER ?? '';

/** The token the server lets windows in with. */
const TOKEN = 'check';

/** The server's folder, apart from any other server's. */
let home = '';

/** The running server. */
let server: ChildProcess;

/** Where windows reach it. */
let url = '';

/**
 * Waits until `find` finds something.
 *
 * @param what - What is waited for, for the error.
 * @param find - Looks for it.
 * @returns What was found.
 * @throws When it is not there within ten seconds.
 */
async function until<Found>(what: string, find: () => Found | undefined): Promise<Found> {
  for (let tries = 0; tries < 200; tries += 1) {
    const found = find();
    if (found !== undefined) {
      return found;
    }
    await sleep(50);
  }
  throw new Error(`Waited too long for ${what}`);
}

/**
 * Connects the app's client.
 *
 * @param at - The server's WebSocket address.
 * @param token - What lets the client in.
 * @returns The client once it is let in, and the messages it has heard.
 */
async function connect(at: string, token: string) {
  const heard: ServerMessage[] = [];
  let standing: Connection = { state: 'connecting' };
  const client = new Client(
    { name: 'check', urls: [at], token },
    {
      connection: (connection) => (standing = connection),
      message: (message) => heard.push(message),
    },
    async (address) => address,
  );
  client.start();
  await until('the server to let the app in', () =>
    standing.state === 'ready' ? true : undefined,
  );
  return { client, heard };
}

/**
 * Says something to the server that the app itself never does, as a window.
 *
 * @param request - What to ask.
 * @returns The revision the server is at, and its answer.
 */
function ask(request: object): Promise<{ revision: number; response: Record<string, unknown> }> {
  return new Promise((settle, reject) => {
    const socket = new WebSocket(url);
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error('No answer'));
    }, 5_000);
    let revision = 0;
    socket.onopen = () => socket.send(JSON.stringify({ type: 'hello', version: 1, token: TOKEN }));
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(String(data));
      if (message.type === 'ready') {
        revision = message.revision ?? 0;
        socket.send(JSON.stringify({ type: 'request', id: 1, request }));
      } else if (message.type === 'response') {
        clearTimeout(timer);
        socket.close();
        settle({ revision, response: message.response });
      }
    };
  });
}

/**
 * Opens what the app holds of the server, connected.
 *
 * @returns The workbench once it is let in.
 */
async function work(): Promise<Workbench> {
  const workbench = new Workbench(
    { name: 'check', urls: [url], token: TOKEN },
    [],
    { unread: () => undefined, server: () => undefined },
    async (address) => address,
  );
  workbench.client.start();
  await until('the server to let the app in', () =>
    workbench.current().connection.state === 'ready' ? true : undefined,
  );
  return workbench;
}

/** Gives the revision the server is at. */
async function revision(): Promise<number> {
  return (await ask({ request: 'projects' })).revision;
}

before(async () => {
  assert.ok(existsSync(program), 'PANDEMONIUM_SERVER must name a pandemonium-server');
  mkdirSync('build', { recursive: true });
  home = mkdtempSync(resolve('build', 'server-check-'));
  server = spawn(resolve(program), ['--listen', '127.0.0.1:0', '--token', TOKEN], {
    env: { ...process.env, HOME: home, XDG_DATA_HOME: home, XDG_CONFIG_HOME: home },
    stdio: 'inherit',
  });
  const file = await until('the server to start', () => globSync(join(home, '*/server.json'))[0]);
  const { port } = await until('its port', () => {
    try {
      return JSON.parse(readFileSync(file, 'utf8')) as { port: number };
    } catch {
      return undefined;
    }
  });
  url = `ws://127.0.0.1:${port}/`;
});

after(async () => {
  if (server) {
    const gone = new Promise((settle) => server.once('exit', settle));
    server.kill();
    await gone;
  }
  rmSync(home, { recursive: true, force: true });
});

test('the server answers what the app asks when it connects and looks around', async () => {
  const { client } = await connect(url, TOKEN);
  const directory = resolve('.');
  const asked: [Request, string[]][] = [
    [{ request: 'sessions' }, ['sessions']],
    [{ request: 'projects' }, ['paths']],
    [{ request: 'choices' }, ['choices']],
    [{ request: 'machine_settings' }, ['settings']],
    [{ request: 'accounts' }, ['logins', 'in_use', 'removed_defaults']],
    [{ request: 'search_chats', query: 'nothing' }, ['hits']],
    [{ request: 'folders', path: directory }, ['path', 'names']],
    [{ request: 'branches', directory }, ['names']],
    [{ request: 'submodules', directory }, ['paths']],
    [{ request: 'dev_container', directory }, ['configured']],
    [{ request: 'inspect', directory, base: null }, ['changes', 'commits']],
    [{ request: 'diffs', directory, paths: ['package.json'] }, ['files']],
  ];
  for (const [request, fields] of asked) {
    const answer = await client.request(request, 10_000);
    for (const field of fields) {
      assert.ok(field in answer, `${request.request} answers with ${field}`);
    }
  }
  client.stop();
});

test('workspaces are added and removed without one change undoing another', async () => {
  const workbench = await work();
  await Promise.all(
    ['/code/one', '/code/two', '/code/one'].map((path) => workbench.addProject(path)),
  );
  assert.deepEqual(workbench.current().projects, ['/code/one', '/code/two']);
  await workbench.removeProject('/code/one');
  const { client } = await connect(url, TOKEN);
  assert.deepEqual((await client.request({ request: 'projects' })).paths, ['/code/two']);
  await workbench.removeProject('/code/two');
  client.stop();
  workbench.close();
});

test('the repositories side by side in a workspace are found when it is added', async () => {
  const folder = join(home, 'side-by-side');
  for (const name of ['api', 'web']) {
    execFileSync('git', ['init', '--quiet', join(folder, name)]);
  }
  const workbench = await work();
  await workbench.addProject(folder);
  const found = await until('its repositories', () => workbench.current().repositories[folder]);
  assert.deepEqual(found, ['api', 'web']);
  await workbench.removeProject(folder);
  workbench.close();
});

test('a repository is cloned into the folder picked and added as a workspace', async () => {
  const source = join(home, 'source', 'tool.git');
  execFileSync('git', ['init', '--quiet', '--bare', source]);
  const workbench = await work();
  const under = join(home, 'cloned');
  const folder = await workbench.clone(`file://${source}`, under);
  assert.equal(folder, join(under, 'tool'));
  assert.ok(existsSync(join(folder, '.git')));
  assert.deepEqual(workbench.current().projects, [folder]);
  await assert.rejects(workbench.clone(`file://${source}`, under), /already there/);
  await workbench.removeProject(folder);
  workbench.close();
});

test('a request the server does not know fails at once', async (context) => {
  if ((await revision()) < 1) {
    context.skip('the server predates revisions');
    return;
  }
  const { response } = await ask({ request: 'from_the_future', much: true });
  assert.equal(response.response, 'failed');
});

test('a request the server is too old for is not sent', async (context) => {
  if ((await revision()) >= 1) {
    context.skip('the server is new enough');
    return;
  }
  const { client } = await connect(url, TOKEN);
  await assert.rejects(
    client.request({ request: 'earlier', session: 1, before: 1, items: 1 }),
    /Update Pandemonium/,
  );
  client.stop();
});

test('the app pairs by the code of a window and is told where the server is', async (context) => {
  if ((await revision()) < 1) {
    context.skip('the server may predate phones');
    return;
  }
  await ask({ request: 'allow_phones', allowed: true });
  const { response } = await ask({ request: 'pair_phone' });
  const link = new URL(String(response.link));
  const port = link.searchParams.get('at')?.split(':').at(-1);
  const at = `ws://127.0.0.1:${port}/`;
  const paired = await pair(
    { name: 'check', urls: [at], code: link.searchParams.get('code') ?? '' },
    'Check',
    async (address) => address,
  );
  const { client, heard } = await connect(at, paired.token);
  await until('phone_ways', () => heard.find(({ type }) => type === 'phone_ways'));
  await client.request({ request: 'sessions' });
  client.stop();
});
