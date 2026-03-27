import { create } from 'zustand'
import { CodeSubmission, ProgrammingLanguage, EditorState, SubmissionState, TestExecutionState } from '../types'

// ── Editor Store ──────────────────────────────────────────────

interface EditorStore extends EditorState {
  setCode: (code: string) => void
  setLanguage: (language: ProgrammingLanguage) => void
  setFontSize: (size: number) => void
  setTheme: (theme: 'light' | 'dark') => void
  reset: () => void
}

export const useEditorStore = create<EditorStore>((set) => ({
  code: '',
  language: 'PYTHON',
  fontSize: 14,
  theme: 'dark',

  setCode: (code) => set({ code }),
  setLanguage: (language) => set({ language }),
  setFontSize: (fontSize) => set({ fontSize }),
  setTheme: (theme) => set({ theme }),
  reset: () => set({
    code: '',
    language: 'PYTHON',
    fontSize: 14,
    theme: 'dark',
  }),
}))

// ── Submission Store ──────────────────────────────────────────

interface SubmissionStore extends SubmissionState {
  setSubmitting: (isSubmitting: boolean) => void
  setError: (error: string | null) => void
  setLastSubmission: (submission: CodeSubmission | null) => void
  reset: () => void
}

export const useSubmissionStore = create<SubmissionStore>((set) => ({
  isSubmitting: false,
  error: null,
  lastSubmission: null,

  setSubmitting: (isSubmitting) => set({ isSubmitting }),
  setError: (error) => set({ error }),
  setLastSubmission: (lastSubmission) => set({ lastSubmission }),
  reset: () => set({
    isSubmitting: false,
    error: null,
    lastSubmission: null,
  }),
}))

// ── Test Execution Store ──────────────────────────────────────

interface TestExecutionStore extends TestExecutionState {
  setRunning: (isRunning: boolean) => void
  selectTestCase: (testCaseId: string | null) => void
  setResults: (results: Map<string, any>) => void
  addResult: (testCaseId: string, result: any) => void
  clearResults: () => void
}

export const useTestExecutionStore = create<TestExecutionStore>((set) => ({
  isRunning: false,
  selectedTestCaseId: null,
  results: new Map(),

  setRunning: (isRunning) => set({ isRunning }),
  selectTestCase: (selectedTestCaseId) => set({ selectedTestCaseId }),
  setResults: (results) => set({ results }),
  addResult: (testCaseId, result) => set((state) => {
    const newResults = new Map(state.results)
    newResults.set(testCaseId, result)
    return { results: newResults }
  }),
  clearResults: () => set({ results: new Map() }),
}))

// ── Session Store ─────────────────────────────────────────────

interface SessionStore {
  sessionId: string | null
  questionId: string | null
  stageId: string | null
  setSession: (sessionId: string, stageId: string, questionId: string) => void
  clear: () => void
}

export const useSessionStore = create<SessionStore>((set) => ({
  sessionId: null,
  questionId: null,
  stageId: null,

  setSession: (sessionId, stageId, questionId) => set({ sessionId, stageId, questionId }),
  clear: () => set({ sessionId: null, questionId: null, stageId: null }),
}))
