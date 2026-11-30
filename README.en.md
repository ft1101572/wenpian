# VideoAsk · 问片

[简体中文](README.md) · [繁體中文](README.zh-TW.md) · **English** · [日本語](README.ja.md) · [Español](README.es.md)

Send YouTube links to Gemini in a compact window and follow the send status from the YouTube page. The extension uses your browser language when it supports it, with English as the fallback.

## Install from source

1. On GitHub, select **Code → Download ZIP** and extract the archive.
2. Open `edge://extensions` in Edge or `chrome://extensions` in Chrome. Turn on **Developer mode**, choose **Load unpacked**, and select the extracted `extension` folder.
3. Refresh any open YouTube tabs. On first use, open VideoAsk settings, consent to sending selected YouTube links, and save.

## Use VideoAsk

- Right-click a blank area on a YouTube video page to send the current video or include the current playback time. Right-click a video thumbnail or link to send that link. The browser may group the items under **VideoAsk**.
- Press **Alt+Q** to send the current YouTube page or **Alt+W** to include the playback time. You can also use the toolbar icon or floating button. Both shortcuts can be changed or cleared in the browser's extension shortcut settings.
- By default, Gemini receives only the link. In **Advanced settings**, you can enable a follow-up draft. After the link is submitted, VideoAsk fills in the draft. Press Enter yourself after Gemini finishes replying when you want to send it.
- The popup is about 520 × 640. It opens without taking focus, on a spare display when available or near the lower-right corner. The YouTube page shows sending progress. If sending needs your attention, check the Gemini window.

## Development

Run `node --test tests/link-shuttle.test.mjs`. For store submission, ZIP the contents of `extension` and include `LICENSE` at the archive root. See the [privacy policy](PRIVACY.md).

VideoAsk is an independent extension derived from [Open with Gemini](https://github.com/michaljonik/open-with-gemini) under the [MIT License](LICENSE).
