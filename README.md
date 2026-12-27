# Rally

Rally is a React badminton coach with video review, Shadow Training and on-device pose tracking.

## Development

Use Node 22.12+ and run `npm ci` followed by `npm run dev`. Vite serves the frontend. For the full app, run `vercel dev` with the project linked and the server variables configured. The production build uses `npm run build` and serves `dist/` alongside the existing Vercel function in `api/review.mjs`.

Keep `OPENAI_API_KEY` and `RALLY_ACCESS` server-side. Use a random owner secret of at least 32 characters. Never add a VITE_ prefix to secrets. Open the trusted site with the fragment `#access=<owner-secret>` to issue temporary phone passes. Keep this link private. The browser strips the token from the URL and retains it in session storage. Anonymous visitors can preview clips and use the overlay. AI reviews send 12 stills and may incur charges.

Sessions remain in local storage for the current browser and origin. A different preview domain will have its own history. MediaPipe loads from `public/pose` when tracking is enabled.

## Tests

- `npm test` checks the coaching rubric.
- `npm run test:browser` builds the frontend and exercises it in installed Google Chrome using isolated browser contexts, a synthetic clip and mocked API requests. No credentials are required.
