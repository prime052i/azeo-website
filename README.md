# azeo website

A small static website for the azeo APC Suite: plain HTML, one stylesheet (`assets/site.css`) and one short script
(`assets/site.js`). No build step, no frameworks, and no requests outside the site: no CDNs, web fonts or analytics. It
uses the system font stack (Segoe UI on Windows, the system font elsewhere) and follows the visitor's light or dark
setting.

## Colour and motion

- **Hero bands:** a gradient of brand blue `#0F6CBD`, navy `#1B2F6B` and a deep teal moves once as the page loads, under
  a faint still grid. It is a transformed layer behind the content, so it costs little and never moves the text.
- **The azeo response curve** is drawn in once in the hero (wide screens only, `aria-hidden`), with a decorative trend
  that slides in under it and stops. It is not data and carries no numbers.
- **Nothing loops:** every decorative motion ends within 5 seconds of the page loading.
- **Accents:** the workflow steps use the Builder's phase colours (data green, models indigo, controller blue, deploy
  orange, operate teal) with a line that fills as the page scrolls; cards and the suite's components carry a coloured
  top stripe and an icon chip (inline SVG drawn for this site).
- **Scroll reveal and counters:** parts below the fold fade in; the numbers under the home page's hero count up to the
  values the page states (6 steps, 4 methods, 1 engine, 4 roles). No number is added that the page does not back.
- **Rules:** text contrast at least 4.5:1 in light and dark; under `prefers-reduced-motion` nothing moves and
  everything shows at once; without the script every part shows, the workflow line is full and the counters show
  their values.

It is made for GitHub Pages as a project site at `https://prime052i.github.io/azeo-website/`. Every link is relative, so
it works from any address, and from the files on disk.

## Pages

| File | What it is |
| --- | --- |
| `index.html` | Home: what azeo is, the azeo Builder video, what it gives you, the workflow; its first button opens the operator HMI tour |
| `suite.html` | One section per component, and security |
| `operator.html` | The operator HMI: a video tour with chapters (`#video`) and the tab-by-tab gallery (`#tour`, from `assets/hmi/tour.json`) |
| `demo.html` | The demos: links to the operator HMI tour, the azeo Builder video (`#builder-video`) and the interactive tuning page (`#try`) |
| `contact.html` | "Talk to us" |
| `404.html` | Shown by GitHub Pages for an address that does not exist; its links are absolute paths under `/azeo-website/` (below) |
| `assets/tuning-demo.html` | The interactive tuning page (one self-contained file), embedded in `demo.html`; opened on its own it shows links back to the site |
| `robots.txt`, `sitemap.xml`, `.nojekyll` | For search engines; `.nojekyll` makes GitHub Pages serve the files as they are |

## File sizes

| File | Size |
| --- | --- |
| `assets/video/builder-demo.mp4` (1080p, shown on screens 1000 px and wider) | 3.9 MiB |
| `assets/video/builder-demo-720p.mp4` (smaller screens) | 1.8 MiB |
| `assets/video/builder-demo.webm` (fallback) | 4.3 MiB |
| `assets/video/builder-poster.jpg`, `builder-captions.vtt` | 197 KiB, 2 KiB |
| `assets/video/hmi-tour-720p.mp4` (the operator tour's download and phone file), `hmi-chapters.vtt` | 3.6 MiB, 1 KiB |
| `assets/tuning-demo.html` | 563 KiB (about 76 KiB with gzip, which GitHub Pages applies) |
| `assets/og-card.png` (the picture for shared links, 1200 x 630) | 185 KiB |
| `assets/og-hmi.png` (the operator HMI page's picture for shared links, 1200 x 630) | 164 KiB |
| The HTML pages, CSS, script and icons | about 50 KiB together |
| Whole site without the operator HMI's video and pictures | about 11 MiB |

Each video has a visible *Download the video* link to its 720p MP4, with the `download` attribute (same origin, so the
browser saves it) and its size in MB (1.9 MB for the Builder video, 3.8 MB for the operator tour): change the label
when a video changes.

GitHub Pages allows files up to 100 MiB and a site up to 1 GB, so keep each video well under that.

## The operator HMI page

`operator.html` expects these files, and shows a "being prepared" note in place of each part until they exist:

- the video: `assets/video/hmi-tour.mp4` and `hmi-tour.webm`, the poster `assets/video/hmi-poster.jpg` and the captions
  `assets/video/hmi-captions.vtt` (the captions are burned in, so the track is not on by default); the video has no
  sound, so it is `muted` and a chapter link may start it;
- the chapters: the list under the video in `operator.html` (`<a id="chapter-x" data-start="seconds"
  href="assets/video/hmi-tour-720p.mp4#t=seconds">`) and the same chapters in `assets/video/hmi-chapters.vtt` (cue
  identifiers are the chapter ids). Keep the two in step; the site check compares them. A chapter link seeks the player
  and plays; without the script it opens the video file at that time;
- the tour: `assets/hmi/tour.json` and its pictures in `assets/hmi/`. `site.js` renders one card per tab; a picture opens
  larger in a `<dialog>`. Without JavaScript a note points to the video.

```json
{
  "format": "azeo.site.hmi-tour",
  "version": 1,
  "tabs": [
    {
      "id": "overview",
      "chapter": "overview",
      "title": "Overview",
      "image": "assets/hmi/overview.png",
      "width": 1920,
      "height": 1080,
      "alt": "What the picture shows, in a sentence",
      "description": "What the tab is for, in plain words",
      "roles": ["viewer", "operator", "engineer", "administrator"]
    }
  ]
}
```

Every member except `id` and `chapter` is required; `width` and `height` are the picture's pixels (they reserve its
space, so the page does not move as it loads); `roles` are those of the four that see the tab. A tab with a missing or
unknown member is left out, and the site check fails on it.

- `id` (a-z, 0-9 and `-`, unique) gives the card its address: `operator.html#overview` goes to the card,
  `operator.html#view-overview` opens its picture, and the list of screens above the gallery links to each card.
- `chapter` names a chapter of the video; the card and its enlarged picture then carry *Watch this part (m:ss)*, which
  seeks the video there and plays it. The pictures keep the order of the HMI's tabs, not the video's.
- The enlarged picture has Previous and Next (buttons, the arrow keys, a sideways swipe), keeps Tab inside it, closes
  with Escape, a click outside it or the phone's Back, and gives the focus back to the card shown last.
- `operator.html#chapter-x` or `#t=seconds` seeks the video there without playing it.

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

GitHub Pages serves `404.html` for a missing address at any depth, so its links, stylesheet and script are absolute
paths under `/azeo-website/` (the one exception to relative links): it is styled and its links work at
`.../azeo-website/a/b/missing` too. Opened from the files on disk it shows unstyled. If the site moves to its own
domain (below), replace `/azeo-website/` in `404.html` with `/`.

## A custom domain later

1. Choose the name, for example `www.example.com`.
2. Add a file `CNAME` at the root of this repository holding only that name, or enter it under **Settings**, **Pages**,
   **Custom domain** (GitHub then writes the file).
3. At the domain's DNS provider: for a subdomain such as `www`, a `CNAME` record pointing to `prime052i.github.io`; for
   the bare domain, `A` records to GitHub Pages' addresses as listed in GitHub's documentation ("Managing a custom
   domain for your GitHub Pages site").
4. When the certificate is ready, tick **Enforce HTTPS**.
5. Replace `https://prime052i.github.io/azeo-website/` in the pages, `robots.txt` and `sitemap.xml` with the new address,
   and `/azeo-website/` in `404.html` with `/`.

## Where the content comes from

Every statement on the pages describes what is built and released in the azeo APC Suite, taken from its architecture
documents, user manual and release notes. The videos and the tuning page show the azeo controller engine on a simulated
distillation column: the column is the controller's own model with every gain 15 % higher. Nothing in them is drawn by
hand.
