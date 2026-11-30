# 問片 · VideoAsk

[简体中文](README.md) · **繁體中文** · [English](README.en.md) · [日本語](README.ja.md) · [Español](README.es.md)

將 YouTube 連結傳送到 Gemini 小視窗，並在 YouTube 頁面查看傳送進度。擴充功能會使用支援的瀏覽器語言，其他語言預設顯示英文。

## 從原始碼安裝

1. 在 GitHub 選擇 **Code → Download ZIP**，再解壓縮。
2. 在 Edge 開啟 `edge://extensions`，或在 Chrome 開啟 `chrome://extensions`。啟用「開發人員模式」，選擇「載入解壓縮的擴充功能」，並選取解壓縮後的 `extension` 資料夾。
3. 重新整理已開啟的 YouTube 頁面。首次使用時，在問片設定中同意傳送選取的 YouTube 連結並儲存。

## 使用問片

- 在 YouTube 影片頁面的空白處按右鍵，即可傳送目前影片或附上目前播放時間。在影片縮圖或連結上按右鍵，可以直接傳送該連結。瀏覽器可能將選項收在「問片」子選單。
- 按 **Alt+Q** 傳送目前的 YouTube 頁面，按 **Alt+W** 附上目前播放時間。也可點選工具列圖示或浮動按鈕。兩組快速鍵都能在瀏覽器的擴充功能快速鍵設定中修改或清除。
- 預設只傳送連結。你可在「進階設定」啟用追問草稿。連結提交後，問片會填入草稿。等 Gemini 回覆後，需要時再自行按 Enter 傳送。
- 小視窗約為 520 × 640，會在可用的副螢幕或右下角開啟，不主動取得焦點。YouTube 頁面會顯示傳送進度。如需手動處理，請查看 Gemini 小視窗。

## 開發

執行 `node --test tests/link-shuttle.test.mjs`。上架時將 `extension` 內的檔案壓成 ZIP，並把 `LICENSE` 放在壓縮檔根目錄。另見[隱私權政策](PRIVACY.md)。

問片是基於 [Open with Gemini](https://github.com/michaljonik/open-with-gemini) 的獨立擴充功能，採用 [MIT 授權條款](LICENSE)。
