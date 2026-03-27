# CodeGate — API Contracts Reference

All routes are prefixed `/v1` except `/health`.
All routes except `POST /v1/auth/login` require `Authorization: Bearer <JWT>`.

---

## Auth
| Method | Path | Body | Response |
|--------|------|------|----------|
| POST | `/v1/auth/login` | `{ email, password }` | `{ token, interviewer }` |

---

## Skills
| Method | Path | Notes |
|--------|------|-------|
| GET | `/v1/skills` | Query: `?domain=ALGORITHMS` |
| POST | `/v1/skills` | `{ name, domain }` → 201 |
| GET | `/v1/skills/:skillId` | |
| DELETE | `/v1/skills/:skillId` | 409 if in use |

---

## Roles
| Method | Path | Notes |
|--------|------|-------|
| GET | `/v1/roles` | Query: `?status=ACTIVE` |
| POST | `/v1/roles` | `{ title, department, level, templateId?, skills[] }` → 201 |
| GET | `/v1/roles/:roleId` | |
| PATCH | `/v1/roles/:roleId` | Partial update |
| GET | `/v1/roles/:roleId/skills` | |
| POST | `/v1/roles/:roleId/skills` | `{ skillId, isMustHave }` |
| DELETE | `/v1/roles/:roleId/skills/:skillId` | |

---

## Interview Templates & Stages
| Method | Path | Notes |
|--------|------|-------|
| GET | `/v1/templates` | |
| POST | `/v1/templates` | `{ name }` → 201 |
| GET | `/v1/templates/:templateId` | Includes stages |
| PATCH | `/v1/templates/:templateId` | `{ name?, isActive? }` |
| POST | `/v1/templates/:templateId/clone` | Returns new template |
| GET | `/v1/templates/:templateId/stages` | Ordered |
| POST | `/v1/templates/:templateId/stages` | `{ name, type, durationMins, … }` → 201 |
| PATCH | `/v1/templates/:templateId/stages/:stageId` | |
| DELETE | `/v1/templates/:templateId/stages/:stageId` | |
| POST | `/v1/templates/:templateId/stages/reorder` | `{ stageIds: [id, id, …] }` |

---

## Questions
| Method | Path | Notes |
|--------|------|-------|
| GET | `/v1/stages/:stageId/questions` | Active only by default |
| POST | `/v1/stages/:stageId/questions` | `{ question, difficulty, category, expectedSignals[] }` → 201 |
| DELETE | `/v1/stages/:stageId/questions/:questionId` | Soft delete |

---

## Interviewers
| Method | Path | Notes |
|--------|------|-------|
| GET | `/v1/interviewers` | Query: `?expertise=golang` |
| POST | `/v1/interviewers` | `{ name, email, password, role, expertiseTags[] }` → 201 |
| GET | `/v1/interviewers/:interviewerId` | |
| PATCH | `/v1/interviewers/:interviewerId` | `{ expertiseTags?, role?, isActive? }` |
| GET | `/v1/interviewers/:interviewerId/availability` | Query: `?from=ISO&to=ISO` |
| POST | `/v1/interviewers/suggest` | `{ stageId, scheduledAt, durationMins, candidateId? }` |

---

## Candidates
| Method | Path | Notes |
|--------|------|-------|
| GET | `/v1/candidates` | Query: `?email=` |
| POST | `/v1/candidates` | `{ fullName, email, resumeUrl?, profile? }` → 201 |
| GET | `/v1/candidates/:candidateId` | |
| PATCH | `/v1/candidates/:candidateId` | `{ fullName?, resumeUrl?, profile? }` |
| GET | `/v1/candidates/:candidateId/applications` | |

---

## Applications
| Method | Path | Notes |
|--------|------|-------|
| POST | `/v1/applications` | `{ candidateId, roleId }` → 201 |
| GET | `/v1/applications/:applicationId` | Includes snapshot stages |
| POST | `/v1/applications/:applicationId/advance` | Enforces 4 guards |
| POST | `/v1/applications/:applicationId/reject` | `{ reason }` · HIRING_MANAGER only |
| POST | `/v1/applications/:applicationId/withdraw` | |
| GET | `/v1/applications/:applicationId/audit` | Ordered by changedAt |
| GET | `/v1/applications/:applicationId/documents` | |
| POST | `/v1/applications/:applicationId/documents` | `{ type, fileUrl }` → 201 |
| DELETE | `/v1/applications/:applicationId/documents/:documentId` | |

---

## Sessions
| Method | Path | Notes |
|--------|------|-------|
| GET | `/v1/applications/:applicationId/sessions` | |
| POST | `/v1/applications/:applicationId/sessions` | `{ scheduledAt, meetingUrl?, panel[] }` → 201 |
| GET | `/v1/sessions/:sessionId` | Full detail |
| POST | `/v1/sessions/:sessionId/start` | SCHEDULED → IN_PROGRESS |
| POST | `/v1/sessions/:sessionId/complete` | `{ recordingUrl? }` |
| POST | `/v1/sessions/:sessionId/reschedule` | `{ scheduledAt }` |
| GET | `/v1/sessions/:sessionId/panel` | |
| POST | `/v1/sessions/:sessionId/panel` | `{ interviewerId, role }` |
| DELETE | `/v1/sessions/:sessionId/panel/:interviewerId` | |

---

## Evaluations & Decisions
| Method | Path | Notes |
|--------|------|-------|
| GET | `/v1/sessions/:sessionId/evaluations` | |
| POST | `/v1/sessions/:sessionId/evaluations` | `{ questionId, score(1-5), notes?, signalsObserved? }` |
| PATCH | `/v1/sessions/:sessionId/evaluations/:evaluationId` | Before COMPLETED only |
| GET | `/v1/sessions/:sessionId/decisions` | |
| POST | `/v1/sessions/:sessionId/decisions` | `{ verdict, overallNotes? }` |
| POST | `/v1/sessions/:sessionId/decisions/:decisionId/override` | `{ verdict, override_reason }` · HM/BR only |

---

## Take-Home
| Method | Path | Notes |
|--------|------|-------|
| GET | `/v1/applications/:applicationId/take-home` | |
| POST | `/v1/applications/:applicationId/take-home` | `{ instructionsUrl, deadline }` → 201 |
| POST | `/v1/applications/:applicationId/take-home/submit` | `{ submitted_url }` |
| POST | `/v1/applications/:applicationId/take-home/review` | |

---

## Scorecard
| Method | Path | Notes |
|--------|------|-------|
| GET | `/v1/applications/:applicationId/scorecard` | Read-only compute |
| POST | `/v1/applications/:applicationId/scorecard` | Compute + persist aggregateScore |

---

## Communications
| Method | Path | Notes |
|--------|------|-------|
| GET | `/v1/communications` | Query: `?applicationId=&candidateId=` |
| POST | `/v1/communications` | Manual send: `{ candidateId, applicationId?, type, subject, body }` |

---

## Code Editor
| Method | Path | Notes |
|--------|------|-------|
| GET | `/v1/stages/:stageId/questions/:questionId/test-cases` | Hidden shown to HM/BR only |
| POST | `/v1/stages/:stageId/questions/:questionId/test-cases` | `{ input, expectedOutput, isHidden?, orderIndex }` |
| DELETE | `/v1/stages/:stageId/questions/:questionId/test-cases/:testCaseId` | |
| POST | `/v1/sessions/:sessionId/code-submissions` | `{ questionId, language, code }` → runs Judge0 |
| GET | `/v1/sessions/:sessionId/code-submissions` | History |
| GET | `/v1/sessions/:sessionId/code-submissions/:submissionId` | With test runs |
| GET | `/v1/sessions/:sessionId/whiteboard` | |
| PUT | `/v1/sessions/:sessionId/whiteboard` | `{ canvas_data }` · blocked if COMPLETED |

---

## Health
| Method | Path |
|--------|------|
| GET | `/health` |

---

## Standard Error Shape
```json
{ "code": "CONFLICT", "message": "human readable", "details": null }
```

| HTTP | code |
|------|------|
| 400 | VALIDATION_ERROR |
| 401 | UNAUTHORIZED |
| 403 | FORBIDDEN |
| 404 | NOT_FOUND |
| 409 | CONFLICT |
| 422 | SESSION_NOT_COMPLETE · MISSING_EVALUATIONS · NO_DECISION · SCORE_BELOW_THRESHOLD · INVALID_TRANSITION · EXPIRED … |
| 500 | INTERNAL_ERROR |
