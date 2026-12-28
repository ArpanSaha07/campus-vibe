# Connecting S3

**Code as of:** `f96e97c` — scheduled refresh 2026-12-28, re-stamped: `git diff e81df9e..f96e97c` over this doc's mapped paths is empty, because that range is the backend deploy workflow (PR #95), the Tomcat and Trivy fix (PR #98), Spring Boot 4 and Jackson 3 (PR #100) and docs, none of which touch what this doc describes; the `INSTAGRAM_IMPORT_ENABLED` citation moved six lines with the new `spring.jackson` block and is corrected to `application.yml:218`. Before that, `e81df9e` — scheduled refresh 2026-12-03, re-stamped without a content change: `git diff ef35366..e81df9e` over this doc's mapped paths is empty, because that range touched only `.github/workflows/delete-staleness-branch.yml`, `.claude/CLAUDE.md` and docs. Before that, `ef35366` — re-stamped 2026-11-30 without a content change: `git diff 0edfd4b..ef35366` over this doc's mapped paths is empty, because PR #92 (Terraform) touched only `infra/`, the workflows, `verify.mjs`, the AWS guard and docs. Before that, `0edfd4b` (scheduled refresh 2026-11-30: re-read `0f4e1df..0edfd4b` of `s3/`; the one change is the `instagram-imports/` prefix in `MediaKeys`, added to the table below; no bucket, grant or property change) · **Account read:** 2026-09-15 · **Changed:** 2026-09-12 — CORS deleted, `s3:ListBucket` granted, `AWS_S3_BUCKET` set, all run by Arpan · **Verified:** 2026-09-15 — §5's upload, in production
**Order:** 3 of 4 — the property goes in the same pass as [`connecting-elastic-beanstalk.md`](connecting-elastic-beanstalk.md) §4; verification needs its §5 deploy.
**Related:** [ADR-010](../decisions/ADR-010-uploads-stream-through-the-api.md) · [ADR-011](../decisions/ADR-011-minio-replaces-fakes3.md) · [ADR-026](../decisions/ADR-026-s3mock-replaces-minio.md) · [ADR-012](../decisions/ADR-012-one-media-bucket-with-prefixes.md) · [`s3-media/SKILL.md`](../../.claude/skills/s3-media/SKILL.md) · [BUG-051](../bugs/fixed_bugs.md#bug-051)

**Legend.** **Arpan · console** — an AWS change, *ask first* under
[`rules/aws-handling.md`](../../.claude/rules/aws-handling.md) · **Check** — read-only.

Every command assumes `export AWS_PROFILE=campusvibe-admin AWS_REGION=ca-central-1`.

---

## Where it stands

> **2026-09-15 — connected.** Arpan created a club and uploaded a photo through
> the deployed backend; the bucket holds one object of 1,763,667 bytes. That
> proves the property, the region, the instance role through the default
> credential chain and nginx's raised limit, and closed
> [BUG-051](../bugs/fixed_bugs.md#bug-051). Still unproved: the `ListBucket`
> 404 path, and a 3 MB upload. §3's duplicate policy is still there.

S3 is the service closest to connected: the code side shipped on 2026-09-12 and
the bucket and grant already match it.

| | Account, 2026-09-12 | |
|---|---|---|
| Bucket | `campusvibe-prod-media`, ca-central-1, empty | ✅ one bucket, by prefix — ADR-012 |
| Access | All four public access blocks on, `BucketOwnerEnforced`, no bucket policy | ✅ |
| Encryption | SSE-S3 with bucket keys | ✅ |
| Grant | Inline `CampusVibe-S3-Media-Access` on `CampusVibe-ElasticBeanstalk-EC2Role`: `GetObject`, `PutObject`, `DeleteObject` on `campusvibe-prod-media/*`, and `ListBucket` on the bucket | ✅ `ListBucket` added 2026-09-12 — see below |
| CORS | None | ✅ deleted 2026-09-12, §2 |
| Duplicate policy | `CampusVibeProdMediaS3Access`, attached to nothing | ⚠ §3 — not approved for deletion yet |
| Versioning, lifecycle | Neither | §4 |
| Environment | `AWS_S3_BUCKET=campusvibe-prod-media`, `AWS_REGION=ca-central-1`; `S3_BUCKET_NAME` removed | ✅ 2026-09-12, §1 |
| Proxy | Elastic Beanstalk's **nginx**, default body limit **1 MB**, under the 5 MB upload cap | ✅ raised to `10M` in the bundle, 2026-09-12 — proved by §5 after a deploy |
| Event photos | `events/{id}/images/`, served by `GET /events/{id}/images/{index}` | ✅ 2026-09-12, [BUG-042](../bugs/bugs.md#bug-042) events half — verified on compose |
| Instagram story frames | `instagram-imports/{handle}/{storyId}`, staged by the import before any event exists (`MediaKeys.java:67`, written at `InstagramImportService.java:502`); inside the existing `campusvibe-prod-media/*` grant | Not verified in production — the import is off unless `INSTAGRAM_IMPORT_ENABLED` (`application.yml:218`); [`instagram-import.md`](instagram-import.md) |

**Why `ListBucket`, when nothing lists.** Without it S3 answers a key that does
not exist with **403 AccessDenied**, not NoSuchKey. `S3Service.getObject`
catches only `NoSuchKeyException`, so a row pointing at a missing object would
be a 500 in production and a 404 everywhere else — S3Mock checks no
permissions, as MinIO's root credentials before it could always list. Arpan chose the grant over mapping 403 to 404 in code, which would
also have disguised a real permission fault as *not found*.

## Already done

- [x] Private bucket to the `rules/aws-handling.md` baseline, tagged
- [x] Least-privilege grant through the instance role — no access keys anywhere
- [x] Backend: always a real `S3Client`, one bucket from `AWS_S3_BUCKET`, region `ca-central-1`, keys generated by `MediaKeys`, content sniffed — ADR-010 to ADR-012
- [x] Local and CI run the same client against S3Mock (MinIO until 2026-11-25, ADR-026)

---

## 1. The property — Arpan · console

In the property pass of [`connecting-elastic-beanstalk.md`](connecting-elastic-beanstalk.md#4-environment-properties--arpan--console):

- [x] `AWS_S3_BUCKET` = `campusvibe-prod-media` — no default, and a blank value
  is rejected, so a missing one stops startup rather than failing on the first
  upload. **Set 2026-09-12**
- [x] `AWS_REGION` = `ca-central-1` — already set
- [x] Remove `S3_BUCKET_NAME` — **removed 2026-09-12**, in the same
  `update-environment`
- [x] Leave `AWS_S3_ENDPOINT`, `AWS_S3_ACCESS_KEY` and `AWS_S3_SECRET_KEY`
  **unset** — setting an endpoint points the client away from AWS

## 2. Remove the unused CORS rule — Arpan · console

**Why.** Browsers never talk to the bucket: uploads and reads both go through
the API ([ADR-010](../decisions/ADR-010-uploads-stream-through-the-api.md),
[ADR-007](../decisions/ADR-007-uploaded-media-is-streamed-by-the-api.md)). The
rule is the shape a presigned-upload flow needs, and that flow was decided
against, so it grants a capability nothing uses.

- [x] **S3 → `campusvibe-prod-media` → Permissions → Cross-origin resource
  sharing (CORS) → Edit** → empty the editor → **Save changes**. **Done
  2026-09-12** with `aws s3api delete-bucket-cors`, run by Arpan — the guard
  hook refuses every `delete-*`, bucket configuration included.

**Verify:**
```bash
aws s3api get-bucket-cors --bucket campusvibe-prod-media   # NoSuchCORSConfiguration
```

## 3. One policy, not two — Arpan · console

- [ ] **IAM → Policies → `CampusVibeProdMediaS3Access`** duplicates the inline
  grant and is attached to nothing. Delete it — or attach it and remove the
  inline policy — but keep exactly one.

## 4. Versioning — optional, decide later

Today an overwritten or deleted object is gone. Overwrites are unlikely, since
every key is a fresh uuid, but deletes are real: a replaced logo's old object is
removed on purpose. Versioning with a lifecycle rule that expires noncurrent
versions after some days would make a mistaken delete recoverable, at the cost
of storing the old bytes that long. Nothing needs it to connect.

## 5. Verify the first upload — Check

After [`connecting-elastic-beanstalk.md`](connecting-elastic-beanstalk.md) §5
and the first administrator:

- [x] Log in as the administrator in the deployed frontend, create a test club,
  and upload a logo from its page. **Done 2026-09-15 by Arpan** — club, event and a photo, one 1.7 MB object in the bucket. Or with `curl`, using a token from the login
  response's `Authorization` header — never paste a real password into a file:
  ```bash
  API=https://api.campusvibe-mcgill.com
  curl -s -X POST $API/api/v1/clubs/<club-id>/logo \
    -H "Authorization: Bearer $TOKEN" -F 'file=@logo.png;type=image/png'
  ```
- [ ] The logo comes back as an image:
  ```bash
  curl -sI $API/api/v1/clubs/<club-id>/logo | grep -iE '^HTTP|content-type|x-content-type-options'
  ```
- [ ] The object is in the bucket under the club's prefix:
  ```bash
  aws s3api list-objects-v2 --bucket campusvibe-prod-media --prefix clubs/ \
    --query 'Contents[].Key'                  # clubs/<club-id>/logos/<uuid>.png
  ```
- [ ] **A logo between 1 MB and 5 MB uploads** — a 3 MB file returns 200, not
  nginx's HTML 413. Proves the `deploy/eb/.platform/` body limit, which no local
  test can reach
- [ ] **An event photo renders** — the code shipped 2026-09-12: upload
  through `POST /api/v1/events/<event-id>/images`, then open the event page
  through Vercel; the object lists under `events/<event-id>/images/`
- [ ] **A missing object is a 404, not a 500** — the `ListBucket` grant working
- [x] **This closes [BUG-051](../bugs/fixed_bugs.md#bug-051)** — moved 2026-09-15. The 3 MB, event-photo-by-API and missing-object checks above are still unticked.

Deleting the test club afterwards leaves its object behind (see below);
deleting an object is Arpan's.

---

## Known gaps — not needed to connect

- **Profile avatars** have no upload or read path — what is left of [BUG-042](../bugs/bugs.md#bug-042); event photos got theirs 2026-09-12. **There is no banner prefix:** an event's banner is its first photo, chosen by the club since 2026-09-15 ([ADR-015](../decisions/ADR-015-event-banner-is-the-first-photo.md))
- **Objects outlive their rows**: deleting a club or event deletes none of its objects — queued in [`todo.md`](../TODO/todo.md). Removing one event photo does delete its object since 2026-09-15, after the row commits and only under `events/{id}/`, within the existing `DeleteObject` grant

## Appendix — how this was read

```bash
aws s3api get-bucket-location --bucket campusvibe-prod-media
aws s3api get-public-access-block --bucket campusvibe-prod-media
aws s3api get-bucket-ownership-controls --bucket campusvibe-prod-media
aws s3api get-bucket-encryption --bucket campusvibe-prod-media
aws s3api get-bucket-cors --bucket campusvibe-prod-media
aws s3api get-bucket-versioning --bucket campusvibe-prod-media
aws iam get-role-policy --role-name CampusVibe-ElasticBeanstalk-EC2Role --policy-name CampusVibe-S3-Media-Access
aws iam list-policies --scope Local
```
