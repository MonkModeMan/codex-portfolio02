import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { maintenanceChecks } from "./checks";

const dataDir = path.join(process.cwd(), "data");
const dbPath = path.join(dataDir, "app.db");

let db;

export function getDb() {
  if (db) return db;

  fs.mkdirSync(dataDir, { recursive: true });
  db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  migrate(db);
  seed(db);
  return db;
}

function migrate(database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS sites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      url TEXT NOT NULL,
      wordpress TEXT NOT NULL DEFAULT '',
      php TEXT NOT NULL DEFAULT '',
      backup TEXT NOT NULL DEFAULT '',
      theme TEXT NOT NULL DEFAULT '',
      memo TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS site_checks (
      site_id INTEGER NOT NULL,
      check_index INTEGER NOT NULL,
      checked INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (site_id, check_index),
      FOREIGN KEY (site_id) REFERENCES sites(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS plugins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      site_id INTEGER NOT NULL,
      name TEXT NOT NULL DEFAULT '',
      version TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT '確認中',
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (site_id) REFERENCES sites(id) ON DELETE CASCADE
    );
  `);
}

function seed(database) {
  const count = database.prepare("SELECT COUNT(*) AS count FROM sites").get().count;
  if (count > 0) return;

  const insertSite = database.prepare(`
    INSERT INTO sites (name, url, wordpress, php, backup, theme, memo)
    VALUES (@name, @url, @wordpress, @php, @backup, @theme, @memo)
  `);
  const insertCheck = database.prepare(`
    INSERT INTO site_checks (site_id, check_index, checked)
    VALUES (?, ?, ?)
  `);
  const insertPlugin = database.prepare(`
    INSERT INTO plugins (site_id, name, version, status, sort_order)
    VALUES (?, ?, ?, ?, ?)
  `);

  const seedSites = [
    {
      name: "コーポレートサイト",
      url: "https://example.com",
      wordpress: "6.5.4",
      php: "8.2",
      backup: "2026-06-01",
      theme: "Original Theme",
      memo: "問い合わせフォームとSEOプラグインを更新。次回は画像最適化設定を確認。",
      checks: [true, true, false, true, false, true, true],
      plugins: [
        { name: "Contact Form 7", version: "5.9.8", status: "更新済み" },
        { name: "Yoast SEO", version: "22.8", status: "確認中" },
      ],
    },
    {
      name: "採用サイト",
      url: "https://recruit.example.com",
      wordpress: "6.4.5",
      php: "8.1",
      backup: "2026-05-28",
      theme: "Twenty Twenty-Four",
      memo: "応募フォームのreCAPTCHA動作確認が必要。",
      checks: [true, false, true, true, false, false, true],
      plugins: [{ name: "Site Kit", version: "1.128.0", status: "更新待ち" }],
    },
  ];

  const transaction = database.transaction(() => {
    seedSites.forEach((site) => {
      const result = insertSite.run(site);
      const siteId = result.lastInsertRowid;
      maintenanceChecks.forEach((_, index) => insertCheck.run(siteId, index, site.checks[index] ? 1 : 0));
      site.plugins.forEach((plugin, index) => {
        insertPlugin.run(siteId, plugin.name, plugin.version, plugin.status, index);
      });
    });
  });

  transaction();
}

export function listSites() {
  const database = getDb();
  return database.prepare("SELECT * FROM sites ORDER BY updated_at DESC, id DESC").all().map(serializeSite);
}

export function getSite(id) {
  const database = getDb();
  const site = database.prepare("SELECT * FROM sites WHERE id = ?").get(id);
  if (!site) return null;

  const checks = database
    .prepare("SELECT check_index, checked FROM site_checks WHERE site_id = ? ORDER BY check_index")
    .all(id);
  const plugins = database
    .prepare("SELECT id, name, version, status FROM plugins WHERE site_id = ? ORDER BY sort_order, id")
    .all(id);

  const checkValues = maintenanceChecks.map((_, index) => {
    const row = checks.find((check) => check.check_index === index);
    return Boolean(row?.checked);
  });

  return { ...serializeSite(site), checks: checkValues, plugins };
}

export function createSite() {
  const database = getDb();
  const insertSite = database.prepare(`
    INSERT INTO sites (name, url, updated_at)
    VALUES ('新規サイト', 'https://', CURRENT_TIMESTAMP)
  `);
  const insertCheck = database.prepare(`
    INSERT INTO site_checks (site_id, check_index, checked)
    VALUES (?, ?, 0)
  `);

  const transaction = database.transaction(() => {
    const result = insertSite.run();
    maintenanceChecks.forEach((_, index) => insertCheck.run(result.lastInsertRowid, index));
    return result.lastInsertRowid;
  });

  return getSite(transaction());
}

export function updateSite(id, payload) {
  const database = getDb();
  const update = database.prepare(`
    UPDATE sites
    SET name = @name,
        url = @url,
        wordpress = @wordpress,
        php = @php,
        backup = @backup,
        theme = @theme,
        memo = @memo,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = @id
  `);
  const upsertCheck = database.prepare(`
    INSERT INTO site_checks (site_id, check_index, checked)
    VALUES (?, ?, ?)
    ON CONFLICT(site_id, check_index) DO UPDATE SET checked = excluded.checked
  `);
  const deletePlugins = database.prepare("DELETE FROM plugins WHERE site_id = ?");
  const insertPlugin = database.prepare(`
    INSERT INTO plugins (site_id, name, version, status, sort_order)
    VALUES (?, ?, ?, ?, ?)
  `);

  const transaction = database.transaction(() => {
    update.run({
      id,
      name: payload.name ?? "",
      url: payload.url ?? "",
      wordpress: payload.wordpress ?? "",
      php: payload.php ?? "",
      backup: payload.backup ?? "",
      theme: payload.theme ?? "",
      memo: payload.memo ?? "",
    });

    maintenanceChecks.forEach((_, index) => {
      upsertCheck.run(id, index, payload.checks?.[index] ? 1 : 0);
    });

    deletePlugins.run(id);
    (payload.plugins ?? []).forEach((plugin, index) => {
      insertPlugin.run(id, plugin.name ?? "", plugin.version ?? "", plugin.status ?? "確認中", index);
    });
  });

  transaction();
  return getSite(id);
}

export function deleteSite(id) {
  const database = getDb();
  database.prepare("DELETE FROM sites WHERE id = ?").run(id);
}

function serializeSite(site) {
  return {
    id: site.id,
    name: site.name,
    url: site.url,
    wordpress: site.wordpress,
    php: site.php,
    backup: site.backup,
    theme: site.theme,
    memo: site.memo,
    updatedAt: site.updated_at,
  };
}
