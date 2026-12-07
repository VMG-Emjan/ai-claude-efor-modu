[← Back to README](../README.md)

# Development


- `claude plugin validate .` checks the manifest, hooks and types
- `claude plugin test .` runs the tests: 39 tests in `hooks/efor.test.tsx` and `hooks/v2.test.tsx`
- CI ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) runs both on Node 22 for every push to `main` and every pull request
