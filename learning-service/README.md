# Private learning site

Run npm ci and npm run build inside each language app. From this directory run
`mkdir -p static/signin && cp signin.html static/signin/index.html`, then
`npx wrangler deploy`. Keep static and both app directories excluded in Jekyll.
The GitHub Pages routes only offer local record export and redirect.

ACCOUNTS is a Worker secret containing a JSON map. Keys are lowercase hex
SHA-256 of trimmed lowercase email. Values are lowercase hex SHA-256 of that
email, a newline and a randomly generated high-entropy password (at least
24 random bytes encoded as base64url). Never use human passwords with this
scheme. Remove a key to revoke access. Session lifetime is seven days.
Keep credentials outside the repository. Each account owns a Durable Object.

For local integration tests use a local .dev.vars with ACCOUNTS for
a@example.org and b@example.org with test-only password test, run
`npx wrangler dev --local --port 8894` and `node test.mjs`.
