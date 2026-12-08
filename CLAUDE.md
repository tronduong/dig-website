# DIG website

The website of Duong Investment Group, a commercial real estate brokerage in Irvine, CA. Built with Astro, React and
Tailwind, and deployed on Vercel.

## Going live

Every push to `main` builds and goes live on Vercel in a minute or two. If a build fails, Vercel keeps showing the
last good version until a push fixes it, and any earlier deployment can be brought back from Vercel's list of
deployments or from git history. The build runs two checks first: `scripts/check-listings.ts` stops a broken listing
file (a bad field, a missing photo or OM) from deploying, and `scripts/check-form-settings.ts` warns when the form
settings are missing. GitHub Actions (`.github/workflows/checks.yml`) also runs the tests, the build, the type check and
the browser tests on every pull request.

## Run it

    npm install
    npm run dev           # the site at http://localhost:3000
    npm test              # unit tests
    npm run lint          # type check
    npm run build         # the production build
    npm run test:browser  # browser tests, against a build

Run `npm test` and `npm run build` before pushing a change.

## Where things are

- Pages: `src/pages/` (one file per address; `properties/[id].astro` is a listing page).
- Listings: `src/data/listings/<id>.json`, one file per listing, checked by `src/lib/listingFile.ts`.
- Team, services, FAQ copy: `src/data/`.
- Shared pieces: `src/components/`; layout, header and footer: `src/layouts/` and `src/components/layout/`.
- Styles: `src/index.css` and the `<style>` block in each page.
- Old addresses that redirect: `vercel.json`.

## Adding or changing a listing

1. Write `src/data/listings/<id>.json` (copy an existing one; `<id>` is lowercase words joined by "-", such as
   `ca-gardena-shoeteria`). `status` is Available, In Escrow, Closed or Withdrawn; Closed and Withdrawn are not shown.
2. Put its files in `public/listings/<id>/`:
   - photos as `photos/01.jpg`, `02.jpg`, ... (JPEG, about 1,800 px wide and under 500 KB each), named in `"photos"`
     in the order they show;
   - the OM as `om/offering-memorandum-<first 12 characters of the PDF's sha256>.pdf`, named in
     `"pdf": { "file": ..., "date": ... }`.
3. `npm test` and `npm run build` check every listing file and say what is wrong.

## Listing photos and OMs

Every listing's photos and OM PDF are in `public/listings/` (about 100 MB), so the site needs no outside storage. That
is fine for a few dozen listings, but git is not built for large files: as listings are added, move them to external
file storage (for example Cloudflare R2, Amazon S3 or Vercel Blob). The code is ready for it: set
`PUBLIC_FILES_BASE_URL` to the storage's public address, with the same `listings/<id>/...` paths, and the site loads
them from there (`src/lib/filesUrl.ts`). Until then, leave that setting unset.

## Settings

Copy `.env.example` to `.env` for local work, and add the same settings in Vercel. Never commit `.env` or any key. The
site needs no setting to build or run. The forms send email through Resend only once all five form settings in
`.env.example` are set, including `FORM_SENDER`, an address on a domain verified with Resend; until then they answer
that they are not set up.
