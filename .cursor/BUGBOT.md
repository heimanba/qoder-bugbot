# Review rules

Project-wide rules for Bugbot. Nested `.cursor/BUGBOT.md` files apply when the changed files sit under that directory. Linked files below are loaded with this file.

- [Security](bugbot/security.md)
- [API conventions](bugbot/api.md)

## What this service is

`src/` is a small order API used to try Bugbot locally and on pull requests. Reviews should look for correctness, auth, and data-access bugs. Style nits that do not change behavior are out of scope.

## Tests

If a pull request modifies files under `src/` and does not add or update a test under `tests/`, report a bug titled "Missing tests for order API changes".
