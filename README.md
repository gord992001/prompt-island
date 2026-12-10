# 提示島 Prompt Island

提示島是收集創作圖片與生成提示詞的工具。可以把有用的組合存到 Google Drive，日後按分類、模型或關鍵字翻找，也能把選定的作品分享到公開牆。

[開啟提示島預覽站](https://prompt-island-preview.price-island-tw-1103.workers.dev/)

Google 登入的圖片與提示詞收藏網站。私人資料由瀏覽器直接存進使用者的 Google Drive appDataFolder，以 `promptIsland=work-v1` 分開管理，不讀寫比價島收藏。

## 功能

- 公開作品牆：圖片在上、提示詞在下，分類、模型與關鍵字篩選、複製完整提示詞。
- Google 登入：沿用比價島 Firebase 專案 `price-island`，需將本網站正式網域加入 Firebase 授權網域及 Google API key 網站限制。
- Drive 收藏：每作品獨立 JSON，包含優化圖片與提示詞；資料不存網站私人資料庫。
- 預設私人；公開時複製圖片到 R2、公開提示詞及索引到 D1。取消公開刪除網站副本，保留 Drive 原檔。
- 刪除作品會先移除公開副本，再永久刪除 Drive 檔案，介面有確認。
- 公開寫入後端驗證 Firebase RS256 ID Token、Google provider、email_verified 及 owner；Drive token 僅留頁面記憶體，不傳網站伺服器。

## 限制

- 上傳 JPEG/PNG/WebP，原始圖片上限 20 MB，自動優化最長 1800px JPEG；此為收藏版本而非原尺寸檔案。
- 每帳號目前最多 200 筆；Drive 授權 50 分鐘後需重新連接。
- 公開列表每批 48 筆，搜尋與排序套用於已載入項目。
- 初始無公開作品時顯示清楚標示的攝影素材範例，不是真實使用者作品或 AI 生成範例。
- 正式 Google 登入與 Drive 端到端驗證需使用者登入及授權。

## 本機

Node 22.13+。`npm ci`、`npm run db:generate`（僅 schema 改動時）、Sites build helper 建置、使用產出的 wrangler config 套用本機遷移，再 `npm run dev`。

正式發布使用 Sites source helper，D1/R2 綁定見 `.openai/hosting.json`。發布會套用 schema migrations。

## 自行部署時的 Google 登入設定

這段供維護者部署或更換網域時使用。一般訪客請從上方的「開啟提示島預覽站」進入。

以下以原 ChatGPT Sites 網域 `prompt-island-1104.sahua992001.chatgpt.site` 為例。部署到其他網域時，請改填該環境實際使用的網域。

1. Firebase Authentication 設定 → 授權網域，加入 `prompt-island-1104.sahua992001.chatgpt.site`。
2. 若既有 Firebase 網頁 API key 有 HTTP referrer 限制，加入 `https://prompt-island-1104.sahua992001.chatgpt.site/*`；保留原有比價島來源及 API 限制。
3. 用自己的 Google 帳號登入，授權既有 `drive.appdata` 權限，確認私人存取、公開及取消公開。
