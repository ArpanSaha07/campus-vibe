# ADR-030 — The backend moves to Spring Boot 4.1 and Jackson 3, keeping Jackson 2's JSON behaviour

**Status:** Accepted 2026-12-27
**Date:** 2026-12-27
**Decided in:** [spec](../specs/2026-12-27-spring-boot-4.md)
**Raised by:** [ADR-022](ADR-022-spring-webmvc-cves-excepted-until-boot-4.md), whose Trivy exceptions expire 2026-12-31. Arpan asked for the migration in session.
**Approved by:** Arpan, 2026-12-27
**Implemented in:** `b02ff84` (PR #100); the 4.1 line is held by the `ignore` in `.github/dependabot.yml`

## Context

Spring Boot 3.5 left free support on 2026-06-30. Three CRITICAL `spring-webmvc`
CVEs had no free fix on it, and each needed a gate exception. Boot 4 brings
Spring Framework 7, Security 7, Hibernate 7, Tomcat 11, Flyway 12, Jackson 3 and
Testcontainers 2.

## Options considered

**Which line.** *4.1.4, chosen:* four patch releases, supported to 2027-07-31.
*4.2.1:* supported to 2027-12-31, but a month old; the move to it later is a
minor upgrade. *4.0:* leaves support on 2026-12-31.

**Which JSON library.** *Jackson 3 everywhere, chosen:* it is what Spring 7
configures and what its converters use. *The Jackson 2 bridge module:* smaller
diff, but deprecated, so the same work comes back.

**Whose defaults.** *Jackson 2's, chosen*, through
`spring.jackson.use-jackson2-defaults: true`. Jackson 3 sorts properties and
refuses missing or null primitives and trailing text. Requests that work today,
such as notification preferences sent with only some switches, would become
errors. *Jackson 3's defaults* are stricter and may be worth having, but as a
deliberate API change, not a side effect.

## Decision

Boot 4.1.4, Jackson 3 with Jackson 2 defaults. Delete the `<tomcat.version>`
and `<netty.version>` overrides (the BOM manages 11.0.30 and 4.2.22) and all
three entries in `.trivyignore.yaml`.

## Evidence

- 260 unit tests and 351 integration tests pass, the IT count unchanged.
- One 110-call scenario against the 3.5.16 and 4.1.4 jars, on PostgreSQL 18:
  every status code identical. The eight differences: JSON key order in an
  error frame, which of several validation messages comes first, two health
  groups, and `Cache-Control: no-cache` alone on the planner stream.
- A database written by the 3.5.16 jar opened under 4.1.4 with the `prod`
  profile: 44 migrations validated, 27 of 27 reads identical.
- Trivy 0.74.0 with no exceptions: the jar goes from 3 CRITICAL and 9 HIGH to
  0 and 1 (`guava`, through the Google client).

## Consequences

- `JacksonException` is unchecked, so a `catch (IOException)` no longer covers
  bad JSON. One such path was found and fixed, with a test (`OpenAiLlmClientTest`).
- Jackson 2 stays on the classpath for the Google, JWT and Anthropic libraries.
- Rolling back is redeploying the previous bundle: no migration was added.

## Revisit when

- 4.1 nears the end of support, 2027-07-31.
- Stricter JSON input is wanted: drop the property, then re-run the comparison.
