# 观潮内容与数据

以下路径均从项目根目录计算。

## 文件导览

| 位置 | 用途 |
| --- | --- |
| `content/topic-packs/<id>.raw.json` | 知乎接口返回的原始搜索材料 |
| `content/topic-packs/<id>.json` | 整理后的候选材料、筛选结果与来源信息 |
| `content/background-sources.json` | 专题背景使用的补充来源 |
| `content/generate-topic-packs.mjs` | 专题材料筛选、字段生成与提示词 |
| `content/generate-debate-topics.mjs`、`content/generate-debate-pilot.mjs` | 会谈角色、开场与提问内容生成 |
| `content/test-role-identities.mjs`、`content/role-identity-test*.json` | 角色身份测试脚本与结果 |
| `content/debate-examples/<id>.json`、`content/create-debate-session.mjs` | 会谈示例与会话组装 |

`<id>` 为话题 ID，例如 `care`。同一 ID 用于材料包、专题数据及网页入口。

## 网页读取的数据

| 文件 | 内容 |
| --- | --- |
| `dist/data/topics.json` | 发现页和专题页读取的专题列表 |
| `dist/data/debate-topics.json` | 会谈室读取的角色、开场与建议提问 |
| `dist/data/debate-*.json` | 会谈示例数据 |

本地服务从 `dist/` 提供上述文件。发现页的 `data-topic` 与 `topics[].id` 对应。浏览器读取示例：

```js
const { topics } = await fetch('/data/topics.json').then(response => response.json());
const topic = topics.find(item => item.id === 'care');
```

## 专题主要字段

| 字段 | 用途 |
| --- | --- |
| `id`、`homepage_title` | 话题标识与首页标题 |
| `page.topic_title`、`page.lead` | 专题标题与导语；导语不超过 30 字 |
| `page.background`、`page.core_question` | WHAT 背景与核心问题 |
| `page.view_cards` | 按论证关注点组织的观点卡片 |
| `page.closing` | 专题结尾 |
| `sources` | 来源标题、链接和来源 ID |
| `review_flags`、`coverage_gaps` | 内容核对与论证覆盖记录 |

每张观点卡片包含 `tag`、`title`、`one_liner` 和 `reasons`；标题不超过 13 字。每条理由的 `source_ids` 指向同一专题 `sources[].id`，用于“查看依据”。背景来源记录在 `page.background_source_ids`。

会谈数据以话题 ID 关联专题。每个角色包含身份 `name`、立场 `stance`、关注点 `focus`、开场 `opening` 和 `source_ids`；页面也读取该话题的建议提问 `suggestions`。
