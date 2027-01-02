# @pochimail/providers

## Why this package exists
Shared package.
What the apps know about each mail provider without building its adapter, so every app names and limits providers the same way (ADR 0029).

## Owns
- One declaration per provider or mail service, and the registry that lists them: names, mail hosts, sign-in settings.

## May import
`@pochimail/net/oauth/providers` (the sign-in configuration type).

## Must not contain
- Adapters, screens, React or anything that runs a request.
