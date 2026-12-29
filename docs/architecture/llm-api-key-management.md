# LLM API Key Management & AI Architecture Guide

> ⚠ **Unverified against the code.** This is recommended architecture, not a description of the shipped `com.campusvibe.ai` package.
> It does not follow [`implementation-docs`](../../.claude/skills/implementation-docs/SKILL.md).
>
> **Shipped since, 2026-09-16:** the first generative feature, the AI planner.
> `ai/client/LlmClient` and `OpenAiLlmClient` stream Chat Completions with a
> strict JSON schema through the same `openAiRestClient`, so the key is still
> read only in `AiClientConfig`. `OpenAiProperties` gained `chatModel`,
> `maxOutputTokens` and `chatTimeout`. Unlike search, the planner **fails fast**
> without a key (503). Prompts live in `resources/prompts/` behind
> `ai/prompt/PromptTemplateService`. The planner's rate limit is its per-user
> daily quota, and only counts and token totals are logged, never prompt text.
> The implementation is described in [`ai-planner.md`](ai-planner.md); the
> sections below remain unreconciled.

**Code as of:** never — not reconciled with the code.

## Purpose

This document describes the recommended architecture and security practices for managing LLM API keys (OpenAI, Anthropic, Gemini, etc.) in CampusVibe.

The goal is to:

- Never expose API keys to users
- Follow modern software industry best practices
- Build an AI architecture that scales as new AI features are added
- Make switching LLM providers straightforward in the future

---

# Guiding Principles

## 1. API Keys are Backend Secrets

**LLM API keys must never be exposed to the frontend.**

The browser is an untrusted environment. Any API key included in frontend code, JavaScript bundles, mobile apps, or browser requests can eventually be extracted.

### ❌ Never do this

- Store API keys in Next.js client code
- Store API keys in React components
- Commit API keys to GitHub
- Include API keys in cookies
- Include API keys in LocalStorage
- Send API keys to the browser
- Make requests directly from the frontend to OpenAI

Example (DO NOT DO):

```typescript
// ❌ NEVER DO THIS

const client = new OpenAI({
    apiKey: process.env.NEXT_PUBLIC_OPENAI_API_KEY
});
```

Even if hidden, this key is publicly accessible.

---

## 2. All AI Requests Go Through the Backend

The frontend should only communicate with the backend.

Example flow:

```
User

↓

Next.js Frontend

↓

POST /api/ai/chat

↓

Spring Boot Backend

↓

OpenAI API

↓

Spring Boot

↓

Frontend
```

The browser never knows the API key.

---

# Local Development

API keys for local development are stored in Infisical `dev /backend`.
`node scripts/dev.mjs` retrieves the approved development folders with the
native CLI and passes a validated in-memory environment to Compose. No local
secret-bearing `.env` is needed; keep `.env` and `.env.local` gitignored.
Use development-only provider credentials. See [local startup](dev-script.md).

Spring Boot should read the environment variable using configuration.

Example:

```yaml
spring:
  ai:
    openai:
      api-key: ${OPENAI_API_KEY}
```

No API key should ever appear inside source code.

---

# Production Deployment

## Existing production secret delivery (confirmed 2026-12-29)

- Backend → Infisical `prod /backend` automatically syncs to encrypted AWS
  SSM Parameter Store parameters under `/campusvibe/prod/backend/` in
  `ca-central-1`. Elastic Beanstalk resolves parameter ARN references as
  environment variables, including `OPENAI_API_KEY`.
- Frontend → Infisical `prod /frontend` automatically syncs to Vercel Production.
  Never include LLM provider keys in that folder or in `NEXT_PUBLIC_*` variables.
- Rotate production keys in Infisical, verify the sync and redeploy/refresh EB.
  Newly added keys require an EB ARN mapping; frontend changes require a Vercel
  redeploy. No Infisical SDK or application code change is necessary.

See [ADR-034](../decisions/ADR-034-local-secrets-through-native-infisical-cli.md).

Spring Boot continues reading:

```yaml
spring:
  ai:
    openai:
      api-key: ${OPENAI_API_KEY}
```

No application code changes are required.

---

# Future Improvement

The existing production flow uses AWS SSM Parameter Store. A direct AWS Secrets Manager integration is an alternative future design, not required by ADR-034; revisit only with a separate decision.

Recommended future architecture:

```
Spring Boot

↓

IAM Role

↓

AWS Secrets Manager

↓

OpenAI API Key
```

Benefits:

- automatic rotation
- audit logs
- version history
- better access control
- improved security

This is not required initially but should be considered as the application grows.

---

# Backend Architecture

Avoid calling OpenAI directly from controllers.

## ❌ Bad

```
Controller

↓

OpenAI
```

Problems:

- duplicated logic
- duplicated prompts
- duplicated error handling
- difficult provider migration

---

## Recommended

```
Controller

↓

AI Service

↓

LLM Client

↓

OpenAI
```

Example:

```
Controller

↓

AIService

↓

PromptBuilder

↓

OpenAIClient

↓

OpenAI
```

Every AI feature should go through the same service layer.

---

# Suggested Project Structure

```
backend/

src/main/java/

config/
    OpenAIConfig.java

controller/
    AIController.java

service/
    AIService.java

service/llm/
    OpenAIClient.java
    PromptBuilder.java
    TokenEstimator.java
    AIRequestLogger.java

model/
    ai/

dto/
    ai/

exception/
```

---

# AIService Responsibilities

AIService should be responsible for:

- selecting prompts
- validating input
- calling the LLM client
- formatting responses
- retry logic
- timeout handling
- logging
- future caching

Controllers should contain minimal logic.

---

# OpenAI Client Responsibilities

OpenAIClient should encapsulate communication with the OpenAI API.

Responsibilities:

- authenticate requests
- send prompts
- deserialize responses
- retry transient failures
- handle rate limits
- centralize OpenAI-specific logic

No controller should know OpenAI implementation details.

---

# Prompt Management

Avoid embedding prompts throughout the codebase.

Bad:

```java
String prompt = "Summarize this event...";
```

Instead:

```
PromptBuilder

↓

EventSummaryPrompt

↓

RecommendationPrompt

↓

ModerationPrompt

↓

ChatPrompt
```

Benefits:

- reusable prompts
- easier maintenance
- easier testing
- consistent prompt style

---

# Future AI Features

CampusVibe is expected to expand AI functionality over time.

Potential features include:

- event summarization
- event description generation
- event recommendations
- personalized event discovery
- semantic event search
- semantic club search
- AI club assistant
- moderation
- schedule suggestions
- notification generation

All of these should use the same AI service layer.

---

# Future Multi-Provider Architecture

Design the system so additional LLM providers can be integrated without major refactoring.

Future architecture:

```
AIService

↓

LLMClient Interface

├── OpenAIClient

├── AnthropicClient

├── GeminiClient

└── LocalModelClient
```

Example interface:

```java
public interface LLMClient {

    AIResponse generate(AIRequest request);

}
```

The AIService depends only on the interface, not a specific provider.

Advantages:

- switch providers
- fallback providers
- A/B testing
- cost optimization
- easier experimentation

---

# Security Best Practices

## Never expose secrets

Never:

- log API keys
- return API keys in responses
- print API keys in stack traces

---

## Authenticate AI endpoints

Every AI endpoint should require authentication unless intentionally public.

Example:

```
POST /api/ai/chat

↓

JWT Authentication

↓

AIService
```

Unauthenticated users should not consume paid API usage.

---

## Authorization

Not every user should necessarily access every AI feature.

Future examples:

- premium AI features
- club-admin AI tools
- administrator moderation tools

Authorization should happen before AI requests are sent.

---

## Rate Limiting

AI endpoints are expensive.

Implement rate limiting.

Example:

- requests per minute
- requests per user
- requests per IP
- daily quotas (future)

Benefits:

- prevent abuse
- prevent accidental costs
- improve reliability

---

## Request Validation

Always validate:

- maximum prompt size
- supported file types
- input length
- required fields

Reject invalid requests before calling the LLM.

---

## Logging

Log:

- request ID
- endpoint
- response time
- token usage
- provider
- model

Avoid logging:

- API keys
- sensitive personal data
- raw prompts containing confidential information (unless explicitly needed and appropriately protected)

---

## Error Handling

Gracefully handle:

- timeouts
- rate limits
- provider outages
- invalid responses

Return user-friendly errors.

Do not expose provider internals.

---

# Configuration

Configuration should come from environment variables.

Example:

```yaml
spring:
  ai:
    openai:
      api-key: ${OPENAI_API_KEY}
```

Future variables may include:

```
OPENAI_API_KEY

OPENAI_MODEL

OPENAI_TIMEOUT

OPENAI_MAX_TOKENS

OPENAI_TEMPERATURE
```

These should remain configurable without code changes.

---

# Cost Management

AI APIs incur usage-based costs.

Future improvements may include:

- caching identical requests
- token budgeting
- request batching where appropriate
- model selection based on task complexity
- usage dashboards
- monitoring token consumption

---

# Recommended Architecture

```
Browser

↓

Next.js Frontend

↓

HTTPS

↓

Spring Boot REST API

↓

Authentication

↓

AI Controller

↓

AI Service

↓

Prompt Builder

↓

LLM Client

↓

OpenAI API
```

The frontend never communicates directly with OpenAI.

---

# Deployment Strategy

## Local Development

```
Infisical dev /backend → native CLI → Docker Compose

↓

Spring Boot

↓

OpenAI
```

## Production

```
Infisical prod /backend → AWS SSM Parameter Store (auto-sync)

↓

Elastic Beanstalk environment-secret ARN references

↓

Spring Boot

↓

OpenAI
```

## Future

```
AWS Secrets Manager

↓

IAM Role

↓

Spring Boot

↓

LLM Provider
```

---

# Summary

CampusVibe will follow these principles:

- Store the OpenAI API key only on the backend.
- Use native Infisical CLI injection during development, with no persistent `.env`.
- Exclude `.env` from version control.
- Store production secrets in Infisical and sync backend keys to SSM Parameter Store for EB ARN references; sync only frontend settings to Vercel Production.
- Redeploy/refresh the affected platform after the destination sync succeeds.
- Route all AI requests through the Spring Boot backend.
- Build a centralized AI service layer to avoid duplicated logic.
- Encapsulate provider-specific functionality behind an `LLMClient` abstraction.
- Design the architecture to support multiple AI providers in the future.
- Protect AI endpoints with authentication, authorization, validation, and rate limiting.
- Log operational metrics while never exposing API keys or sensitive user data.
- Keep all AI configuration externalized through environment variables for flexibility across development and production environments.