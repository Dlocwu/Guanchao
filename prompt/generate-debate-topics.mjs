import { mkdir, readFile, writeFile } from 'node:fs/promises';

// 字段映射（对应简历口径）：Opening = openings（开场白），suggestions = 建议提问

const base = new URL('../', import.meta.url);
const topics = JSON.parse(await readFile(new URL('./dist/data/topics.json', base), 'utf8')).topics;
const tested = JSON.parse(await readFile(new URL('./content/role-identity-test.json', base), 'utf8')).results;
const paid = JSON.parse(await readFile(new URL('./content/role-identity-test-focused.json', base), 'utf8')).results[0];
const care = JSON.parse(await readFile(new URL('./dist/data/debate-care-roles.json', base), 'utf8'));
const remote = JSON.parse(await readFile(new URL('./dist/data/debate-remote-demo.json', base), 'utf8'));
const env = await readFile(new URL('./.env.local', base), 'utf8');
const key = env.match(/^DEEPSEEK_API_KEY=(.+)$/m)?.[1]?.trim();
if (!key) throw new Error('DeepSeek key missing');
await mkdir(new URL('./content/debate-examples/', base), { recursive: true });

function rolesFor(topic) {
  const source = topic.id === 'care' ? care.roles : topic.id === 'remote' ? remote.roles
    : topic.id === 'paid' ? paid.roles.filter(role => ['买课用户', '课程研发', '知识博主'].includes(role.name))
    : tested.find(item => item.topic_id === topic.id && item.run === 1)?.roles;
  if (!source?.length) throw new Error(topic.id + ': no roles');
  return source.filter(role => [...role.name].length <= 6)
    .map((role, index) => ({ id: topic.id + '-' + (index + 1), name: role.name, stance: role.stance, focus: role.focus, source_ids: role.source_ids }));
}

async function generate(topic) {
  const cacheUrl = new URL('./content/debate-examples/' + topic.id + '.json', base);
  try { return JSON.parse(await readFile(cacheUrl, 'utf8')); } catch {}
  const roles = rolesFor(topic);
  const pack = JSON.parse(await readFile(new URL('./content/topic-packs/' + topic.id + '.json', base), 'utf8'));
  const needed = new Set(roles.flatMap(role => role.source_ids));
  const materials = pack.candidates.filter(item => needed.has(item.id))
    .map(({ id, title, text }) => ({ id, title, text: text.slice(0, 1100) }));
  const prompt = '你是观潮会谈室的开场文案模型。下列角色身份、立场和材料编号已经固定，不许重造角色。按角色顺序各写一段40至90字的自然发言，直接说其判断和理由，角色之间的关注点要分开。不要编造亲身经历，不复述未经核实的数字、调查或具体案例，不把单篇观点写成客观共识。再写3条简短、口语化、适合用户点击追问的问题，每条不超过16个字，必须紧扣此专题。只输出JSON对象，格式示例：{"openings":["第一位发言","第二位发言"],"suggestions":["问题1？","问题2？","问题3？"]}。角色：' + JSON.stringify(roles) + '。专题：' + JSON.stringify({ title: topic.homepage_title, background: topic.page.background, core_question: topic.page.core_question, view_cards: topic.page.view_cards }) + '。材料：' + JSON.stringify(materials);
  const response = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
    body: JSON.stringify({ model: 'deepseek-chat', temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: prompt }] }),
    signal: AbortSignal.timeout(120000),
  });
  const result = await response.json();
  if (!response.ok || !result.choices?.[0]?.message?.content) throw new Error(topic.id + ': DeepSeek ' + response.status);
  const generated = JSON.parse(result.choices[0].message.content);
  if (generated.openings?.length !== roles.length || generated.suggestions?.length !== 3 || generated.suggestions.some(question => [...question].length > 16)) throw new Error(topic.id + ': wrong opening or question count ' + JSON.stringify(generated).slice(0, 1600));
  const item = {
    id: topic.id, version: topic.version, title: topic.homepage_title, core_question: topic.page.core_question,
    status: 'demo_draft', identity_review: ['care', 'remote'].includes(topic.id) ? 'accepted_for_test' : 'unreviewed',
    roles: roles.map((role, index) => ({ ...role, opening: generated.openings[index] })),
    suggestions: generated.suggestions, sources: topic.sources,
  };
  await writeFile(cacheUrl, JSON.stringify(item, null, 2) + '\n');
  return item;
}

const output = [];
for (let i = 0; i < topics.length; i += 2) output.push(...await Promise.all(topics.slice(i, i + 2).map(generate)));
await writeFile(new URL('./dist/data/debate-topics.json', base), JSON.stringify({ topics: output }, null, 2) + '\n');
console.log(JSON.stringify(output.map(topic => ({ id: topic.id, names: topic.roles.map(role => role.name), questions: topic.suggestions })), null, 2));

