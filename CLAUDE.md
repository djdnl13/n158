# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

N158 is a library plus a small CLI for building Express servers from a declarative settings object or YAML/JSON file. `README.md` documents every setting and public API; keep it in sync when behavior changes.

## Commands

```bash
nvm use                          # Node 14 (.nvmrc); CI only runs Node 14
npm ci
npm run compile                  # Babel: src/resources -> classes/, services/, http-pipeline-handlers/
npm test                         # all test files, in sequence
node test/static-guard.test.js   # a single test file
cd test && node index.js         # manual demo server on :8000 (reads ./settings.yaml from the cwd)
```

There is no linter. There is no test framework either: each `test/*.test.js` is a standalone script using `assert`, with no filter for a single case. A new test file must be added to the `test` script in `package.json`, or neither `npm test` nor CI will run it.

## Compiled output is committed

- Edit `src/resources/`, never the root `classes/`, `services/` or `http-pipeline-handlers/`. Those are Babel output, committed because consumers import them directly (`n158/classes`, etc.).
- Tests load the compiled files, so run `npm run compile` before `npm test`, and commit the output and its `.map` files. CI fails if they are stale.
- `src/cli/` and `src/seed/` are not compiled. The CLI is plain CommonJS that runs as is. The seed is the template that `n158 init` copies, with its own dependencies (Babel 6).
- `package.json`'s `main` is the CLI, so `require('n158')` runs it; the library is only reachable through the subpaths.

## Compatibility constraints

- `babel.config.json` deliberately compiles classes and arrow functions to ES5 functions. Consumers call `new deferResponse()` and subclass `MongoModel` by calling its constructor as a function, and both break with native syntax. `test/compat.test.js` enforces this.
- New settings are opt-in: omitting one must keep the previous behavior (see `bodyParser`, `logger`, `includeSubpaths`). Invalid `bodyParser` limits and `logger` values throw at startup.
- Dependencies are pinned to exact versions. `MongoModel` depends on the callback API of the mongodb 3.x driver.
- `src/cli/` must never put user input on a command line (CVE-2023-26127). `npm` is spawned with constant arguments, and the target path is only passed as `cwd`. `test/cli-injection.test.js` covers this.

## Request flow

`ProcessHandler` (settings, variables, pipelines) → `ExpressServer` (Express wrapper) → pipeline handlers → optionally `modelMongoTransaction` → a `MongoModel` subclass.

**Settings resolution.** `'$name'` strings are resolved when `startHTTPServers()` is called, not in the constructor, so every `processHandler.set()` must come before it. Resolution walks and mutates the settings object. Pass live objects such as a db connection as `'$db'` rather than inline, because substituted values are not walked.

**Pipelines.** `_attachHTTPServer` registers each pipeline step as its own Express handler, in order, and appends a final step that calls `finish()`. The mounting in `ExpressServer.addRoute` differs by step type:

- regular step: `router[method](path)`, matches the exact path only
- `staticsPath` step: `router.use(path)`, matches everything below the path
- `includeSubpaths: true` step: `router.use(path)` filtered by method (GET also covers HEAD)

So a guard in front of a `staticsPath` without `includeSubpaths` leaves the files below it unprotected.

**Per-request state** lives in `req.locals`, which `context.set/get` share with the pipeline's own `status` and `data` keys. `next(status, data)` overwrites both, so calling `next()` with no arguments clears an earlier error status. An error status does not stop the pipeline: later steps still run unless they have `skipWhenErrors: true`. `context.processGet/processSet` access the process-wide variables instead.

**Model errors.** `MongoModel` methods return promises from `deferResponse()`, which rejects with `{ status, details, error }`. `modelMongoTransaction` turns that into the HTTP status and body. It passes the result to `next` unless `params.resolveRoute` is set, in which case it calls `finish`. Custom model methods should use `deferResponse()` too.
