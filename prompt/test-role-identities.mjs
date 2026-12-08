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
  const prompt = `按观潮产品Spec，为同一版专题生成1至5位合成辩论嘉宾。只做角色建模，不写开场。每位角色的name必须是6个汉字以内、具体自然、一眼能懂的社会身份标签，例如“打工人”“一线员工”“企业老板”，不能是人名、抽象立场、态度描述或“某某视角”；身份要贴合这个话题。名称尽量用日常称呼，不照搬文章里的营销术语或生僻岗位名；不写“买过课的人”“被焦虑营销劝退的人”等暗示真实经历的身份；不能仅因材料提到某项研究，就虚构研究者或专家资历。先找材料中不同的社会位置，例如购买者、课程制作者、授课者、平台人员；只有材料支持时才选，不要生成多个只是购买态度不同的消费者。每人有实质不同的关注问题与材料依据，材料不足不凑满五人，不能把同一立场换职业重复。stance不超过15字，focus是最多两个短词的数组，source_ids只能引用下列材料编号。不要冒充真实答主、把虚构经历说成事实，或用未经核实的数据支撑身份。只输出JSON对象，包含roles数组，每项为name、stance、focus、source_ids。专题：${JSON.stringify({ title: topic.homepage_title, version: topic.version, core_question: topic.page.core_question, view_cards: topic.page.view_cards })}。材料：${JSON.stringify(sources)}`;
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
