# Guanchao（观潮）

观潮将热点背景、讨论观点和来源整理成可阅读的专题。读者可以先了解事件和核心问题，再展开观点、查看依据，进入会谈室听不同角色讨论，并保存自己的思考。

在线体验网页：[https://cdek7sk5a94z.aiworks.site/](https://cdek7sk5a94z.aiworks.site/)

## 功能

- 发现热点：通过推荐话题或关键词进入专题。
- 阅读专题：查看背景、核心问题、观点分类、论证理由和来源。
- 参与会谈：选择一至三位角色，按段观看讨论，提出问题或观点。
- 保存记录：将思辨记录保存在当前浏览器。

## 本地运行

使用 Node.js 运行项目根目录的服务：

```bash
node preview.mjs
```

打开 [发现页](http://127.0.0.1:4173/discover-v2/)。专题页位于 `/topic-v2/`，会谈室位于 `/personas-v1/`。

会谈室的实时回应使用 DeepSeek API。在项目根目录的 `.env.local` 中配置 `DEEPSEEK_API_KEY` 后启动服务。

## 项目文档

产品规格、任务记录和验收清单见 [spec/](spec/)；专题字段见 [DATA_FIELDS.md](spec/DATA_FIELDS.md)。
