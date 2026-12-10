import { readFile, writeFile } from 'node:fs/promises';

// 字段映射（对应简历口径）：Position = name，Stance = stance，Focus = focus，Source = source_ids

const base = new URL('../', import.meta.url);
const topics = JSON.parse(await readFile(new URL('./dist/data/topics.json', base), 'utf8')).topics;
const env = await readFile(new URL('./.env.local', base), 'utf8');
const key = env.match(/^DEEPSEEK_API_KEY=(.+)$/m)?.[1]?.trim();
if (!key) throw new Error('DeepSeek key missing');

const requestedIds = process.argv.slice(2);
const cases = requestedIds.length
  ? requestedIds.map((id, index) => ({ topic: topics.find(topic => topic.id === id), run: index + 1 }))
  : [...topics.map(topic => ({ topic, run: 1 })), ...['remote', 'shortvideo'].map(id => ({ topic: topics.find(topic => topic.id === id), run: 2 }))];
if (cases.some(item => !item.topic)) throw new Error('Unknown topic ID');

async function generate({ topic, run }) {
  const pack = JSON.parse(await readFile(new URL(`./content/topic-packs/${topic.id}.json`, base), 'utf8'));
  const sources = pack.candidates.filter(source => pack.selected_ids.includes(source.id))
    .map(({ id, title, text }) => ({ id, title, text: text.slice(0, 1100) }));
  const prompt = `【角色】
你是观潮的角色建模员，为同一版专题生成合成辩论嘉宾（只做角色建模，不写开场）。

【硬规则】
1. 角色数量由材料里的社会位置数量决定：材料里只有 2 类社会位置就生成 2 位，最多 5 位，不为凑数补满。
2. 先从材料里找出不同的社会位置（谁出钱、谁提供服务、谁受影响、谁做决定），再按这些位置建模；不要套用其他话题的身份。
3. 每位角色的 name 必须是 6 个汉字以内、具体自然、一眼能懂的社会身份标签（如“打工人”“一线员工”“企业老板”），不能是人名、抽象立场、态度描述或“某某视角”；不写暗示真实经历的身份，不虚构研究者/专家资历。
4. 每人有实质不同的关注问题与材料依据；若两个角色的关注点或立场高度重叠，只保留一个；名字不同但立场相同的算重复。
5. 每个角色应大致对应一张观点卡片（或一个社会位置），保证角色与观点不脱节。
6. stance 不超过 15 字，且要能与别人形成对比。
7. focus 是最多两个短词的数组，每词 2–4 字（如 ["效率","协作"]）。
8. source_ids 只能引用给定材料编号，不得编造。
9. 角色是合成身份，不冒充真实答主、不声称任职于某公司、不把虚构经历说成事实。

【输出】
只输出一个 JSON 对象，不要 markdown 代码块：
{"roles":[{"name":"…","stance":"…","focus":["…","…"],"source_ids":["…"]}]}

【示例】
{"roles":[{"name":"适龄儿童家长","stance":"长线不买学区房","focus":["溢价","入学"],"source_ids":["S1","S3"]},{"name":"房产中介","stance":"刚需照买","focus":["成交","政策"],"source_ids":["S2"]}]}

【数据】
专题：${JSON.stringify({ title: topic.homepage_title, version: topic.version, core_question: topic.page.core_question, view_cards: topic.page.view_cards })}
材料：${JSON.stringify(sources)}`;
  const response = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: 'deepseek-chat', temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: prompt }] }),
    signal: AbortSignal.timeout(120000),
  });
  const result = await response.json();
  if (!response.ok || !result.choices?.[0]?.message?.content) throw new Error(`${topic.id} run ${run}: DeepSeek ${response.status}`);
  let roles = JSON.parse(result.choices[0].message.content).roles;
  const originalNames = roles.map(role => role.name);
  if (roles.some(role => [...role.name].length > 6)) {
    const repairPrompt = `只把以下角色中超过6个汉字的name缩短为6字以内、自然易懂的社会身份；不要改角色数量、顺序、stance、focus或source_ids，不要写人名。输出包含roles数组的完整JSON对象：${JSON.stringify({ roles })}`;
    const repairResponse = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: 'deepseek-chat', temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: repairPrompt }] }),
      signal: AbortSignal.timeout(120000),
    });
    const repaired = await repairResponse.json();
    if (!repairResponse.ok || !repaired.choices?.[0]?.message?.content) throw new Error(`${topic.id}: identity repair failed`);
    roles = JSON.parse(repaired.choices[0].message.content).roles;
  }
  const known = new Set(sources.map(source => source.id));
  const issues = [];
  if (!Array.isArray(roles) || roles.length < 1 || roles.length > 5) issues.push('角色数量错误');
  for (const role of roles ?? []) {
    if ([...role.name].length > 6) issues.push(`${role.name}身份超长`);
    if ([...role.stance].length > 15) issues.push(`${role.name}立场超长`);
    if (!Array.isArray(role.focus) || role.focus.length < 1 || role.focus.length > 2) issues.push(`${role.name}关注词格式错误`);
    if (!role.source_ids?.length || role.source_ids.some(id => !known.has(id))) issues.push(`${role.name}来源错误`);
  }
  if (new Set(roles.map(role => role.name)).size !== roles.length) issues.push('身份重复');
  return { topic_id: topic.id, title: topic.homepage_title, run, original_names: originalNames, roles, issues };
}

const results = [];
for (let i = 0; i < cases.length; i += 2) {
  results.push(...await Promise.all(cases.slice(i, i + 2).map(generate)));
}
const outputName = requestedIds.length ? 'role-identity-test-focused.json' : 'role-identity-test.json';
await writeFile(new URL(`./content/${outputName}`, base), JSON.stringify({ status: 'review_draft', results }, null, 2) + '\n');
console.log(JSON.stringify(results.map(({ topic_id, run, roles, issues }) => ({ topic_id, run, names: roles.map(role => role.name), issues })), null, 2));
