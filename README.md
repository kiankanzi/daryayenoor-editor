# Daryaye Noor writing desk

An article editor for daryayenoorclinic.com. You write on a copy of the real article page, with the site's own styles and font. It checks the article for Google, helps you link to other articles, and gives you clean code for the CMS. It never touches the CMS itself: you copy each field across and save there.

## Moving an article into the CMS

1. Open the tab **Move to the site** and press **Open the CMS**.
2. Copy the fields in order. Each one shows the label it has on the CMS form.
3. For the article text, press **Source** above the CMS text box, replace what is there with the code, and press **تایید while Source is still on**. Leaving Source view makes the CMS rewrite the code and lose the half-spaces.
4. New pictures have to be uploaded in the CMS first. The tab lists them and takes the new address.

To work on an article that is already online, choose it under **Articles > On the site**, or paste its raw code in the tab **Code**. The list on the site is refreshed every night, so use the raw code if the article changed today.

## Drafts

Drafts are kept in the browser you write in. To share them, press **Connect the team** and enter:

- your name
- the drafts repository (`owner/name`). It must be **private**; the editor refuses a public one.
- your own GitHub key, made under GitHub > Settings > Developer settings > Personal access tokens:
  - **the owner of the drafts repository:** a *fine-grained* key for only that repository, with **Contents: Read and write**
  - **everyone else** (invited to the repository first): a *classic* key with **repo** ticked. GitHub does not let invited people use fine-grained keys. A classic key opens every repository its account can reach, so use a GitHub account made just for this work.

The drafts repository can also hold `settings.json` with `{ "cms": "address of the CMS" }`. The address is kept there because this repository is public; never write it in the code.

The key is sent to GitHub only, and is forgotten when the page is closed or reloaded, unless you tick "Remember". Never put a key in this repository.

## Adding features

There is no build step and nothing to install. Change a file, reload, done.

| To add | Where |
| --- | --- |
| a tab, or anything that reacts to the article | a file in `js/features/`, plus one line in `js/features/index.js` |
| an SEO check | one entry in `CHECKS` in `js/features/checks.js`, plus its texts under `check` in both language files |
| a call to action | one entry in `BLOCKS` in `js/core/blocks.js`, plus its name under `cta` in both language files |
| a button in the bar | `js/editor/toolbar.js` |
| a menu text | `js/lang/fa.js` and `js/lang/en.js` |

`js/core/html.js` decides what code is allowed in an article. It matches what the CMS keeps, so test on the CMS before loosening it.

## Running it on your computer

```
node tools/serve.mjs              # opens on http://localhost:8770
node tests/all.mjs                # runs every test in a hidden Edge or Chrome
node tools/build-index.mjs        # reads the newest articles from the site
node tools/fetch-site-style.mjs   # reads the site's styles and font again, after a redesign
```

`site/fonts` holds the site's IRANYekan font. It is licensed to the clinic and is not free to reuse.
