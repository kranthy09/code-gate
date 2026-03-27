// ── API Response Types ─────────────────────────────────────────

export type ProgrammingLanguage =
  | 'PYTHON'
  | 'JAVASCRIPT'
  | 'TYPESCRIPT'
  | 'JAVA'
  | 'GO'
  | 'CPP'
  | 'C'
  | 'RUST'
  | 'KOTLIN'
  | 'SWIFT'

export type CodeSubmissionStatus =
  | 'PENDING'
  | 'RUNNING'
  | 'ACCEPTED'
  | 'WRONG_ANSWER'
  | 'RUNTIME_ERROR'
  | 'TIME_LIMIT'
  | 'COMPILE_ERROR'

export interface TestCase {
  id: string
  questionId: string
  input: string
  expectedOutput: string
  isHidden: boolean
  orderIndex: number
}

export interface TestCaseRun {
  id: string
  submissionId: string
  testCaseId: string
  actualOutput: string | null
  passed: boolean
  runtimeMs: number | null
  memoryKb: number | null
  testCase?: TestCase
}

export interface CodeSubmission {
  id: string
  sessionId: string
  questionId: string
  candidateId: string
  language: ProgrammingLanguage
  code: string
  status: CodeSubmissionStatus
  executionResult: ExecutionResult | null
  submittedAt: string
  executedAt: string | null
  testRuns: TestCaseRun[]
}

export interface ExecutionResult {
  passed_cases?: number
  total_cases?: number
  runtime_ms?: number
  stdout?: string
  stderr?: string
  exit_code?: number
}

export interface WhiteboardSnapshot {
  id: string
  sessionId: string
  canvasData: Record<string, any>
  savedAt: string | null
}

export interface LanguageInfo {
  language: ProgrammingLanguage
  monacoId: string
  displayName: string
  icon: string
}

// ── UI State Types ────────────────────────────────────────────

export interface EditorState {
  code: string
  language: ProgrammingLanguage
  fontSize: number
  theme: 'light' | 'dark'
}

export interface SubmissionState {
  isSubmitting: boolean
  error: string | null
  lastSubmission: CodeSubmission | null
}

export interface TestExecutionState {
  isRunning: boolean
  selectedTestCaseId: string | null
  results: Map<string, TestCaseRun>
}

export interface WhiteboardState {
  isDrawing: boolean
  color: string
  brushSize: number
  canvasData: Record<string, any>
}

// ── Component Props ────────────────────────────────────────────

export interface CodeEditorProps {
  code: string
  language: ProgrammingLanguage
  onChange: (code: string) => void
  onLanguageChange: (language: ProgrammingLanguage) => void
  isReadOnly?: boolean
  theme?: 'light' | 'dark'
}

export interface TestCaseViewerProps {
  testCases: TestCase[]
  testResults: Map<string, TestCaseRun>
  isLoading?: boolean
  onRun?: (testCaseId: string) => void
}

export interface ResultsPanelProps {
  submission: CodeSubmission | null
  isLoading?: boolean
}

export interface WhiteboardProps {
  sessionId: string
  onSave?: (canvasData: Record<string, any>) => void
  readOnly?: boolean
}

export interface SubmissionHistoryProps {
  submissions: CodeSubmission[]
  onSelectSubmission: (submission: CodeSubmission) => void
  isLoading?: boolean
}
