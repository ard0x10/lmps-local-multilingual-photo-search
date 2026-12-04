# LMPS

**Local Multilingual Photo Search.** Pick a folder of photos and find them by
describing what is in them, in your own language: "kırmızı otobüs", "a dog on
the beach", "Schnee in den Bergen". The search model runs in your browser, so
the photos never leave your computer.

**Fully client-side.** No server, no account, no upload: the model runs on your
device.

**Try it: [lmps-local-multilingual-photo-searc.vercel.app](https://lmps-local-multilingual-photo-searc.vercel.app)**

![Searching a folder of 36 photos for "red and white lighthouse": the three lighthouse photos come first.](docs/screenshots/3-search.png)

## How it works

![Each photo and the search are turned into 768 numbers by the same model; the photos whose numbers are closest to the search come first.](docs/screenshots/how-it-works.png)

1. **The model downloads once.** The first visit downloads the search model and
   the browser keeps it, so later visits start without downloading.
2. **You choose a folder.** LMPS reads the photos in it, subfolders included,
   and turns each one into a list of numbers that describes what the picture
   shows.
3. **You type a description.** The description becomes a list of numbers the
   same way, and the photos whose numbers are closest come first. There are no
   tags or keywords: a photo is found by what it shows, even though nothing
   about it was ever written down.

You can search while the folder is still being scanned. Results come from the
photos scanned so far and update as more are added.

| First visit | Choosing a folder |
| --- | --- |
| ![The search model downloading, with a link to the smaller English-only model.](docs/screenshots/1-download.png) | ![The folder screen, before any photos are chosen.](docs/screenshots/2-choose-folder.png) |
| **Opening a result** | **Settings** |
| ![A result opened full size, with arrows to the previous and next result.](docs/screenshots/4-viewer.png) | ![Settings, where the search model is chosen.](docs/screenshots/5-settings.png) |

## Two models

| In settings | Model | Download | Searches in |
| --- | --- | --- | --- |
| Multilingual (default) | SigLIP base multilingual | 395 MB | Many languages |
| Small | CLIP ViT-B/32 | 156 MB | English only |

There is no language selector: the multilingual model understands the search
in whatever language it is typed. Changing the model in settings downloads the
new one, removes the old one and scans the folder again.

## Privacy

- Photos are read on your computer and are never uploaded. The only server
  LMPS talks to is the one the model files come from.
- Nothing is saved between visits: not the folder, not the scan. You choose
  the folder each time, and closing the tab clears everything. Only the model
  files stay in the browser's cache.
- The site's Content Security Policy blocks requests to any other server.
  There are no analytics and no cookies.

## Browsers and formats

LMPS has been tried in current Chrome and Firefox on desktop. It reads
JPEG, PNG, WebP, GIF, BMP and AVIF. HEIC photos, the default format on iPhones,
are skipped for now.

## Run it locally

```sh
npm install
npm run dev       # http://localhost:5173
npm run build     # static output in dist/
npm run preview   # serves the build with the same headers as the live site
```

The build is a static site. It needs two headers to use more than one CPU core,
`Cross-Origin-Opener-Policy: same-origin` and
`Cross-Origin-Embedder-Policy: require-corp`; `vercel.json` sets them together
with the Content Security Policy.

## Credits

- [SigLIP base multilingual](https://huggingface.co/google/siglip-base-patch16-256-multilingual)
  by Google, Apache 2.0, run from the ONNX export
  [pulsejet/siglip-base-patch16-256-multilingual-onnx](https://huggingface.co/pulsejet/siglip-base-patch16-256-multilingual-onnx).
- [CLIP ViT-B/32](https://huggingface.co/openai/clip-vit-base-patch32) by
  OpenAI, MIT, run from the ONNX export
  [Xenova/clip-vit-base-patch32](https://huggingface.co/Xenova/clip-vit-base-patch32).
- [Transformers.js](https://github.com/huggingface/transformers.js) (Apache 2.0)
  and [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT) run the
  models in the browser.
- [React](https://react.dev) (MIT) and [i18next](https://www.i18next.com) (MIT)
  for the interface.
- The sample photos in the screenshots are public domain (CC0) photos from
  Wikimedia Commons, listed with their authors in
  [docs/screenshots/PHOTOS.md](docs/screenshots/PHOTOS.md).

## License

[MIT](LICENSE). You can use, change and host your own copy, for personal or
commercial use. Keep the copyright and license notice with the code.
