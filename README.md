# Sales AI 3.0 — iPhone 優先 PWA

獨立個人銷售管理工具，非 Lexus 官方系統。

## 安裝
1. 解壓縮 ZIP；建立 GitHub repository。GitHub 免費方案通常需公開 repository 才能用 Pages（不要上傳客戶資料、備份、API key）。若需私有原始碼或限制存取，請選擇支援的付費方案或公司核准的 HTTPS 託管。
2. 把 index.html、manifest.webmanifest、sw.js、兩張 icon 圖片上傳到 main 分支根目錄。可直接在 GitHub 網頁上傳這五個檔案。
3. GitHub Settings → Pages → Build and deployment → Source → Deploy from a branch → main / (root) → Save。也可選 GitHub Actions 並上傳附帶的 .github/workflows/deploy.yml（兩種方式擇一）。
4. Pages 顯示部署網址後，用 iPhone Safari 開啟該 HTTPS 網址，分享 → 加入主畫面 → 開啟為網頁 App（若有選項）。
5. 第一次必須連線並等待快取完成，可到「更多 → 安裝與離線」檢查。關閉網路重新開啟測試。

## 資料遷移
在 2.0 設定中匯出 JSON，於 3.0 設定匯入。匯入會覆蓋資料，先備份。相同 origin 且相同瀏覽器儲存容器下仍使用原 2.0 localStorage key；不同網址或主畫面 Web App 不保證共用資料。備份包含明文個資，務必妥善保管；不要將備份放入 repository。

## 功能
CRM、客戶分級及跟進、任務/試乘/交車/關懷、三車比較、報價版本與貸款、列印/PDF（依系統列印功能）、分享文字（不支援則複製）、ICS 全天任務匯出（需手動匯入行事曆）、業績/年收入估算、規則式策略、六題情境訓練、品牌文案範本、每週檢討、JSON 備份。

未含生成式 AI API、官方車價自動更新、登入、雲端同步、背景推播或額外資料加密。客戶資訊僅本機儲存，需符合公司個資政策；不建議輸入真實個資至未獲授權系統。手機/電腦需手動備份遷移。離線並非永久保證，iOS/瀏覽器可能清除網站資料。報價非官方報價或核貸承諾，業績估算非薪資單。車款資料須自行核實。

## 本機測試
在目錄執行 python -m http.server 8765，瀏覽 http://localhost:8765（localhost 支援 service worker；一般手機 IP 的 HTTP 不支援）。
