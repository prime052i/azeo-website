# azeo website

A small static website for the azeo APC Suite: plain HTML, one stylesheet (`assets/site.css`) and one short script
(`assets/site.js`). No build step, no frameworks, and no requests outside the site: no CDNs, web fonts or analytics. It
uses the system font stack (Segoe UI on Windows, the system font elsewhere) and follows the visitor's light or dark
setting.

It is made for GitHub Pages as a project site at `https://prime052i.github.io/azeo-website/`. Every link is relative, so
it works from any address, and from the files on disk.

## Pages

| File | What it is |
| --- | --- |
| `index.html` | Home: what azeo is, the azeo Builder video, what it gives you, the workflow |
| `suite.html` | One section per component, and security |
| `demo.html` | The azeo Builder and Operator app videos, and the interactive tuning page |
| `contact.html` | "Talk to us". **No contact details yet:** add approved ones at the `TODO (owner)` comment |
| `404.html` | Shown by GitHub Pages for an address that does not exist |
| `assets/tuning-demo.html` | The interactive tuning page (one self-contained file), embedded in `demo.html` |
| `robots.txt`, `sitemap.xml`, `.nojekyll` | For search engines; `.nojekyll` makes GitHub Pages serve the files as they are |
| `check-site.cjs` | The site check (below) |

## File sizes

| File | Size |
| --- | --- |
| `assets/video/builder-demo.mp4` (1080p, shown on screens 1000 px and wider) | 3.9 MiB |
| `assets/video/builder-demo-720p.mp4` (smaller screens) | 1.8 MiB |
| `assets/video/builder-demo.webm` (fallback) | 4.3 MiB |
| `assets/video/builder-poster.jpg`, `builder-captions.vtt` | 197 KiB, 2 KiB |
| `assets/tuning-demo.html` | 563 KiB (about 76 KiB with gzip, which GitHub Pages applies) |
| `assets/og-card.png` (the picture for shared links, 1200 x 630) | 185 KiB |
| The HTML pages, CSS, script and icons | about 50 KiB together |
| Whole site without the Operator video | about 11 MiB |

The Operator video files (`assets/video/operator-demo.mp4`, `operator-demo.webm`, `operator-poster.jpg`,
`operator-captions.vtt`) are referenced by `demo.html`. Until they are added, the page shows "This video is being
prepared" in their place instead of an empty player. GitHub Pages allows files up to 100 MiB and a site up to 1 GB, so
keep each video well under that.

## Preview locally

- Open `index.html` in a browser. Everything works from the files on disk, including the videos and the embedded
  tuning page.
- Or serve the folder with any static web server and open the address it prints. This shows the pages as GitHub
  Pages will, including the 404 page.

## Publish with GitHub Pages

1. Create an empty repository named `azeo-website` under the account `prime052i` on GitHub (public, without a README).
2. In this folder: `git remote add origin https://github.com/prime052i/azeo-website.git`, then `git push -u origin main`.
3. On GitHub: **Settings**, **Pages**, **Build and deployment**: Source **Deploy from a branch**, Branch **main**,
   folder **/ (root)**, **Save**.
4. After a minute or two the site is at `https://prime052i.github.io/azeo-website/`.
5. Check a shared link: paste the address into a message or a link-preview tool and see the title, description and
   picture (`og:image`).

Every page carries absolute `og:url`, `og:image` and canonical addresses for that location. If the site moves, replace
`https://prime052i.github.io/azeo-website/` in every HTML file, `robots.txt` and `sitemap.xml`.

`robots.txt` only counts at the root of a domain, so on a project site it is ignored until the site has its own domain;
`sitemap.xml` can be submitted to search engines directly.

The 404 page uses relative links, so it is styled correctly for a missing page at the site's top level
(`.../azeo-website/missing.html`); for a missing page in a sub-folder its styles may not load. With a custom domain
(below) this is the same for every top-level address.

## A custom domain later

1. Choose the name, for example `www.example.com`.
2. Add a file `CNAME` at the root of this repository holding only that name, or enter it under **Settings**, **Pages**,
   **Custom domain** (GitHub then writes the file).
3. At the domain's DNS provider: for a subdomain such as `www`, a `CNAME` record pointing to `prime052i.github.io`; for
   the bare domain, `A` records to GitHub Pages' addresses as listed in GitHub's documentation ("Managing a custom
   domain for your GitHub Pages site").
4. When the certificate is ready, tick **Enforce HTTPS**.
5. Replace `https://prime052i.github.io/azeo-website/` in the pages, `robots.txt` and `sitemap.xml` with the new address.

## The site check

`check-site.cjs` uses Playwright with Microsoft Edge. It serves the folder on a local port of its own, opens every page
at 360, 768 and 1440 px wide in light and dark, and fails on:

- console errors, script errors, failed requests and any request that leaves the site;
- horizontal overflow, the embedded tuning page not fitting its frame exactly;
- broken internal links or anchors, images without `alt`, missing landmarks, the wrong active menu item, a video
  without a description or captions track, a captions track on by default (the captions are in the picture), body text
  below 4.5:1 contrast, the first Tab stop not being "Skip to content", a missing description or Open Graph tags;
- any server, domain, account or example name, address, port, path, email, internal number, vendor or vendor product
  name, or hype word in any text file of the site. The names are kept in the script as salted hashes, so the script
  does not publish them; `node check-site.cjs --hash <word>` gives the hash of a new word to add (lower-case for the
  `LOWER` list).

```shell
npm install playwright          # once, anywhere; or point PLAYWRIGHT at an existing copy of the package
node check-site.cjs             # fails while the Operator video files are missing
node check-site.cjs --allow-pending-operator
```

Screenshots go to `../azeo-website-shots`, outside the site, so they are never published (`SHOTS` changes the folder).

## Where the content comes from

Every statement on the pages describes what is built and released in the azeo APC Suite, taken from its architecture
documents, user manual and release notes. The videos and the tuning page show the azeo controller engine on a simulated
distillation column: the column is the controller's own model with every gain 15 % higher. Nothing in them is drawn by
hand.
