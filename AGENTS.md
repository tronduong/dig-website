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
   Optional `"overview"`: a short paragraph shown on the listing page above Investment Highlights; `"description"` is only search data.
   Optional `"seoTitle"`: the full browser and Google title for the listing page, used as written; the visible heading stays the same.
2. Upload its files to Vercel Blob, under `listings/<id>/`, before you add the listing file:
   - photos as `photos/01.jpg`, `02.jpg`, ... (JPEG, about 1,800 px wide and under 500 KB each), named in `"photos"`
     in the order they show;
   - the OM as `om/offering-memorandum-<first 12 characters of the PDF's sha256>.pdf`, named in
     `"pdf": { "file": ..., "date": ... }`.
3. `npm test` and `npm run build` check every listing file and say what is wrong.

## When a deal closes

1. If it was a listing, set its `status` to Closed (never delete the file). It leaves the listings.
2. Add it to `src/data/recentSales.ts` with one good real photo in `public/images/recent-sales/` (about 1,200 px wide,
   under 300 KB, no prices or broker signs in the photo), city and state, property type, and one sentence:
   "DIG closed this [type] in [City], [ST] in [year]." No prices, no buyer or seller role, and say "closed", not "sold".
3. Facts come from the escrow timeline and the deal's OM or proposal. Ask Ron when anything is missing.

## Listing photos and OMs

Listing photos and OM PDFs are stored in Vercel Blob, not in this repo. The site loads them from
`https://7kiydjgmy8s6uukz.public.blob.vercel-storage.com/listings/<id>/...` (`src/lib/filesUrl.ts`). To use a
different files address, set `PUBLIC_FILES_BASE_URL` in Vercel; when it is unset or empty, the site uses the Blob
address. `npm test` checks that every photo and OM named in a listing file opens in storage.

The Blob upload key stays in Vercel and on the upload computer. Never put it in this repo.

## Settings

Copy `.env.example` to `.env` for local work, and add the same settings in Vercel. Never commit `.env` or any key. The
site needs no setting to build or run. The forms send email through Resend only once all five form settings in
`.env.example` are set, including `FORM_SENDER`, an address on a domain verified with Resend; until then they answer
that they are not set up.
