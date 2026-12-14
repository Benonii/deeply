# Courses page mock

A static mock of the Courses page. It loads the app's own stylesheets from `src/` and reuses their classes, so it renders in the app's UI kit. It holds no feature code and nothing in the app imports it.

Serve the repository root and open `/mocks/courses-page/index.html`, for example with `python3 -m http.server 4173`.

Query options:

- `?state=empty` shows the first-run state.
- `?state=loading` shows the loading skeleton.
- `?search=<text>` starts with a search typed in.
- `?scheme=dark` shows the dark scheme.
- `?frame=boxes` puts each course in its own box; the default draws a line between courses.
- `?filter=started`, `fresh` or `finished` starts with a progress filter on.

`node mocks/courses-page/screenshot.cjs` saves the screenshots in `screenshots/` while that server runs.
