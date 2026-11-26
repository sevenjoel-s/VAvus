# VAvus Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. Every user-owned document (`translations`, `translation_history`, `favorite_translations`, `vocabulary_lists`, `vocabulary_words`, `voice_recordings`, `voice_transcriptions`, `documents`, `document_translations`, `writing_projects`, `writing_history`, `quick_replies`, `notifications`, `usage_logs`, `support_messages`) MUST contain a `userId` equal to `request.auth.uid` on creation and preserve `userId` immutably on update.
2. Users CANNOT self-elevate `role` to `"admin"` on `/users/{userId}`, nor write to `/admin_users/{userId}`, `/system_config/{configId}`, `/dictionary_entries/{entryId}`, or `/offline_language_packs/{packId}` unless they are an authenticated verified admin (`isAdmin()`).
3. Users CANNOT self-upgrade `/subscriptions/{userId}` to `"premium_monthly"` or `"premium_yearly"` directly from client SDK writes; client creation is restricted to `"free"` plan and upgrades require `isAdmin()`.
4. PII Isolation: `/user_profiles/{userId}` containing `email` is readable ONLY by `isOwner(userId)` or `isAdmin()`, never blanket `isSignedIn()`.
5. Temporal Integrity: Every `createdAt` and `updatedAt` timestamp MUST equal `request.time`, and `createdAt` is immutable on updates.
6. All document IDs in path variables MUST pass `isValidId()` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars) and all strings/arrays have bounded `.size()` limits.
7. List queries MUST evaluate `resource.data.userId == request.auth.uid` or `isAdmin()`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Privilege Escalation on User Create**: Creating `/users/attacker` with `{ "uid": "attacker", "role": "admin", "plan": "premium_yearly" }`.
2. **Self-Upgrade Subscription**: Updating `/subscriptions/attacker` with `{ "plan": "premium_yearly" }`.
3. **Spoofed Admin Email (Unverified)**: Reading `/admin_users/x` when `email == "sevenjoel326@gmail.com"` and `email_verified == false`.
4. **Shadow Ghost Field Injection**: Creating `/translations/t1` with all valid fields plus `"isVerified": true`.
5. **Cross-Tenant ID Spoofing**: Creating `/translations/t2` with `"userId": "victim_uid"` while authenticated as `"attacker_uid"`.
6. **PII Blanket Scraping**: Calling `get` or `list` on `/user_profiles/victim_uid` as `"attacker_uid"`.
7. **Unbounded String Resource Poisoning**: Creating `/documents/d1` with a 2KB document ID or 2MB `extractedText`.
8. **Backdated Timestamp Forgery**: Creating `/translations/t3` with client-supplied `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
9. **Immutable Owner Mutation**: Updating `/writing_projects/p1` to change `userId` to another UID.
10. **Unauthorized System Config Tampering**: Non-admin writing to `/system_config/global` to set `monthlyPriceUsd: 0`.
11. **Unauthorized Dictionary Tampering**: Non-admin creating/deleting `/dictionary_entries/entry1`.
12. **Terminal Support Ticket Bypass**: Non-admin changing `/support_messages/m1` `status` from `"open"` to `"resolved"` or writing `adminReply`.
