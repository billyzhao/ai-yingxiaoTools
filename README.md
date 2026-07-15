# 商拍AI (ShopAI)

本地商家的 AI 营销素材工厂。商家只需**拍照 + 说话**，AI 自动生成探店视频、宣传海报、朋友圈图文等营销素材。

## 技术栈

| 层 | 技术 |
|----|------|
| 前端 | React 18 + Vite + TypeScript + Tailwind CSS + Zustand |
| 后端 | Node.js 22 + Express + TypeScript |
| 队列 | BullMQ + Redis 7 |
| 数据库 | PostgreSQL 16 + Drizzle ORM |
| AI | GPT Image V2（图）、Seedance（视频）、火山引擎 TTS（配音） |

## 目录结构

```
shopai/
├── shared/     # 前后端共享 TS 类型
├── server/     # Express 后端 + AI 调度
├── client/     # React 前端
├── docs/       # 产品设计 / 技术方案 / 迭代计划
└── prototype/  # 高保真交互原型 (HTML)
```

## 快速开始

### 1. 启动基础设施 (PostgreSQL + Redis)

```bash
docker compose up -d
```

### 2. 安装依赖

```bash
npm install
```

### 3. 初始化数据库

```bash
cp .env.example .env   # 按需修改
npm run db:push        # 创建 4 张表
```

### 4. 启动开发服务器

```bash
npm run dev
```

- 前端: http://localhost:5173
- 后端: http://localhost:3000
- 健康检查: http://localhost:3000/api/health

## 开发约定

- 每个迭代完成需通过自测用例后再进入下一迭代
- Git 推送与服务器部署需用户确认

详见 `docs/` 目录下的设计文档。
