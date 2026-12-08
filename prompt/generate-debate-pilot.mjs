import { readFile, writeFile } from 'node:fs/promises';

// 字段映射（对应简历口径）：Position = roles[].name，Stance = roles[].stance，
//   Focus = roles[].focus，Source = roles[].source_ids，Opening = opening，
//   Faithfulness = review_flags（来源错误/编造标记）

const base = new URL('../', import.meta.url);
const data = JSON.parse(await readFile(new URL('./dist/data/topics.json', base), 'utf8'));
const topic = data.topics.find(item => item.id === 'remote');
const pack = JSON.parse(await readFile(new URL('./content/topic-packs/remote.json', base), 'utf8'));
const sources = pack.candidates.filter(source => pack.selected_ids.includes(source.id))
  .map(({ comments, ...source }) => source);
const env = await readFile(new URL('./.env.local', base), 'utf8');
const key = env.match(/^DEEPSEEK_API_KEY=(.+)$/m)?.[1]?.trim();
if (!topic || !key) throw new Error('Remote topic or DeepSeek key missing');

const prompt = `你是观潮的多角色辩论策划模型。基于下面的同一版专题和知乎材料，尽量生成5位合成嘉宾；如果材料不足以支撑5种实质不同的关注点，就少生成，不为凑数换名字。优先检查这五种是否各有独立依据：员工的便利与适用岗位、企业如何拆分岗位与招聘、管理者如何带团队和新人、远程成员如何获得同等信息、考勤绩效与工作条件如何约定。相邻角色不得重复强调管理成本、制度配套或协作机制。嘉宾不是知乎答主，也不能声称自己实际任职于某公司或亲身实行过某制度；可以作为“员工视角”“团队管理视角”等合成角色发言，使用“如果……”“从……角度看……”的说法。每位角色包含id、name、stance（15字以内）、focus（必须是含1至2个短词的数组，不能是字符串）、source_ids（必须是数组）。主持人不占嘉宾名额，不裁判胜负。开场严格按主持人一段、每位嘉宾各一段的顺序；每段40至90字，直接围绕核心问题说观点和理由，不插入来源编号、作者名或内部提示。不要把单篇文章的预测写成已发生事实；员工幸福感研究的样本与结论尚未核实，开场不得提这项调查。不要引入材料外的数据。嘉宾开场如用到关键事实，另在source_ids字段标明专题材料编号；材料不足就承认不确定，不补新事实。开场后必须停止，等待用户提问。只输出JSON对象：roles（最多5项）、opening（主持人加每位嘉宾各一项，每项speaker为host或角色id，text，source_ids）、next_state固定为await_user、review_flags（若发现材料或角色问题）。专题：${JSON.stringify({ id: topic.id, version: topic.version, title: topic.homepage_title, page: topic.page })}。材料：${JSON.stringify(sources)}`;
const identityPrompt = '严格遵循产品Spec：roles[].name不是人名，而是6个汉字以内、读者一眼看懂的社会身份标签。这个试点的五个身份依次使用：打工人、企业老板、团队主管、异地办公员工、人事主管。开场若包含name，也使用相同身份标签。不要生成林晓、陈远等姓名。角色卡关注点与发言必须和身份匹配。';

const response = await fetch('https://api.deepseek.com/chat/completions', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
  body: JSON.stringify({ model: 'deepseek-chat', temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: `${identityPrompt}\n${prompt}` }] }),
  signal: AbortSignal.timeout(120000),
});
const result = await response.json();
if (!response.ok || !result.choices?.[0]?.message?.content) throw new Error(`DeepSeek failed: ${response.status}`);
const output = JSON.parse(result.choices[0].message.content);
const knownIds = new Set(topic.sources.map(source => source.id));
const flags = [...(output.review_flags ?? [])];
if (!output.roles?.length || output.roles.length > 5 || output.opening?.length !== output.roles.length + 1 || output.next_state !== 'await_user') flags.push('角色或开场数量不符合试验要求');
for (const role of output.roles ?? []) {
  if ([...(role.name ?? '')].length > 6 || [...(role.stance ?? '')].length > 15 || !Array.isArray(role.focus) || role.focus.length < 1 || role.focus.length > 2) flags.push(`${role.name}角色卡格式错误`);
  for (const id of role.source_ids ?? []) if (!knownIds.has(id)) flags.push(`未知来源 ${id}`);
}
for (const turn of output.opening ?? []) {
  for (const id of turn.source_ids ?? []) if (!knownIds.has(id)) flags.push(`未知来源 ${id}`);
}
if (flags.some(flag => flag.includes('格式错误') || flag.startsWith('未知来源'))) {
  const repairPrompt = `只修复下面JSON的结构问题，不改其他语义：每个roles[].name必须是6个汉字以内的社会身份标签；每个roles[].stance严格压缩到8个汉字以内，例如“远程先看岗位”；focus必须是1至2项数组；主持人的source_ids必须为[]，所有source_ids只能用这些编号：${[...knownIds].join('、')}。输出完整JSON对象。待修复JSON：${JSON.stringify(output)}`;
  const repairResponse = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: 'deepseek-chat', temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: repairPrompt }] }),
    signal: AbortSignal.timeout(120000),
  });
  const repairResult = await repairResponse.json();
  if (!repairResponse.ok || !repairResult.choices?.[0]?.message?.content) throw new Error(`DeepSeek repair failed: ${repairResponse.status}`);
  const repaired = JSON.parse(repairResult.choices[0].message.content);
  output.roles = repaired.roles;
  output.opening = repaired.opening;
  flags.splice(0, flags.length, ...(output.review_flags ?? []));
  for (const role of output.roles ?? []) {
    if ([...(role.name ?? '')].length > 6 || [...(role.stance ?? '')].length > 15 || !Array.isArray(role.focus) || role.focus.length < 1 || role.focus.length > 2) flags.push(`${role.name}角色卡格式错误`);
    for (const id of role.source_ids ?? []) if (!knownIds.has(id)) flags.push(`未知来源 ${id}`);
  }
  for (const turn of output.opening ?? []) for (const id of turn.source_ids ?? []) if (!knownIds.has(id)) flags.push(`未知来源 ${id}`);
}
const saved = {
  topic_id: topic.id, topic_version: topic.version, status: 'demo_draft',
  verification_status: 'unreviewed', roles: output.roles, opening: output.opening,
  next_state: output.next_state, sources: topic.sources, review_flags: [...new Set(flags)],
};
if (saved.review_flags.some(flag => flag.includes('格式错误') || flag.startsWith('未知来源'))) throw new Error(`Debate draft failed validation: ${saved.review_flags.join('；')}`);
await writeFile(new URL('./dist/data/debate-remote-demo.json', base), JSON.stringify(saved, null, 2) + '\n');
console.log(JSON.stringify({ roles: saved.roles.map(({ id, name, stance, focus }) => ({ id, name, stance, focus })), opening: saved.opening, review_flags: saved.review_flags }, null, 2));
