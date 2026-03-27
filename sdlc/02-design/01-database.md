# CodeGate — Database Schema

## Run after scaffold (Phase 2)

```bash
npx prisma migrate dev --name init
npx prisma generate
```

---

## `prisma/schema.prisma`

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ── Enums ─────────────────────────────────────────────────────

enum RoleStatus           { DRAFT ACTIVE CLOSED ON_HOLD }
enum RoleLevel            { INTERN JUNIOR MID SENIOR STAFF PRINCIPAL DIRECTOR }
enum ApplicationStatus    { APPLIED SCREENING IN_PROCESS OFFER_EXTENDED HIRED REJECTED WITHDRAWN }
enum StageType            { SCREENING TECHNICAL_PHONE DSA SYSTEM_DESIGN TAKE_HOME BEHAVIORAL CULTURE_FIT BAR_RAISER }
enum SessionStatus        { SCHEDULED IN_PROGRESS COMPLETED CANCELLED NO_SHOW }
enum Verdict              { STRONG_YES YES NO STRONG_NO }
enum Recommendation       { STRONG_HIRE HIRE NO_HIRE STRONG_NO_HIRE }
enum Difficulty           { EASY MEDIUM HARD }
enum SkillDomain          { ALGORITHMS DATA_STRUCTURES SYSTEM_DESIGN DATABASES NETWORKING SECURITY BEHAVIORAL DOMAIN_SPECIFIC OTHER }
enum PanelRole            { LEAD SHADOW OBSERVER }
enum InterviewerRole      { INTERVIEWER HIRING_MANAGER RECRUITER BAR_RAISER }
enum DocumentType         { RESUME COVER_LETTER PORTFOLIO TAKE_HOME OTHER }
enum TakeHomeStatus       { SENT SUBMITTED REVIEWED EXPIRED }
enum CommunicationType    { EMAIL SMS IN_APP }
enum CommunicationStatus  { PENDING SENT DELIVERED FAILED }
enum PanelVerdictStrategy { MAJORITY LEAD_DECIDES UNANIMOUS ANY_YES }
enum StageTool            { NONE CODE_EDITOR WHITEBOARD TAKE_HOME_UPLOAD }
enum CodeSubmissionStatus { PENDING RUNNING ACCEPTED WRONG_ANSWER RUNTIME_ERROR TIME_LIMIT COMPILE_ERROR }
enum ProgrammingLanguage  { PYTHON JAVASCRIPT TYPESCRIPT JAVA GO CPP C RUST KOTLIN SWIFT }

// ── Models ────────────────────────────────────────────────────

model Skill {
  id     String      @id @default(uuid())
  name   String      @unique
  domain SkillDomain

  roleSkills  RoleSkill[]
  stageSkills StageSkill[]
}

model Role {
  id         String     @id @default(uuid())
  templateId String?
  title      String
  department String
  level      RoleLevel
  status     RoleStatus @default(DRAFT)
  createdAt  DateTime   @default(now())

  template     InterviewTemplate? @relation(fields: [templateId], references: [id])
  skills       RoleSkill[]
  applications Application[]
}

model RoleSkill {
  roleId     String
  skillId    String
  isMustHave Boolean @default(false)

  role  Role  @relation(fields: [roleId], references: [id])
  skill Skill @relation(fields: [skillId], references: [id])

  @@id([roleId, skillId])
}

model InterviewTemplate {
  id         String   @id @default(uuid())
  name       String
  isActive   Boolean  @default(true)
  clonedFrom String?
  createdAt  DateTime @default(now())

  roles  Role[]
  stages Stage[]
}

model Stage {
  id                   String               @id @default(uuid())
  templateId           String
  orderIndex           Int
  name                 String
  type                 StageType
  durationMins         Int
  focusArea            String?
  passScoreThreshold   Float                @default(3.5)
  minEvaluators        Int                  @default(1)
  panelVerdictStrategy PanelVerdictStrategy @default(MAJORITY)
  stageTool            StageTool            @default(NONE)
  scoringRubric        Json                 @default("{}")

  template          InterviewTemplate        @relation(fields: [templateId], references: [id])
  skills            StageSkill[]
  questions         QuestionBank[]
  sessions          InterviewSession[]
  takeHomeTemplates TakeHomeAssignment[]
  snapshotStages    ApplicationSnapshotStage[]

  @@unique([templateId, orderIndex])
}

model StageSkill {
  stageId String
  skillId String
  weight  Int    @default(1)

  stage Stage @relation(fields: [stageId], references: [id])
  skill Skill @relation(fields: [skillId], references: [id])

  @@id([stageId, skillId])
}

model QuestionBank {
  id              String     @id @default(uuid())
  stageId         String
  question        String
  difficulty      Difficulty
  category        String
  expectedSignals String[]
  isActive        Boolean    @default(true)

  stage           Stage            @relation(fields: [stageId], references: [id])
  evaluations     Evaluation[]
  codeSubmissions CodeSubmission[]
  testCases       TestCase[]
}

model Interviewer {
  id            String          @id @default(uuid())
  name          String
  email         String          @unique
  password      String          // bcrypt hash (cost 12)
  expertiseTags String[]
  role          InterviewerRole
  isActive      Boolean         @default(true)

  panelSlots  SessionPanel[]
  evaluations Evaluation[]
  decisions   StageDecision[]
}

model Candidate {
  id        String   @id @default(uuid())
  fullName  String
  email     String   @unique
  resumeUrl String?
  profile   Json     @default("{}")
  createdAt DateTime @default(now())

  applications      Application[]
  communicationLogs CommunicationLog[]
  codeSubmissions   CodeSubmission[]
}

model Application {
  id                 String            @id @default(uuid())
  candidateId        String
  roleId             String
  templateSnapshotId String?
  status             ApplicationStatus @default(APPLIED)
  currentStageIndex  Int               @default(0)
  aggregateScore     Float?
  appliedAt          DateTime          @default(now())
  closedAt           DateTime?

  candidate      Candidate                  @relation(fields: [candidateId], references: [id])
  role           Role                       @relation(fields: [roleId], references: [id])
  sessions       InterviewSession[]
  documents      ApplicationDocument[]
  auditLogs      ApplicationAuditLog[]
  takeHomes      TakeHomeAssignment[]
  communications CommunicationLog[]
  snapshotStages ApplicationSnapshotStage[]
}

// Frozen ordered snapshot of stages at application creation time
model ApplicationSnapshotStage {
  id            String @id @default(uuid())
  applicationId String
  stageId       String
  orderIndex    Int    // positional 0, 1, 2... (not copied from Stage.orderIndex)

  application Application @relation(fields: [applicationId], references: [id])
  stage       Stage       @relation(fields: [stageId], references: [id])

  @@unique([applicationId, orderIndex])
}

model ApplicationDocument {
  id            String       @id @default(uuid())
  applicationId String
  type          DocumentType
  fileUrl       String
  uploadedAt    DateTime     @default(now())

  application Application @relation(fields: [applicationId], references: [id])
}

model ApplicationAuditLog {
  id            String   @id @default(uuid())
  applicationId String
  changedBy     String   // interviewerId or 'SYSTEM'
  field         String
  oldValue      String?
  newValue      String
  changedAt     DateTime @default(now())

  application Application @relation(fields: [applicationId], references: [id])
}

model InterviewSession {
  id            String        @id @default(uuid())
  applicationId String
  stageId       String
  status        SessionStatus @default(SCHEDULED)
  scheduledAt   DateTime
  startedAt     DateTime?
  completedAt   DateTime?
  recordingUrl  String?
  meetingUrl    String?

  application     Application      @relation(fields: [applicationId], references: [id])
  stage           Stage            @relation(fields: [stageId], references: [id])
  panel           SessionPanel[]
  evaluations     Evaluation[]
  decisions       StageDecision[]
  codeSubmissions CodeSubmission[]
  whiteboard      WhiteboardSnapshot?

  @@unique([applicationId, stageId])
}

model SessionPanel {
  id            String    @id @default(uuid())
  sessionId     String
  interviewerId String
  role          PanelRole
  hasSubmitted  Boolean   @default(false)

  session     InterviewSession @relation(fields: [sessionId], references: [id])
  interviewer Interviewer      @relation(fields: [interviewerId], references: [id])

  @@unique([sessionId, interviewerId])
}

model Evaluation {
  id              String   @id @default(uuid())
  sessionId       String
  questionId      String
  interviewerId   String
  score           Int      // 1–5
  notes           String?
  signalsObserved String[]
  createdAt       DateTime @default(now())

  session     InterviewSession @relation(fields: [sessionId], references: [id])
  question    QuestionBank     @relation(fields: [questionId], references: [id])
  interviewer Interviewer      @relation(fields: [interviewerId], references: [id])

  @@unique([sessionId, questionId, interviewerId])
}

model StageDecision {
  id             String   @id @default(uuid())
  sessionId      String
  interviewerId  String
  verdict        Verdict
  overallNotes   String?
  isOverride     Boolean  @default(false)
  overrideReason String?
  submittedAt    DateTime @default(now())

  session     InterviewSession @relation(fields: [sessionId], references: [id])
  interviewer Interviewer      @relation(fields: [interviewerId], references: [id])

  @@unique([sessionId, interviewerId])
}

model TakeHomeAssignment {
  id              String         @id @default(uuid())
  stageId         String
  applicationId   String
  instructionsUrl String
  submittedUrl    String?
  deadline        DateTime
  status          TakeHomeStatus @default(SENT)
  submittedAt     DateTime?

  stage       Stage       @relation(fields: [stageId], references: [id])
  application Application @relation(fields: [applicationId], references: [id])

  @@unique([applicationId, stageId])
}

model CodeSubmission {
  id              String               @id @default(uuid())
  sessionId       String
  questionId      String
  candidateId     String
  language        ProgrammingLanguage
  code            String
  status          CodeSubmissionStatus @default(PENDING)
  executionResult Json?                // { stdout, stderr, runtime_ms, memory_kb, passed_cases, total_cases }
  submittedAt     DateTime             @default(now())
  executedAt      DateTime?

  session   InterviewSession @relation(fields: [sessionId], references: [id])
  question  QuestionBank     @relation(fields: [questionId], references: [id])
  candidate Candidate        @relation(fields: [candidateId], references: [id])
  testRuns  TestCaseRun[]
}

model TestCase {
  id             String  @id @default(uuid())
  questionId     String
  input          String
  expectedOutput String
  isHidden       Boolean @default(false)
  orderIndex     Int

  question QuestionBank  @relation(fields: [questionId], references: [id])
  runs     TestCaseRun[]

  @@unique([questionId, orderIndex])
}

model TestCaseRun {
  id           String  @id @default(uuid())
  submissionId String
  testCaseId   String
  actualOutput String?
  passed       Boolean
  runtimeMs    Int?
  memoryKb     Int?

  submission CodeSubmission @relation(fields: [submissionId], references: [id])
  testCase   TestCase       @relation(fields: [testCaseId], references: [id])
}

model WhiteboardSnapshot {
  id         String   @id @default(uuid())
  sessionId  String   @unique
  canvasData Json     // Excalidraw scene JSON
  savedAt    DateTime @default(now())

  session InterviewSession @relation(fields: [sessionId], references: [id])
}

model CommunicationLog {
  id            String              @id @default(uuid())
  candidateId   String
  applicationId String?
  type          CommunicationType
  subject       String
  body          String
  status        CommunicationStatus @default(PENDING)
  sentAt        DateTime            @default(now())

  candidate   Candidate    @relation(fields: [candidateId], references: [id])
  application Application? @relation(fields: [applicationId], references: [id])
}
```

---

## Acceptance Criteria
- `npx prisma migrate dev` completes with no errors
- `npx prisma studio` shows all 23 tables with correct columns
- `Interviewer` has `password` column (String, not null)
- `Skill.name` is unique (no companyId)
- `ApplicationSnapshotStage.orderIndex` is positional (0, 1, 2…)
- No `Company` table exists
