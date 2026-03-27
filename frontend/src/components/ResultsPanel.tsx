import { CodeSubmission, CodeSubmissionStatus } from '../types'

interface ResultsPanelProps {
  submission: CodeSubmission | null
  isLoading?: boolean
}

const STATUS_CONFIG: Record<CodeSubmissionStatus, { color: string; icon: string; label: string }> = {
  PENDING: { color: 'gray', icon: '⏳', label: 'Pending' },
  RUNNING: { color: 'blue', icon: '▶️', label: 'Running' },
  ACCEPTED: { color: 'green', icon: '✓', label: 'Accepted' },
  WRONG_ANSWER: { color: 'red', icon: '✗', label: 'Wrong Answer' },
  RUNTIME_ERROR: { color: 'red', icon: '⚠️', label: 'Runtime Error' },
  TIME_LIMIT: { color: 'orange', icon: '⏱️', label: 'Time Limit Exceeded' },
  COMPILE_ERROR: { color: 'red', icon: '🔴', label: 'Compilation Error' },
}

const getColorClass = (color: string, prefix: string): string => {
  const colorMap: Record<string, string> = {
    green: `${prefix}-green-400`,
    red: `${prefix}-red-400`,
    blue: `${prefix}-blue-400`,
    orange: `${prefix}-orange-400`,
    gray: `${prefix}-gray-400`,
  }
  return colorMap[color] || colorMap.gray
}

export const ResultsPanel: React.FC<ResultsPanelProps> = ({
  submission,
  isLoading = false,
}) => {
  if (isLoading) {
    return (
      <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
        <div className="flex items-center justify-center gap-2">
          <div className="animate-spin">⏳</div>
          <span className="text-gray-300">Executing code...</span>
        </div>
      </div>
    )
  }

  if (!submission) {
    return (
      <div className="p-4 bg-gray-800 rounded-lg border border-gray-700 text-center text-gray-400">
        Submit code to see results
      </div>
    )
  }

  const config = STATUS_CONFIG[submission.status]
  const colorClass = getColorClass(config.color, 'text')

  return (
    <div className="space-y-4">
      {/* Status */}
      <div className={`p-4 rounded-lg border border-gray-700 bg-gray-800`}>
        <div className="flex items-center gap-2 mb-2">
          <span className="text-2xl">{config.icon}</span>
          <h3 className={`text-lg font-semibold ${colorClass}`}>
            {config.label}
          </h3>
        </div>
        <p className="text-sm text-gray-400">
          Submitted: {new Date(submission.submittedAt).toLocaleString()}
        </p>
        {submission.executedAt && (
          <p className="text-sm text-gray-400">
            Executed: {new Date(submission.executedAt).toLocaleString()}
          </p>
        )}
      </div>

      {/* Execution Result */}
      {submission.executionResult && (
        <div className="p-4 rounded-lg border border-gray-700 bg-gray-800 space-y-2">
          <h4 className="font-semibold text-gray-300">Execution Details</h4>

          {submission.executionResult.passed_cases !== undefined && (
            <div className="flex justify-between items-center">
              <span className="text-gray-400">Test Cases:</span>
              <span className={`font-medium ${
                submission.executionResult.passed_cases === submission.executionResult.total_cases
                  ? 'text-green-400'
                  : 'text-yellow-400'
              }`}>
                {submission.executionResult.passed_cases}/{submission.executionResult.total_cases}
              </span>
            </div>
          )}

          {submission.executionResult.runtime_ms !== undefined && (
            <div className="flex justify-between items-center">
              <span className="text-gray-400">Runtime:</span>
              <span className="text-gray-300">{submission.executionResult.runtime_ms}ms</span>
            </div>
          )}

          {submission.executionResult.stdout && (
            <div>
              <label className="block text-sm font-semibold text-gray-400 mb-1">Output:</label>
              <pre className="bg-black/30 p-2 rounded text-sm text-gray-300 overflow-x-auto whitespace-pre-wrap break-words max-h-32">
                {submission.executionResult.stdout}
              </pre>
            </div>
          )}

          {submission.executionResult.stderr && (
            <div>
              <label className="block text-sm font-semibold text-red-400 mb-1">Error Output:</label>
              <pre className="bg-red-900/20 p-2 rounded text-sm text-red-300 overflow-x-auto whitespace-pre-wrap break-words max-h-32">
                {submission.executionResult.stderr}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* Test Case Results Summary */}
      {submission.testRuns && submission.testRuns.length > 0 && (
        <div className="p-4 rounded-lg border border-gray-700 bg-gray-800">
          <h4 className="font-semibold text-gray-300 mb-3">Test Case Results</h4>
          <div className="space-y-2">
            {submission.testRuns.map((run, idx) => (
              <div
                key={run.id}
                className={`flex items-center justify-between p-2 rounded ${
                  run.passed ? 'bg-green-900/20' : 'bg-red-900/20'
                }`}
              >
                <span className={`flex items-center gap-2 ${
                  run.passed ? 'text-green-400' : 'text-red-400'
                }`}>
                  <span>{run.passed ? '✓' : '✗'}</span>
                  <span>Test {idx + 1}</span>
                </span>
                {run.runtimeMs !== null && (
                  <span className="text-sm text-gray-400">{run.runtimeMs}ms</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
