import { readFile, writeFile } from 'node:fs/promises';

const base = new URL('../', import.meta.url);
const pilot = JSON.parse(await readFile(new URL('./dist/data/debate-remote-demo.json', base), 'utf8'));
const selectedIds = ['worker', 'boss', 'manager'];
const roles = selectedIds.map(id => pilot.roles.find(role => role.id === id));
if (roles.some(role => !role)) throw new Error('Selected role missing');

const opening = [
  {
    speaker: 'host',
    text: '远程办公会替代线下办公吗？先请打工人、企业老板和团队主管说说各自最在意的问题。',
    source_ids: [],
  },
  ...selectedIds.map(id => pilot.opening.find(turn => turn.speaker === id)),
];
if (opening.some(turn => !turn)) throw new Error('Selected opening missing');

const session = {
  topic_id: pilot.topic_id,
  topic_version: pilot.topic_version,
  status: 'demo_draft',
  selected_role_ids: selectedIds,
  roles,
  transcript: opening,
  next_state: 'await_user',
  sources: pilot.sources,
};
await writeFile(new URL('./dist/data/debate-remote-session-demo.json', base), JSON.stringify(session, null, 2) + '\n');
console.log(JSON.stringify({ selected_roles: roles.map(role => role.name), transcript: opening, next_state: session.next_state }, null, 2));
