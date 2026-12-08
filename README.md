# 角色配置面板（SillyTavern 扩展）

把角色卡里 `extensions.yyai.ui` 的结构化配置渲染成一个可点的面板，
选完点「应用」后，这条消息会替换成纯文字设定，之后对话只吃文字。

## 功能

- 预设项（姓名 / 年龄 / 身份 / 外貌 …）直接改
- 选项组（性格 / 性别 / 人称 / 癖好 …）点选
- 多个备选开场，选一个
- 一键把选好的内容拼成纯文字，写回消息并保存聊天

## 安装

### 方式一：手动放目录（推荐，已完成）

把本目录放到：

- 全局：`public/scripts/extensions/third-party/yyai-config`
- 或用户级：`data/default-user/extensions/yyai-config`

刷新浏览器页面即可。

### 方式二：酒馆「安装扩展」

前提：本目录已经推送成一个公开的 Git 仓库（GitHub / Gitee 都行）。
在酒馆里 扩展 → 安装扩展 → 填仓库地址，例如：

```
https://github.com/你的用户名/yyai-config
```

注意：用网址安装会装到 `data/default-user/extensions/`，
如果之前已经手动放过一份，请先删掉旧的，否则会出现两个 ⚙ 按钮。

## 前提

角色卡里要有 `extensions.yyai.ui` 数据（本项目导出器 v4 起会自动写入）。
没有这张字段的普通角色卡不会显示按钮。这里的数据不进上下文，只给面板用。