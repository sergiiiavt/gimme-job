# CI, workers, retries and sharding

A stable suite gives enough evidence to reproduce a failure. Parallelism, browser selection, retry policy and artifacts should be explicit in the revision running in CI.

## Install and run reproducibly

Use a locked package environment and matching browser binaries. Linux runners often also need the browser's system packages. Install browsers in CI with the CLI from the locked dependency. Keep the app, fixture data and viewport/browser configuration reproducible and avoid calling test environments through accidental personal session state.

## Workers and shards

Node workers are separate processes. Tests in different files can run in parallel by default. Tests in a file are normally sequential unless configured otherwise. Failure can discard the worker, so setup may run again. A shard selects a subset of the suite for a separate CI job. With fully parallel execution, Node can balance at test granularity. Otherwise, uneven file sizes can produce uneven shards. Merge blob reports after shard jobs finish.

In Python, pytest-xdist distributes tests among worker processes. Scope any generated identity and test data to their actual consumers. Use per-worker accounts for conflicting mutations and per-test identities for independent business entities.

## Read retry outcomes

Node distinguishes first-pass success, flaky success after retry and failure after all attempts. Keep the first failure's evidence. Use a small retry budget for diagnosis and an explicit policy for flaky results. If retries make a race disappear, compare test order, process/worker, test-data identity and environmental signals. Avoid treating the second attempt as proof of correctness.

## Artifacts and health

Upload relevant logs and traces even when the test step fails. Choose retention and privacy based on fixture data. A CI failure can begin before Playwright launches: app readiness, incorrect base URL, browser executable/version mismatch, or a resource limit. Check the runner's first failure before altering selectors or waiting behavior. The GimmeJob lab executes its Python examples and compares the saved actionability outcomes in CI.
