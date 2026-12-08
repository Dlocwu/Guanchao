# 观潮 · 字段分类

观潮的数据字段按 **三层职责** 组织，每层对应一组分类词。

## 概览

| 层 | 职责 | 分类词 | 对应文件 |
| --- | --- | --- | --- |
| 档案 Schema | 热点内容的结构化归档 | Topic / Claim / Evidence / Source | `dist/data/topics.json` |
| 辩论角色 | 会谈嘉宾的建模 | Position / Stance / Focus / Source | `dist/data/debate-topics.json` |
| 模型测评 | 质量核验与问题记录 | Coverage / Faithfulness / Verification / Identity | `dist/data/topics.json`、`dist/data/debate-topics.json` |

## 1. 档案 Schema

热点内容归档为「话题 → 观点主张 → 论据 → 来源」四类实体。

| 分类词 | 含义 | 实际字段 |
| --- | --- | --- |
| **Topic** | 话题标识与正文 | `topics[].id`、`homepage_title`、`page.topic_title`、`version`；正文 `page.lead` / `page.background` / `page.core_question` / `page.closing` / `page.uncertainties` |
| **Claim** | 观点主张 | `page.view_cards[].title`（配套 `tag` 关注点、`one_liner` 概括） |
| **Evidence** | 论据 | `page.view_cards[].reasons[].text` |
| **Source** | 来源 | `topics[].sources[]`（`id` / `title` / `url` / `content_type` / `votes`），引用 `reasons[].source_ids`、`page.background_source_ids` |

对应文件：`dist/data/topics.json`

## 2. 辩论角色

| 分类词 | 含义 | 实际字段 |
| --- | --- | --- |
| **Position** | 身份 | `roles[].name` |
| **Stance** | 立场 | `roles[].stance` |
| **Focus** | 关注点 | `roles[].focus` |
| **Source** | 依据来源 | `roles[].source_ids` |
| Opening | 开场白（补充项） | `roles[].opening` |

对应文件：`dist/data/debate-topics.json`

## 3. 模型测评

| 分类词 | 含义 | 实际字段 |
| --- | --- | --- |
| **Coverage** | 覆盖缺口 | `coverage_gaps` |
| **Faithfulness** | 审核标记（来源错误 / 编造 / 遗漏） | `review_flags` |
| **Verification** | 核验状态 | `verification_status` |
| **Identity** | 身份审核 | `identity_review` |

对应文件：`dist/data/topics.json`、`dist/data/debate-topics.json`、`content/role-identity-test*.json`

## 4. 生产与选材

辅助字段，不属于上面三层的分类主线。

| 字段 | 用途 |
| --- | --- |
| `status` | 发布状态 |
| `material_pack` | 材料包标识 |
| `selected_ids` / `rejected` | 选材（入选 / 落选） |
| `candidates`（含 `author_name` / `comment_count` / `comments` / `votes` / `text`） | 候选材料 |
| `suggestions` | 建议提问 |
| `source_scope` | 来源范围 |
| `background_sources` | 背景来源 |

对应文件：`content/topic-packs/<id>.json`

## 附：完整字段清单

- **专题** `topics[]`：`id` / `homepage_title` / `status` / `verification_status` / `material_pack` / `page` / `sources` / `review_flags` / `coverage_gaps` / `version`
- **正文** `page`：`topic_title` / `lead` / `background` / `background_source_ids` / `core_question` / `view_cards` / `closing` / `uncertainties`
- **观点卡片** `view_cards[]`：`tag` / `title` / `one_liner` / `reasons`
- **理由** `reasons[]`：`text` / `source_ids`
- **来源** `sources[]`：`id` / `title` / `url` / `content_type` / `votes`
- **角色** `roles[]`：`id` / `name` / `stance` / `focus` / `source_ids` / `opening`
- **材料包** `topic-packs/<id>.json`：`id` / `homepage_title` / `source_scope` / `candidates` / `selected_ids` / `rejected` / `coverage_gaps` / `background_sources`
