# 观潮专题演示数据

`dist/data/topics.json` 是网页读取入口。本地预览服务提供 `/data/topics.json`；发现页已有的 `data-topic` 值与其中 `topics[].id` 一一对应。

```js
const { topics } = await fetch('/data/topics.json').then(response => response.json());
const topic = topics.find(item => item.id === 'care');
```

每条专题包含首页标题 `homepage_title`、详情页字段 `page`、可用于「查看依据」的 `sources`，以及 `review_flags` 和 `coverage_gaps`。`page` 包含 `topic_title`、`lead`（不超过 30 字）、`background`（WHAT）、`core_question`、`view_cards` 和 `closing`。每张观点卡片包含 `tag`、不超过 13 字的 `title`、折叠时显示的 `one_liner`、展开时显示的 `reasons`；`reason.source_ids` 对应同一专题 `sources[].id`。页面正文不直接显示来源编号。

`content/topic-packs/<id>.raw.json` 保存知乎 API 原始搜索结果；`content/topic-packs/<id>.json` 保存标准化的 10 条候选材料、模型筛选结果、完整搜索片段与接口返回的评论。`content/background-sources.json` 保存退休、社区养老话题补充的正式政策来源。材料包仅供审核与继续生成，不由本地预览服务公开。`content/generate-topic-packs.mjs` 保存本轮两步模型提示词和生成流程。

远程办公的辩论试稿保存在 `dist/data/debate-remote-demo.json`，本地预览服务可从 `/data/debate-remote-demo.json` 读取。它包含五位合成角色、主持人与嘉宾开场、来源链接和 `next_state: "await_user"`。角色与开场由 `content/generate-debate-pilot.mjs` 调用模型生成；这是待测试草稿，用户提问后的续轮尚未接入。

角色卡身份标签限制为 6 个汉字以内；`content/test-role-identities.mjs` 可用现有材料测试多话题的身份生成，指定话题 ID 时只测试该话题。`content/role-identity-test-focused.json` 保存本次付费知识的两次试验结果。

用户选定三位嘉宾的演示会话保存在 `dist/data/debate-remote-session-demo.json`，可从 `/data/debate-remote-session-demo.json` 读取。`content/create-debate-session.mjs` 从固定角色与开场中取出所选嘉宾，写入 `selected_role_ids` 和等待用户输入的会话状态。

社区养老话题经用户确认的五个身份候选保存在 `dist/data/debate-care-roles.json`，可从 `/data/debate-care-roles.json` 读取。`identity_review: "accepted_for_test"` 仅表示身份标签适合继续试聊，专题材料与角色论据仍是演示草稿。

这些条目的状态均为演示草稿。知乎搜索返回的是片段，并非回答全文；接口返回的评论没有独立直达链接，暂不作为关键表述的唯一依据。`verification_status: "unreviewed"` 表示背景、观点归纳和来源对应仍需审核。网页可以接入演示，但不得把这些草稿显示为已审核发布的专题。退休和社区养老的背景材料另补了正式政策来源，其他未核实信息列在各条目的 `review_flags` 中。
