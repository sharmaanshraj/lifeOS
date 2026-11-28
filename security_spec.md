# LIFEOS Security Specification (Phase 0: Payload-First TDD)

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`tasks`, `studyPlans`, `scheduleBlocks`, `goals`, `habits`, `agentLogs`, `chatMessages`) is strictly private and owned by `userId == request.auth.uid` with `request.auth.token.email_verified == true`.
2. Every document ID (`userId`, `taskId`, `planId`, `blockId`, `goalId`, `habitId`, `logId`, `msgId`) must match `^[a-zA-Z0-9_-]+$` and be <= 128 characters.
3. Every subcollection document must have `userId == userId` path parameter and `userId == request.auth.uid`, and `userId` and `createdAt` are immutable after creation.
4. `createdAt` and `updatedAt` must strictly equal `request.time` (server timestamp) — client-forged timestamps are rejected.
5. Every string has an explicit `.size()` bound; every array (`modules`, `completedDates`, `delegatedAgents`) has a strict upper bound; every update specifies exact `affectedKeys().hasOnly(...)` allowlists.
6. PII (`email` on `UserProfile`) is readable and writable exclusively by the owning user.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Read/Write**: User B attempts `get` or `create` on `/users/userA/tasks/task_1`. -> `PERMISSION_DENIED`
2. **Unverified Email Spoof**: User with `email_verified: false` attempts write to `/users/userA/tasks/task_1`. -> `PERMISSION_DENIED`
3. **Identity Spoofing on Create**: User A creates `/users/userA/tasks/task_1` with `userId: "userB"`. -> `PERMISSION_DENIED`
4. **Shadow Field Injection**: User A creates task with extra `"isAdmin": true` or `"shadow": 1`. -> `PERMISSION_DENIED`
5. **Immutable Field Tampering**: User A updates task changing `userId` or `createdAt`. -> `PERMISSION_DENIED`
6. **Forged Timestamp**: User A creates task with `createdAt: Timestamp(2020-01-01)`. -> `PERMISSION_DENIED`
7. **ID Poisoning**: User A creates task with ID `"../../etc/passwd"` or 200-character ID. -> `PERMISSION_DENIED`
8. **Resource Exhaustion (1MB String)**: User A creates task with 50,000-character `title` or `description`. -> `PERMISSION_DENIED`
9. **Unbounded Array Injection**: User A creates habit with 500 `completedDates` entries. -> `PERMISSION_DENIED`
10. **Invalid Enum Value**: User A creates task with `priority: "critical_override"`. -> `PERMISSION_DENIED`
11. **Type Confusion**: User A updates goal setting `currentValue: "100"` (string instead of number). -> `PERMISSION_DENIED`
12. **Blanket Query Scraping**: User B runs `list` on `/users/userA/tasks`. -> `PERMISSION_DENIED`
