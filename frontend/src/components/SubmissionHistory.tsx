import { CodeSubmission, CodeSubmissionStatus } from '../types'

interface SubmissionHistoryProps {
  submissions: CodeSubmission[]
  selectedId?: string
  onSelectSubmission: (submission: CodeSubmission) => void
  isLoading?: boolean
}

const getStatusColor = (status: CodeSubmissionStatus): string => {
  switch (status) {
    case 'ACCEPTED':
      return 'bg-green-900/30 border-green-600 text-green-400'
    case 'WRONG_ANSWER':
      return 'bg-yellow-900/30 border-yellow-600 text-yellow-400'
    case 'RUNTIME_ERROR':
    case 'COMPILE_ERROR':
    case 'TIME_LIMIT':
      return 'bg-red-900/30 border-red-600 text-red-400'
    case 'PENDING':
    case 'RUNNING':
      return 'bg-blue-900/30 border-blue-600 text-blue-400'
    default:
      return 'bg-gray-800 border-gray-600 text-gray-400'
  }
}

const getStatusIcon = (status: CodeSubmissionStatus): string => {
  switch (status) {
    case 'ACCEPTED':
      return '✓'
    case 'WRONG_ANSWER':
      return '✗'
    case 'RUNTIME_ERROR':
    case 'COMPILE_ERROR':
      return '⚠️'
    case 'TIME_LIMIT':
      return '⏱️'
    case 'PENDING':
    case 'RUNNING':
      return '▶️'
    default:
      return '○'
  }
}

export const SubmissionHistory: React.FC<SubmissionHistoryProps> = ({
  submissions,
  selectedId,
  onSelectSubmission,
  isLoading = false,
}) => {
  if (isLoading) {
    return (
      <div className="p-4 text-center text-gray-400">
        Loading submissions...
      </div>
    )
  }

  if (submissions.length === 0) {
    return (
      <div className="p-4 text-center text-gray-400">
        No submissions yet
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <h3 className="font-semibold text-gray-300">Submission History</h3>
      <div className="space-y-2 max-h-96 overflow-y-auto">
        {submissions.map((submission) => (
          <button
            key={submission.id}
            onClick={() => onSelectSubmission(submission)}
            className={`w-full p-3 rounded-lg border-2 text-left transition ${
              selectedId === submission.id
                ? 'border-blue-500 bg-blue-900/20'
                : 'border-gray-600 hover:border-gray-500'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <span className={`text-lg ${getStatusColor(submission.status).split(' ')[2]}`}>
                  {getStatusIcon(submission.status)}
                </span>
                <span className="font-medium text-gray-300">
                  {submission.language}
                </span>
              </div>
              <span className={`text-xs font-semibold px-2 py-1 rounded border ${getStatusColor(submission.status)}`}>
                {submission.status.replace(/_/g, ' ')}
              </span>
            </div>

            <div className="text-xs text-gray-400 space-y-1">
              <p>Submitted: {new Date(submission.submittedAt).toLocaleTimeString()}</p>

              {submission.executionResult?.passed_cases !== undefined && (
                <p>
                  Test Cases: {submission.executionResult.passed_cases}/{submission.executionResult.total_cases}
                </p>
              )}

              <p className="text-gray-500 truncate">
                {submission.code.substring(0, 60)}...
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
