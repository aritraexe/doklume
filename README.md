# Doklume

Free, private file tools that run entirely in the browser. No uploads, no accounts, no tracking.

- **PDF:** merge, split, compress, PDF to images, images to PDF, organize, page numbers, watermark, PDF to text, Word to HTML/text, Markdown and HTML, text to PDF, spreadsheet converter, JSON/YAML
- **Images:** compress, upscale, remove background, passport photo maker, resize, crop, rotate, convert, HTML to image, watermark, blur face
- **Audio and video:** convert, extract, trim, merge, speed/volume/fades, recorder, video to GIF, trim, compress, mute, capture frame, screen recorder
- **Utilities:** QR codes, unit converter, text tools, password generator

## Deploy on GitHub Pages

1. Create a repository and upload the complete site, including `index.html`, `css/`, `js/`, `favicon.png`, and the `assests/` directory.
2. Open **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
3. Your site appears at `https://<username>.github.io/<repository>/`.

No build step is needed. Keep the directory structure intact when deploying so the linked stylesheets, scripts, favicon, and assets resolve correctly.
For local previews, serve the repository through HTTP instead of opening `index.html` directly; browsers block the category-fragment requests from `file://` URLs.

## Source layout

- `index.html` contains the shared shell, navigation, footer, and initial homepage so the page can render before JavaScript finishes loading.
- `pages/pdf.html`, `pages/images.html`, `pages/audio-video.html`, `pages/utilities.html`, `pages/privacy.html`, and `pages/terms.html` keep the remaining view markup separate. `js/page-loader.js` loads these fragments into the existing hash-routed single-page app before the tool runtime starts.
- `css/base.css`, `css/components.css`, and `css/theme.css` contain the styles, linked in cascade order.
- `js/theme-init.js` applies the saved theme before rendering; `js/theme-toggle.js` handles theme changes.
- `js/app.js` contains the shared tool runtime and interactions. Tool handlers share helpers and state, so they remain in one ordered runtime to avoid changing behavior.

## Notes

- Libraries load from cdnjs and jsDelivr at pinned versions: pdf-lib, pdf.js, JSZip, qrcode-generator, mammoth, marked, turndown, SheetJS, js-yaml, lamejs and MediaPipe Selfie Segmentation. The passport photo tool downloads the segmentation model when needed; photos remain in the browser and are not uploaded.
- Home page category and search totals are calculated from rendered tool cards and update when cards are added or removed. Each category ends with a “View all” card linking to its full tool page.
- Replace the placeholder logo: search `index.html` for `LOGO:` and swap the inline SVG for your own.
- Video trim, compress and mute are re-recorded in real time in the browser.
- Microphone and screen recording need HTTPS (GitHub Pages provides it) and browser permission.

## Content protection

The page applies browser-side deterrents to casual copying, including disabling text selection, context menus, logo dragging, and common save/print shortcuts. Editable controls and the app's generated copy/download actions remain available. These measures are not security: visitors can still retrieve public HTML and assets from the network or browser tools, and can capture rendered content.

GitHub Pages serves this site as public static files, so it cannot enforce per-user access to its source or assets. To restrict access, put protected pages and original assets behind an authenticated server or access gateway, enforce authorization on every request, and keep originals in private storage. Short-lived signed URLs and watermarks can add friction, but anything delivered to a browser can still be captured by an authorized visitor.
