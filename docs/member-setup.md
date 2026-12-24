# AI 藝術提示詞實驗室的會員與收藏

正式站 https://ai-prompt-lesson.codinglu.tw/ 使用 https://codinglu.tw 的會員面板。第一次點「登入 CodingLu」會開啟面板，接著點「使用 Google 登入」。在同一瀏覽器已登入主站時會直接看到帳號名稱。點「登出」後在面板選「登出 CodingLu」，已串接的網站也會登出。

## 維護

- 主站 `alu1006/codinglu-next` 的 `public/member-tools.json` 只登記完整的 HTTPS 來源。主站同時部署 `member-client.js`、`member-panel.html`、`member-panel.js`、`prompt-favorites.mjs`、`prompt-model.mjs`。先更新主站，再發布本專案。
- 主站在自己的來源內以 Firebase 取得身份，Firestore 規則繼續限制只有本人可以操作 `users/{uid}/favorites/{id}`。工具接收顯示名稱、臨時面板識別碼與目前帳號的收藏。Google 或 Firebase 的登入憑證不會傳給子站。
- 工具沿用原本的收藏資料。訪客資料保存在本機 `savedPrompts`。登入後只顯示目前帳號的收藏，切換帳號會清空原畫面並中止尚未送出的匯入。要將本機收藏複製進目前帳號，請使用「匯入本機」並核對帳號。既有資料會保留，重複內容不會覆寫。
- 舊版 Vercel 的 `VITE_FIREBASE_API_KEY`、`VITE_FIREBASE_AUTH_DOMAIN`、`VITE_FIREBASE_PROJECT_ID` 和 `VITE_FIREBASE_APP_ID` 目前僅供清除本子站舊版獨立登入。這些變數必須維持為原有公開 Web 設定。不要放入服務帳號私鑰。先前已開啟的舊版分頁應重新整理。
- 本機與預覽網域無法存取正式站收藏，可用本機收藏測試畫面。正式站若顯示連線失敗，可檢查主站來源登記、面板 CSP、JavaScript 資源、瀏覽器的彈出視窗與儲存限制。

## 驗收

1. 在本專案 `web/` 執行 `npm ci`、`npm test` 和 `npm run build`。
2. 在主站執行 `node --test tests/prompt-favorites.test.mjs tests/shared-member-client.test.mjs`。
3. 用測試帳號分別從主站與本工具登入、重整及登出，檢查另一分頁是否同步。用專用測試資料檢查跨分頁讀取、儲存、匯入去重、移除、斷線提示與切換帳號後的隔離。
