# 部署遷移

此儲存庫包含前端、API、Worker 與套件設定。`migration/cloudflare` 分支可獨立部署到 Cloudflare Worker；GitHub Pages 只能放靜態頁面，不能執行本專案的作品 API。

新站使用原本的 Firebase/Google Drive 登入與獨立 D1 資料庫。`schema/cloudflare.sql` 建立 `works` 和 `image_chunks`。私人作品仍由使用者的 Google Drive 管理。執行環境的金鑰及線上資料未隨程式碼匯出。

2026-12-08 已從舊站搬移 20 筆公開作品與 22 張圖片。新舊站的作品欄位逐筆相同，22 張圖片的 SHA-256 雜湊也相同；一次性匯入 API 和按鈕已移除。舊站仍保留，以便需要時回查。

