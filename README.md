# WP Maintenance Ledger

WordPressサイトの保守点検項目を一元管理するためのポートフォリオアプリです。

WordPress運用では、本体・PHP・プラグイン・テーマ・バックアップ・セキュリティ確認など、継続的に見るべき項目が散らばりがちです。このアプリでは、保守担当者が月次点検の状況を記録し、レポート作成まで進められる最小限の業務フローを実装しています。

## Features

- サイト情報の登録・編集・削除
- WordPress / PHP バージョン管理
- プラグイン一覧と更新ステータス管理
- 有効テーマと更新履歴メモの記録
- セキュリティチェックリスト
- バックアップ実施日の記録
- 月次点検レポートの生成
- SQLiteによるローカル永続化

## Tech Stack

- Frontend: Next.js / React
- Backend: Next.js API Routes
- Database: SQLite
- SQLite Driver: better-sqlite3
- Styling: CSS ModulesではなくグローバルCSSで最小構成

## Screenshot

![WP Maintenance Ledger app screen](output/playwright/app-home.png)

## Architecture

```text
pages/index.js
  UI、フォーム操作、レポート生成

pages/api/sites/index.js
  GET  /api/sites
  POST /api/sites

pages/api/sites/[id].js
  GET    /api/sites/:id
  PUT    /api/sites/:id
  DELETE /api/sites/:id

lib/db.js
  SQLite接続、テーブル作成、初期データ投入、CRUD

lib/checks.js
  保守チェック項目の定義
```

## Database

初回アクセス時に `data/app.db` が自動作成されます。

主なテーブル:

- `sites`: サイト基本情報
- `site_checks`: サイトごとのチェック状態
- `plugins`: サイトごとのプラグイン一覧

実データベースファイルは `.gitignore` で除外しています。

## Getting Started

```bash
npm install
npm run dev -- -p 4181 -H 127.0.0.1
```

Open:

```text
http://127.0.0.1:4181/
```

Build:

```bash
npm run build
```

## Local Auto Start

Windowsログオン時にローカルアプリを起動したい場合は、次のスクリプトを使います。

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File C:\dev\codex\portfolio02\scripts\start-portfolio02.ps1
```

この環境では、ユーザーの Startup フォルダに `portfolio02-startup.cmd` を作成し、ログオン時に `http://127.0.0.1:4181/` が起動するようにしています。

起動ログ:

```text
logs/portfolio02-next.out.log
logs/portfolio02-next.err.log
```

## Portfolio Point

このアプリは「自分の実務経験から生まれた業務改善ツール」として見せることを想定しています。

単なるCRUDではなく、WordPress保守の現場で必要になる点検観点をデータモデルに落とし込み、月次報告までの流れを一画面で扱えるようにしています。

## Future Improvements

- レポートのMarkdown / CSVダウンロード
- 点検月ごとの履歴管理
- 複数クライアント管理
- SupabaseやPostgreSQLへの移行
- 認証機能の追加
