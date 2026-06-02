import Head from "next/head";
import { useEffect, useMemo, useState } from "react";
import { maintenanceChecks } from "../lib/checks";

const pluginStatuses = ["更新済み", "確認中", "更新待ち", "要調査"];

const emptySite = {
  id: null,
  name: "",
  url: "",
  wordpress: "",
  php: "",
  backup: "",
  theme: "",
  memo: "",
  checks: maintenanceChecks.map(() => false),
  plugins: [],
};

export default function Home() {
  const [sites, setSites] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [site, setSite] = useState(emptySite);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [report, setReport] = useState("");

  useEffect(() => {
    loadSites();
  }, []);

  useEffect(() => {
    if (!activeId) return;
    loadSite(activeId);
  }, [activeId]);

  const checkedCount = site.checks.filter(Boolean).length;
  const progress = Math.round((checkedCount / maintenanceChecks.length) * 100);
  const status = progress >= 86 ? "良好" : progress >= 58 ? "確認中" : "要対応";

  const reportText = useMemo(() => {
    const pluginLines = site.plugins
      .map((plugin) => `- ${plugin.name || "未入力"} ${plugin.version || ""}: ${plugin.status}`)
      .join("\n");
    const checkLines = maintenanceChecks
      .map((label, index) => `- [${site.checks[index] ? "x" : " "}] ${label}`)
      .join("\n");

    return [
      `# ${site.name} 月次点検レポート`,
      "",
      `URL: ${site.url}`,
      `WordPress: ${site.wordpress || "-"}`,
      `PHP: ${site.php || "-"}`,
      `テーマ: ${site.theme || "-"}`,
      `最終バックアップ: ${site.backup || "-"}`,
      `点検進捗: ${checkedCount}/${maintenanceChecks.length}`,
      "",
      "## セキュリティチェック",
      checkLines,
      "",
      "## プラグイン",
      pluginLines || "- 登録なし",
      "",
      "## 更新履歴メモ",
      site.memo || "なし",
    ].join("\n");
  }, [checkedCount, site]);

  async function loadSites(nextActiveId) {
    setLoading(true);
    const response = await fetch("/api/sites");
    const data = await response.json();
    setSites(data.sites);
    setActiveId(nextActiveId ?? data.sites[0]?.id ?? null);
    setLoading(false);
  }

  async function loadSite(id) {
    const response = await fetch(`/api/sites/${id}`);
    if (!response.ok) return;
    const data = await response.json();
    setSite(data.site);
  }

  function updateField(field, value) {
    setSite((current) => ({ ...current, [field]: value }));
  }

  function updateCheck(index, checked) {
    setSite((current) => ({
      ...current,
      checks: current.checks.map((value, checkIndex) => (checkIndex === index ? checked : value)),
    }));
  }

  function updatePlugin(index, field, value) {
    setSite((current) => ({
      ...current,
      plugins: current.plugins.map((plugin, pluginIndex) =>
        pluginIndex === index ? { ...plugin, [field]: value } : plugin,
      ),
    }));
  }

  async function addSite() {
    const response = await fetch("/api/sites", { method: "POST" });
    const data = await response.json();
    await loadSites(data.site.id);
  }

  async function saveSite() {
    if (!site.id) return;
    setSaving(true);
    const response = await fetch(`/api/sites/${site.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(site),
    });
    const data = await response.json();
    setSite(data.site);
    await loadSites(data.site.id);
    setSaving(false);
  }

  async function deleteActiveSite() {
    if (!site.id) return;
    const confirmed = window.confirm(`${site.name} を削除しますか？`);
    if (!confirmed) return;

    await fetch(`/api/sites/${site.id}`, { method: "DELETE" });
    setSite(emptySite);
    await loadSites();
  }

  function addPlugin() {
    setSite((current) => ({
      ...current,
      plugins: [...current.plugins, { name: "", version: "", status: "確認中" }],
    }));
  }

  function removePlugin(index) {
    setSite((current) => ({
      ...current,
      plugins: current.plugins.filter((_, pluginIndex) => pluginIndex !== index),
    }));
  }

  return (
    <>
      <Head>
        <title>WP Maintenance Ledger</title>
        <meta name="description" content="WordPress保守点検項目を管理するWebアプリ" />
      </Head>

      <main className="app-shell">
        <section className="workspace">
          <aside className="sidebar" aria-label="登録サイト">
            <div className="brand">
              <span className="brand-mark" aria-hidden="true">
                W
              </span>
              <div>
                <p className="eyebrow">Maintenance</p>
                <h1>WP Ledger</h1>
              </div>
            </div>

            <button className="add-button" type="button" onClick={addSite}>
              + サイト追加
            </button>

            <nav className="site-list" aria-label="サイト一覧">
              {sites.map((item) => (
                <button
                  className={`site-tab${item.id === activeId ? " active" : ""}`}
                  key={item.id}
                  type="button"
                  onClick={() => setActiveId(item.id)}
                >
                  <strong>{item.name}</strong>
                  <span>{item.url}</span>
                </button>
              ))}
            </nav>
          </aside>

          <section className="main-panel" aria-live="polite">
            <header className="toolbar">
              <div>
                <p className="eyebrow">Selected site</p>
                <h2>{loading ? "読み込み中" : site.name || "-"}</h2>
              </div>
              <div className="toolbar-actions">
                <button className="danger-button" type="button" onClick={deleteActiveSite}>
                  削除
                </button>
                <button className="ghost-button" type="button" onClick={saveSite}>
                  {saving ? "保存中" : "保存"}
                </button>
                <button className="primary-button" type="button" onClick={() => setReport(reportText)}>
                  月次レポート
                </button>
              </div>
            </header>

            <section className="summary-grid" aria-label="保守状況サマリー">
              <Metric label="WordPress" value={site.wordpress || "-"} />
              <Metric label="PHP" value={site.php || "-"} />
              <Metric label="点検進捗" value={`${progress}%`} />
              <Metric label="最終バックアップ" value={site.backup || "-"} />
            </section>

            <form className="detail-grid">
              <section className="panel">
                <div className="panel-heading">
                  <h3>基本情報</h3>
                  <span className="status-pill">{status}</span>
                </div>

                <TextField label="サイト名" value={site.name} onChange={(value) => updateField("name", value)} />
                <TextField label="URL" type="url" value={site.url} onChange={(value) => updateField("url", value)} />
                <div className="field-row">
                  <TextField
                    label="WordPress"
                    value={site.wordpress}
                    onChange={(value) => updateField("wordpress", value)}
                  />
                  <TextField label="PHP" value={site.php} onChange={(value) => updateField("php", value)} />
                </div>
                <TextField
                  label="最終バックアップ日"
                  type="date"
                  value={site.backup}
                  onChange={(value) => updateField("backup", value)}
                />
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <h3>セキュリティチェック</h3>
                  <span>
                    {checkedCount}/{maintenanceChecks.length}
                  </span>
                </div>
                <div className="checklist">
                  {maintenanceChecks.map((label, index) => (
                    <label className="check-item" key={label}>
                      <input
                        checked={site.checks[index] ?? false}
                        type="checkbox"
                        onChange={(event) => updateCheck(index, event.target.checked)}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <h3>プラグイン</h3>
                  <button className="small-button" type="button" onClick={addPlugin}>
                    追加
                  </button>
                </div>
                <div className="table">
                  <div className="plugin-row">
                    <span>名称</span>
                    <span>Version</span>
                    <span>Status</span>
                    <span></span>
                  </div>
                  {site.plugins.map((plugin, index) => (
                    <div className="plugin-row" key={`${plugin.id ?? "new"}-${index}`}>
                      <input
                        aria-label="プラグイン名"
                        value={plugin.name}
                        onChange={(event) => updatePlugin(index, "name", event.target.value)}
                      />
                      <input
                        aria-label="プラグインバージョン"
                        value={plugin.version}
                        onChange={(event) => updatePlugin(index, "version", event.target.value)}
                      />
                      <select
                        aria-label="プラグイン状態"
                        className="plugin-status"
                        value={plugin.status}
                        onChange={(event) => updatePlugin(index, "status", event.target.value)}
                      >
                        {pluginStatuses.map((statusOption) => (
                          <option key={statusOption} value={statusOption}>
                            {statusOption}
                          </option>
                        ))}
                      </select>
                      <button
                        aria-label="削除"
                        className="remove-plugin"
                        type="button"
                        onClick={() => removePlugin(index)}
                      >
                        x
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <h3>テーマ</h3>
                  <span>有効テーマを記録</span>
                </div>
                <TextField label="テーマ名" value={site.theme} onChange={(value) => updateField("theme", value)} />
                <label>
                  更新履歴メモ
                  <textarea rows="7" value={site.memo} onChange={(event) => updateField("memo", event.target.value)} />
                </label>
              </section>
            </form>
          </section>
        </section>
      </main>

      {report ? (
        <div className="dialog-backdrop" role="presentation">
          <section className="report-modal" role="dialog" aria-modal="true" aria-label="月次点検レポート">
            <div className="panel-heading">
              <h3>月次点検レポート</h3>
              <button className="icon-button" type="button" aria-label="閉じる" onClick={() => setReport("")}>
                x
              </button>
            </div>
            <textarea rows="14" readOnly value={report} />
          </section>
        </div>
      ) : null}
    </>
  );
}

function Metric({ label, value }) {
  return (
    <article className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function TextField({ label, onChange, type = "text", value }) {
  return (
    <label>
      {label}
      <input type={type} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}
