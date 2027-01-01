# Deploying Scripture Memory Formatter as a Website

This folder is a **100% static website** (no Python server, no backend, no build step, free to host forever).

## Option 1 — Netlify Drop (Fastest, 30 seconds)
1. Go to https://app.netlify.com/drop
2. Drag and drop this entire `website` folder onto the page.
3. Done — you immediately get a live `https://...netlify.app` link!

## Option 2 — GitHub Pages (Free forever)
1. Create a new GitHub repository and upload all files inside `website/` (`index.html`, `style.css`, `bible.js`, `docx.js`, `app.js`).
2. Open **Settings → Pages**.
3. Set **Source** to `Deploy from a branch`, branch `main`, folder `/ (root)`, and click **Save**.
4. Your live website will be available at `https://<username>.github.io/<repo>/`.

## Option 3 — Cloudflare Pages / Vercel
1. Connect your repository (or drag-and-drop `website/` in Cloudflare Pages).
2. Leave build command **empty** and output directory set to `website` (or `/` if uploading its contents directly).

## Features Included in the Static Website
- Connects directly to the Free Use Bible API (`bible.helloao.org`, 1,500+ translations, CORS-enabled).
- Saves optional user-provided API keys in browser `localStorage` and merges translations into one searchable dropdown.
- Always formats passages into First-Letter-Only sheets (punctuation, quotes, apostrophes, hyphens, digits, spacing, casing, first word, every Nth word).
- **Fill Page** auto-scales font size to use the full page.
- **Make Cutouts** generates a double-sided, mirrored 8-card printable cutout sheet.
- **Copy**, **Plain**, **`.docx` download** (pure client-side OOXML generator), and **Print / Save as PDF**.
