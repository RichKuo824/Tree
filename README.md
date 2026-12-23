# Gesture Tree｜掌心聖誕

結合 **Google 四色風格**、**聖誕節氛圍** 與 **MediaPipe Hand Landmarker** 的 3D 互動聖誕樹網站。

## 目錄結構

```text
tree/
├── README.md
└── docs/
    ├── .nojekyll           # 關閉 GitHub Pages Jekyll 處理，確保 ES Modules 正常載入
    ├── index.html          # 主頁面、裝飾盤、控制列、願望、聖誕卡、盲盒與手勢預覽
    ├── styles.css          # RWD 樣式、三種配色主題、玻璃擬態面板與 Modal
    └── js/
        ├── main.js         # UI 綁定、願望 localStorage、聖誕卡、盲盒與手勢引擎
        ├── handTracker.js  # MediaPipe Tasks Vision 手部辨識（本機處理、GPU/CPU 備援）
        ├── wristKnob.js    # 食指旋鈕連續旋轉控制器（角度差 ±π、防抖、三段靈敏度）
        ├── gestureEngine.js # 統一手勢狀態機（捏合掛飾＞食指旋鈕＞握拳切燈＞張掌風雪）
        ├── blindBox.js     # 聖誕驚喜盲盒（7 款禮物、localStorage 收藏、PNG 禮物卡）
        ├── soundEffects.js # Web Audio 輕巧音效（預設關閉，互動後才啟動）
        ├── treeController.js # 可重複呼叫的動作 API（旋轉／掛飾／風雪／點燈）
        ├── treeScene.js    # Three.js 3D 粒子樹、星河變形、射線掛飾、風雪與攝影機
        ├── ornaments.js    # 6 款 3D 飾品與自訂圖片工廠（上限 24 個）
        ├── cardGenerator.js # 1200 × 1500 直式 PNG 聖誕卡產生器
        ├── textures.js     # 程式化 Canvas 光暈、雪花與地面柔影貼圖
        └── ambient.js      # 頂部燈串與背景雪花／程式括號生成
```

## 玩法介紹

### 1. 滑鼠／觸控與按鈕操作
- **旋轉視角**：左右拖曳 3D 聖誕樹，或切換「自動旋轉」。
- **裝飾聖誕樹**：於左側裝飾盤選取 6 款飾品（聖誕球、星星、鈴鐺、糖果拐杖、薑餅人、小襪子），或本機上傳圖片轉成 3D 吊飾／頂端裝飾，再點樹上掛上（也支援「自動掛上」與「自動裝飾」）。
- **場景控制**：下方控制列可切換下雪、點燈亮度、燈串模式、**聚攏／星河**粒子變形、三種配色（經典聖誕／香檳星光／極光雪夜）與重設。
- **寄一個願望與聖誕卡**：輸入最多 60 字願望（支援繁中與 emoji，安全純文字並保存在 `localStorage`），點擊「保存聖誕卡」產生 **1200 × 1500 直式 PNG** 預覽與下載。
- **聖誕驚喜盲盒**：點三下拆禮物（輕搖 → 強搖 → 揭曉），內含 7 款限定祝福禮物卡（集滿前優先抽未收集款式，保存於 `localStorage`），提供「我的收藏」、「再開一份」與 **960 × 1200 PNG** 下載。
- **音效開關**：預設關閉，點擊「音效：關」開啟輕巧 Web Audio 音效（互動後才啟動，不使用麥克風）。

### 2. 手勢魔法（按「開啟手勢魔法」啟用）
優先順序：**捏合掛飾 ＞ 食指旋鈕 ＞ 握拳切燈 ／ 張掌風雪**（所有手勢皆有按鈕替代操作）
- **🤏 捏合掛飾**：拇指與食指捏合拿起目前選取飾品，移動到樹旁放開即自動吸附掛上；期間暫停旋轉與切燈。
- **☝️ 食指旋鈕**：豎起食指、其餘三指收起，輕轉手腕即可連續正反旋轉聖誕樹（提供輕鬆／標準／精準三段靈敏度）。
- **✊ 握拳切燈**：先張開手再短暫握拳切換燈光（放開保持，具冷卻與防連發機制）。
- **🖐️ 張掌風雪**：張開手掌，手越高雪越大；左右揮動控制風向，離鏡後平順恢復。

## 固定版本依賴（不使用 latest）

- Three.js：`0.170.0`（jsDelivr import map）
- `@mediapipe/tasks-vision`：`0.10.18`（`vision_bundle.mjs` 與對應 `wasm/`，按「開啟手勢魔法」後才延遲載入）
- 模型：`hand_landmarker/float16/1/hand_landmarker.task`

## 重要提醒：攝影機權限與隱私

> 瀏覽器安全性規定：攝影機 **需要透過 `HTTPS` 或 `localhost` 開啟**，不能直接雙擊 `docs/index.html`（`file://`）。

所有攝影機影像與自訂上傳圖片皆僅於瀏覽器本機處理，不建立任何影像上傳端點，亦不包含任何金鑰或後端服務。

## 本機啟動方式

在專案根目錄開啟終端機，執行：

```powershell
python -m http.server 8000 --directory docs
```

接著用瀏覽器開啟：`http://localhost:8000`

## 部署方式（GitHub Pages）

- 發布來源：`main` 分支的 `/docs`
- 線上網址：`https://richkuo824.github.io/Tree/`
