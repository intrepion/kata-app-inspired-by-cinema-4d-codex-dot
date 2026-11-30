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
