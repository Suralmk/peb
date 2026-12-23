# The Peb website

[peb.sura.work](https://peb.sura.work): a small Vite and React site. It is its own package, so
installing it never installs the desktop app.

```
cd web
pnpm install
pnpm dev
pnpm build
```

- `src/home.tsx`: the home page. `src/features.tsx`: every skill, from `src/skills.ts`.
- `src/dock.tsx`: the one Peb on the page. `src/use-peb.ts`: how it acts out a request.
- `src/orb-art.css` is a copy of `src/orb/orb-art.css` in the app. A root test
  (`tests/unit/web-site.test.ts`) fails when the copy or the skill list falls behind.
- `public/theme.js` and `src/theme-button.tsx`: light and dark. In light mode Peb still sits on Night,
  because the brand never puts the glowing orb on a light background.
- `vercel.json`: clean addresses and security headers. No trackers, no requests to other sites.

## Vercel

Import the repository, set **Root Directory** to `web`, and leave the rest as detected. Then add
`peb.sura.work` under Settings → Domains.
