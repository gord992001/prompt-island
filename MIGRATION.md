# 部署遷移

此儲存庫包含前端、API、Worker 與套件設定。`migration/cloudflare` 分支可獨立部署到 Cloudflare Worker；GitHub Pages 只能放靜態頁面，不能執行本專案的作品 API。

新站使用原本的 Firebase/Google Drive 登入與獨立 D1 資料庫。`schema/cloudflare.sql` 建立 `works` 和 `image_chunks`。舊站公開作品的資料列與 22 張圖片須完整搬移並核對；私人作品仍由使用者的 Google Drive 管理。執行環境的金鑰及線上資料未隨程式碼匯出。

遷移分支暫含 `/api/migration`，只接受原本公開作品擁有者的 Firebase 登入，逐筆從舊站公開 API 複製作品與圖片。以新站的 `?import=1` 進入搬移介面。核對 20 筆作品及 22 張圖片後，必須移除這個暫時入口並重新部署。

