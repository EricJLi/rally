# Rally

Rally is a React badminton coach with video review, Shadow Training and on-device pose tracking.

## How it works

#### Upload a short clip of your swing - with or without a racket
#### Scan the QR code to upload the video from a phone

<img width="848" height="792" alt="Screenshot 2026-12-28 at 2 35 56 PM" src="https://github.com/user-attachments/assets/8f511ba1-3b44-4461-b811-b6e6ab872c9c" />

#### Get detailed analysis on your swing

<img width="895" height="301" alt="Screenshot 2026-12-28 at 2 38 07 PM" src="https://github.com/user-attachments/assets/9114c3fe-356b-4f78-af41-f68035a03752" />

<img width="935" height="511" alt="Screenshot 2026-12-28 at 2 38 34 PM" src="https://github.com/user-attachments/assets/e5424936-2f3d-4d4a-8233-ce0798b3f0b2" />

#### Compare yourself to pros

<img width="922" height="692" alt="Screenshot 2026-12-28 at 2 45 22 PM" src="https://github.com/user-attachments/assets/245894a2-2465-49c9-ad3b-82cd1cca4e71" />

## Development

Use Node 22.12+ and run `npm ci` followed by `npm run dev`. Vite serves the frontend. For the full app, run `vercel dev` with the project linked and the server variables configured. The production build uses `npm run build` and serves `dist/` alongside the existing Vercel function in `api/review.mjs`.

Keep `OPENAI_API_KEY` and `RALLY_ACCESS` server-side. Use a random owner secret of at least 32 characters. Never add a VITE_ prefix to secrets. Open the trusted site with the fragment `#access=<owner-secret>` to issue temporary phone passes. Keep this link private. The browser strips the token from the URL and retains it in session storage. Anonymous visitors can preview clips and use the overlay. AI reviews send 12 stills and may incur charges.

Sessions remain in local storage for the current browser and origin. A different preview domain will have its own history. MediaPipe loads from `public/pose` when tracking is enabled.

## Tests

- `npm test` checks the coaching rubric.
- `npm run test:browser` builds the frontend and exercises it in installed Google Chrome using isolated browser contexts, a synthetic clip and mocked API requests. No credentials are required.
