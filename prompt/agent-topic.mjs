import { readFile, writeFile } from 'node:fs/promises';

// 用 Agent 选材得到 <id>.agent.json，重新生成该话题的专题页（更新 dist/data/topics.json）
// 用法：node prompt/agent-topic.mjs <topicId>

const PACK_DIR = new URL('../content/topic-packs/', import.meta.url);
const TOPICS_FILE = new URL('../dist/data/topics.json', import.meta.url);
const BACKGROUND = new URL('../content/background-sources.json', import.meta.url);

let key = process.env.DEEPSEEK_API_KEY || '';
if (!key) {
  try {
    const env = await readFile(new URL('../.env.local', import.meta.url), 'utf8');
    key = env.match(/^DEEPSEEK_API_KEY=(.+)$/m)?.[1]?.trim();
  } catch {}
}
if (!key) throw new Error('DEEPSEEK_API_KEY missing');

const topicId = process.argv[2];
if (!topicId) throw new Error('usage: node prompt/agent-topic.mjs <topicId>');

async function askModel(prompt, maxTokens = 3000) {
  const response = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: 'deepseek-chat', temperature: 0,
      response_format: { type: 'json_object' },
      messages: [{ role: 'user', content: prompt }],
      max_tokens: maxTokens,
    }),
    signal: AbortSignal.timeout(120000),
  });
  if (!response.ok) throw new Error(`model ${response.status}: ${(await response.text()).slice(0, 200)}`);
  const result = await response.json();
  const content = result.choices?.[0]?.message?.content;
  if (!content) throw new Error('empty model output');
  return JSON.parse(content);
}

function reviewPage(page, selectedIds) {
  const issues = [];
  const length = value => [...(value ?? '')].length;
  if (length(page.lead) > 30) issues.push('导语超过30字');
  if (!page.background) issues.push('缺少WHAT背景');
  if (!page.core_question) issues.push('缺少核心问题');
  for (const [index, card] of (page.view_cards ?? []).entries()) {
    if (length(card.title) > 13) issues.push(`观点${index + 1}标题超过13字`);
    if (length(card.one_liner) > 30) issues.push(`观点${index + 1}一句概括超过30字`);
    if (!card.reasons?.length || card.reasons.length > 2) issues.push(`观点${index + 1}理由数量不合要求`);
    for (const reason of card.reasons ?? []) {
      if (!reason.source_ids?.length) issues.push(`观点${index + 1}有理由缺少来源`);
      for (const id of reason.source_ids ?? []) {
        if (!selectedIds.has(id)) issues.push(`观点${index + 1}引用未知来源 ${id}`);
      }
    }
  }
  for (const id of page.background_source_ids ?? []) {
    if (!selectedIds.has(id)) issues.push(`背景引用未知来源 ${id}`);
  }
  return [...new Set(issues)];
}

const pack = JSON.parse(await readFile(new URL(`${topicId}.agent.json`, PACK_DIR), 'utf8'));
const backgroundSources = JSON.parse(await readFile(BACKGROUND, 'utf8'));
const official = backgroundSources[topicId] ?? [];
const selectedIds = new Set(pack.selected_ids ?? []);
const selected = (pack.candidates ?? []).filter(candidate => selectedIds.has(candidate.id));
const selectedAnswers = selected.map(({ comments, ...source }) => source);
const allowedIds = new Set([...selectedIds, ...official.map(source => source.id)]);

const page = await askModel(`【角色】
你是观潮的专题编辑，负责把选中的知乎材料整理成可放入网页的专题草稿。

【输入】
- 选中知乎材料：每条含 id/title/text，是搜索片段，不一定完整，也可能跑题。
- 正式背景来源（可能为空）：政策事实以它为准。

【硬规则】
1. 只根据给定材料生成，不能推断片段之外的内容。
2. 评论没有独立直达链接，本次只使用回答或文章片段作为正文依据。
3. 若提供正式背景来源，政策事实以其为准；不能把改革前规定写成现行规定。
4. 话题标题必须原样使用“${pack.homepage_title}”。
5. 观点按真实争点组织，不强行配正反方；材料不足就少写，绝不凑观点。
6. 赞数不证明事实或共识；涉及法律、医疗、心理效果、行业数字的未经核实说法只能作为评论观点，不能写成确定事实。
7. source_ids 只能从给定材料的编号中选择，不得编造；引用原文与归纳要区分，归纳不冒充原话。
8. 作者、链接、审核提示不写进读者文字；来源编号只留在 source_ids 字段。

【输出】
只输出一个 JSON 对象，不要 markdown 代码块。字段：
- topic_title：原样标题
- lead：不超过 30 个可见字符的陈述句，补充背景，不重复标题或核心问题
- background：WHAT 背景，一段自然叙述，交代话题是什么、讨论如何出现、理解所需的情况；不列举观点分类，不把评论当已核实事实
- background_source_ids：背景引用的材料编号数组
- core_question：比话题标题更聚焦的一个问题
- view_cards：2 至 4 组，按真实争点分组；材料不足可以更少。每组：
  - tag：不超过 4 字，概括关注点
  - title：不超过 13 字，概括组内共同论点
  - one_liner：不超过 30 字，一句概括（不要重复 title）
  - reasons：1 至 2 条，每条 {"text":"…","source_ids":["…"]}
- closing：1 至 2 句，概括主要分歧与共识，不裁决对错
- uncertainties：待核对信息数组，没有就写 []

【示例】
{"topic_title":"${pack.homepage_title}","lead":"……","background":"……","background_source_ids":["S1"],"core_question":"……？","view_cards":[{"tag":"供给","title":"……","one_liner":"……","reasons":[{"text":"……","source_ids":["S2"]}]}],"closing":"主要分歧在……，共识是……。","uncertainties":["……"]}

【写作风格】
- 观点标题须概括组内共同论点：讨论原因时写原因，讨论判断时写判断，只有讨论对策才写做法。
- 正文语言平实流畅；背景、导语、核心问题、卡片概括互不重复。
- 用概括性语言组织，不整段复制材料原文。

【数据】
正式背景来源：${JSON.stringify(official)}
选中知乎材料：${JSON.stringify(selectedAnswers)}`);

const reviewFlags = ['Agent 选材（规划 + 循环补搜）生成，原文和客观背景尚待核对'];
reviewFlags.push(...reviewPage(page, allowedIds));
reviewFlags.push(...(page.uncertainties ?? []));

const entry = {
  id: topicId, version: 'demo-v1', homepage_title: pack.homepage_title,
  status: selected.length ? 'demo_draft' : 'needs_materials', verification_status: 'unreviewed',
  material_pack: `content/topic-packs/${topicId}.agent.json`, page,
  sources: [...selected, ...official].map(({ id: sourceId, title, url, content_type, votes }) => ({ id: sourceId, title, url, content_type, votes: votes ?? null })),
  review_flags: [...new Set(reviewFlags)], coverage_gaps: pack.coverage_gaps,
};

const topics = JSON.parse(await readFile(TOPICS_FILE, 'utf8'));
const index = topics.topics.findIndex(topic => topic.id === topicId);
if (index >= 0) topics.topics[index] = entry;
else topics.topics.push(entry);
await writeFile(TOPICS_FILE, JSON.stringify(topics, null, 2) + '\n');
console.log('updated topics.json:', topicId, '| cards', page.view_cards?.length ?? 0, '| sources', entry.sources.length, '| flags', entry.review_flags.length);
