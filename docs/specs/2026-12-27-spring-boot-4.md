# Spec: move the backend to Spring Boot 4

**Status:** shipped · **Date:** 2026-12-27

Written with the work rather than before it: Arpan asked for the migration
directly in session, with end-to-end testing.

## Goal

End the three expiring `spring-webmvc` exceptions before 2026-12-31 by moving to
a supported Spring Boot line, with no change a student or club can see.

## Not in scope

New features, stricter JSON input, other dependency majors, and the requests
that already answer 500 where 4xx would be right (queued in `todo.md`).

## Decisions taken

Boot 4.1.4, Jackson 3 with Jackson 2 defaults:
[ADR-030](../decisions/ADR-030-spring-boot-4-1-with-jackson-2-defaults.md).

## Verification

- `node scripts/verify.mjs --backend --full`
- The same API scenario against the old and the new jar, compared answer by answer
- The new jar on a database the old jar wrote, `prod` profile, PostgreSQL 18
- The frontend against the new backend in a browser
- Trivy with an empty `.trivyignore.yaml`
