# Security remediation status

## Patched

- `zod` is upgraded to 4.6.7. The frontend schemas now use Zod 4's `error` and
  `multipleOf` options. `@hookform/resolvers` is upgraded to 5.9.2, and the
  OpenAI SDK's optional Zod peer resolves to the same Zod 4 release.
- `i18next` is upgraded to 26.7.2. The installed `react-i18next` peer resolves
  to 27.2.11; both versions satisfy the declared peer range and include the
  security fix. English and Bangla resources remain key-for-key equivalent.
- ESLint is upgraded to 9.39.5 with compatible React and React Hooks plugins.
  A root flat configuration lints Frontend, Backend, and Shared. The old
  frontend-only config was removed because ESLint 9 uses flat config.

## Remaining Drizzle Kit advisory

`drizzle-kit` 0.31.11 is a Backend development dependency. It brings in
`@esbuild-kit/esm-loader` 2.6.5, `@esbuild-kit/core-utils` 3.3.2, and nested
`esbuild` 0.18.20. npm reports four moderate findings for this single chain,
including the esbuild development-server cross-origin request advisory.

The registry's latest stable Drizzle Kit release remains 0.31.11. npm's
suggested fix downgrades Drizzle Kit to 0.18.1, which is not compatible with
this project's current configuration and ORM. The 1.0.0 release-candidate line
requires Drizzle ORM 1.0.0-rc.5 or newer, while this project uses Drizzle ORM
0.45.4; that migration also changes migration snapshot behavior. Neither is a
safe drop-in remediation, so no override or Drizzle downgrade was applied.

Until a compatible stable release removes or patches this chain, keep the
Drizzle CLI out of exposed development-server environments. Continue running
the full audit in CI and review the dependency when a compatible stable Drizzle
Kit release is available. Production dependencies are checked separately by
CI with `npm audit --omit=dev`.
