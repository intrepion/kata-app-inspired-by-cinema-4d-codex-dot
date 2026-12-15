# Authored app coverage
With Node 24, run `npm ci --prefix tools/coverage --ignore-scripts --no-audit --no-fund`
then `npm run coverage`. The reporter checks that pinned TypeScript emits the
exact published app and model JavaScript, runs the original model tests and
three extra tests, and merges only matching Istanbul maps. It covers all
authored runtime modules, including the local preview server. The emitted
JavaScript is not counted twice. Tests, declarations, build tooling and static
assets are excluded; no coverage threshold is enforced.

The extra tests exercise a real preview server on an ephemeral loopback port
and app callbacks using DOM, storage and recording canvas doubles. They do
not verify real browser rendering, pixels or downloads.

For a browser smoke test, install the pinned Chromium and run the separate
browser test against the shipped app served on an ephemeral loopback port:

```sh
npm exec --prefix tools/coverage -- playwright install chromium --only-shell
npm --prefix tools/coverage run test:browser
```

The browser test checks that editing changes the Canvas pixels, playback works,
autosave survives a reload, and PNG/project downloads contain the expected
data. It does not contribute to the fixture coverage totals. An existing local
Chrome/Chromium executable can also be selected with `CHROMIUM_EXECUTABLE`.

Set `ORBITWEAVE_COVERAGE_DETAILS` to a writable file path to save the detailed
authored counters. Five defensive branches remain in the denominator. Both
drawing callers pass a stroke, the playing flags are always true after playback
starts (the stop branch returns first), and the server's second containment
check is behind an earlier rejection of dot-leading components and alternate
separators.
