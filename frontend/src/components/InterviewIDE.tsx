import { useState, useCallback } from 'react'
import { ProgrammingLanguage, CodeSubmission } from '../types'
import { CodeEditor } from './CodeEditor'
import { LanguageSelector } from './LanguageSelector'
import { TestCaseViewer } from './TestCaseViewer'
import { ResultsPanel } from './ResultsPanel'
import { SubmissionHistory } from './SubmissionHistory'
import { Whiteboard } from './Whiteboard'
import { useEditorStore, useSessionStore } from '../store/editor.store'
import { useCodeSubmit } from '../hooks/useCodeSubmit'
import { useFetchSubmissions, useFetchTestCases } from '../hooks/useFetchSubmissions'

interface InterviewIDEProps {
  sessionId: string
  stageId: string
  questionId: string
  title?: string
}

type PanelView = 'tests' | 'history' | 'whiteboard'

export const InterviewIDE: React.FC<InterviewIDEProps> = ({
  sessionId,
  stageId,
  questionId,
  title = 'Code Editor',
}) => {
  const [activePanel, setActivePanel] = useState<PanelView>('tests')
  const [selectedSubmission, setSelectedSubmission] = useState<CodeSubmission | null>(null)

  // Store states
  const { code, language, theme, setCode, setLanguage } = useEditorStore()
  const { setSession } = useSessionStore()

  // Initialize session
  useCallback(() => {
    setSession(sessionId, stageId, questionId)
  }, [sessionId, stageId, questionId, setSession])()

  // Hooks
  const { submit, isLoading: isSubmitting, error: submitError } = useCodeSubmit()
  const { testCases, isLoading: isLoadingTests } = useFetchTestCases(stageId, questionId)
  const { submissions, isLoading: isLoadingSubmissions } = useFetchSubmissions(sessionId)

  // Handlers
  const handleSubmit = async () => {
    const submission = await submit(sessionId, questionId, language, code)
    if (submission) {
      setSelectedSubmission(submission)
      setActivePanel('tests')
    }
  }

  const handleSelectSubmission = (submission: CodeSubmission) => {
    setSelectedSubmission(submission)
  }

  const testResults = new Map(
    selectedSubmission?.testRuns?.map((run) => [run.testCaseId, run]) || []
  )

  return (
    <div className="flex flex-col gap-4 p-4 bg-gray-900 min-h-screen text-white">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="text-sm text-gray-400">Interview Code Editor - Powered by Piston</p>
        </div>
      </div>

      {/* Error Message */}
      {submitError && (
        <div className="p-4 bg-red-900/30 border border-red-600 rounded-lg text-red-300">
          {submitError}
        </div>
      )}

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Editor (Main) */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          {/* Language Selector */}
          <LanguageSelector
            selectedLanguage={language}
            onLanguageChange={setLanguage}
            disabled={isSubmitting}
          />

          {/* Code Editor */}
          <div className="flex-1">
            <CodeEditor
              value={code}
              language={language}
              onChange={setCode}
              theme={theme}
              height="500px"
            />
          </div>

          {/* Submit Button */}
          <div className="flex gap-2">
            <button
              onClick={handleSubmit}
              disabled={isSubmitting || !code.trim()}
              className="flex-1 px-6 py-3 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <span className="animate-spin">⏳</span>
                  <span>Submitting...</span>
                </>
              ) : (
                <>
                  <span>▶</span>
                  <span>Run Code</span>
                </>
              )}
            </button>

            <button
              onClick={() => setCode('')}
              className="px-4 py-3 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition"
              title="Clear editor"
            >
              Clear
            </button>
          </div>

          {/* Results Panel */}
          <ResultsPanel submission={selectedSubmission} isLoading={isSubmitting} />
        </div>

        {/* Sidebar */}
        <div className="flex flex-col gap-4">
          {/* Panel Tabs */}
          <div className="flex gap-2 border-b border-gray-700">
            <button
              onClick={() => setActivePanel('tests')}
              className={`px-4 py-2 text-sm font-medium transition border-b-2 ${
                activePanel === 'tests'
                  ? 'border-blue-500 text-blue-400'
                  : 'border-transparent text-gray-400 hover:text-gray-300'
              }`}
            >
              Test Cases
            </button>
            <button
              onClick={() => setActivePanel('history')}
              className={`px-4 py-2 text-sm font-medium transition border-b-2 ${
                activePanel === 'history'
                  ? 'border-blue-500 text-blue-400'
                  : 'border-transparent text-gray-400 hover:text-gray-300'
              }`}
            >
              History
            </button>
            <button
              onClick={() => setActivePanel('whiteboard')}
              className={`px-4 py-2 text-sm font-medium transition border-b-2 ${
                activePanel === 'whiteboard'
                  ? 'border-blue-500 text-blue-400'
                  : 'border-transparent text-gray-400 hover:text-gray-300'
              }`}
            >
              Whiteboard
            </button>
          </div>

          {/* Panel Content */}
          <div className="flex-1 overflow-auto">
            {activePanel === 'tests' && (
              <TestCaseViewer
                testCases={testCases}
                testResults={testResults}
                isLoading={isLoadingTests}
              />
            )}

            {activePanel === 'history' && (
              <SubmissionHistory
                submissions={submissions}
                selectedId={selectedSubmission?.id}
                onSelectSubmission={handleSelectSubmission}
                isLoading={isLoadingSubmissions}
              />
            )}

            {activePanel === 'whiteboard' && (
              <Whiteboard sessionId={sessionId} />
            )}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 p-4 bg-gray-800 rounded-lg border border-gray-700">
        <div className="text-center">
          <p className="text-2xl font-bold text-blue-400">{testCases.length}</p>
          <p className="text-xs text-gray-400">Test Cases</p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-bold text-green-400">{submissions.length}</p>
          <p className="text-xs text-gray-400">Submissions</p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-bold text-yellow-400">{code.length}</p>
          <p className="text-xs text-gray-400">Characters</p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-bold text-purple-400">{code.split('\n').length}</p>
          <p className="text-xs text-gray-400">Lines</p>
        </div>
      </div>
    </div>
  )
}
