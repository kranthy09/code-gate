import { useState } from 'react'
import { TestCase, TestCaseRun } from '../types'

interface TestCaseViewerProps {
  testCases: TestCase[]
  testResults: Map<string, TestCaseRun>
  isLoading?: boolean
  onRunAll?: () => void
}

export const TestCaseViewer: React.FC<TestCaseViewerProps> = ({
  testCases,
  testResults,
  isLoading = false,
  onRunAll,
}) => {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())

  const toggleExpanded = (id: string) => {
    const newSet = new Set(expandedIds)
    if (newSet.has(id)) {
      newSet.delete(id)
    } else {
      newSet.add(id)
    }
    setExpandedIds(newSet)
  }

  if (testCases.length === 0) {
    return (
      <div className="p-4 bg-gray-800 rounded-lg border border-gray-700 text-center text-gray-400">
        No test cases available for this question
      </div>
    )
  }

  const passedCount = Array.from(testResults.values()).filter((r) => r.passed).length
  const totalCount = testCases.length

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-gray-300">Test Cases</h3>
        <div className="flex items-center gap-2">
          {testResults.size > 0 && (
            <span className={`text-sm font-medium ${
              passedCount === totalCount ? 'text-green-400' : 'text-yellow-400'
            }`}>
              {passedCount}/{totalCount} passed
            </span>
          )}
          {onRunAll && (
            <button
              onClick={onRunAll}
              disabled={isLoading}
              className="px-3 py-1 text-sm bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white rounded transition"
            >
              {isLoading ? 'Running...' : 'Run All'}
            </button>
          )}
        </div>
      </div>

      <div className="space-y-2 max-h-96 overflow-y-auto">
        {testCases.map((tc, index) => {
          const result = testResults.get(tc.id)
          const isExpanded = expandedIds.has(tc.id)

          return (
            <div
              key={tc.id}
              className={`border rounded-lg overflow-hidden ${
                result
                  ? result.passed
                    ? 'border-green-600 bg-green-900/20'
                    : 'border-red-600 bg-red-900/20'
                  : 'border-gray-600 bg-gray-800/50'
              }`}
            >
              {/* Header */}
              <button
                onClick={() => toggleExpanded(tc.id)}
                className="w-full px-4 py-2 flex items-center justify-between hover:bg-black/20 transition"
              >
                <div className="flex items-center gap-2">
                  <span className={`text-lg ${
                    result
                      ? result.passed
                        ? 'text-green-400'
                        : 'text-red-400'
                      : 'text-gray-400'
                  }`}>
                    {result ? result.passed ? '✓' : '✗' : '○'}
                  </span>
                  <span className="font-medium text-gray-300">
                    Test Case {index + 1}
                    {tc.isHidden && ' (Hidden)'}
                  </span>
                </div>
                <span className="text-gray-400">
                  {isExpanded ? '▼' : '▶'}
                </span>
              </button>

              {/* Content */}
              {isExpanded && (
                <div className="px-4 py-3 border-t border-gray-600 space-y-2">
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 mb-1">
                      Input:
                    </label>
                    <pre className="bg-black/30 p-2 rounded text-sm text-gray-300 overflow-x-auto whitespace-pre-wrap break-words">
                      {tc.input}
                    </pre>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-400 mb-1">
                      Expected Output:
                    </label>
                    <pre className="bg-black/30 p-2 rounded text-sm text-gray-300 overflow-x-auto whitespace-pre-wrap break-words">
                      {tc.expectedOutput}
                    </pre>
                  </div>

                  {result && (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-gray-400 mb-1">
                          Actual Output:
                        </label>
                        <pre className={`p-2 rounded text-sm overflow-x-auto whitespace-pre-wrap break-words ${
                          result.passed ? 'bg-green-900/30 text-green-300' : 'bg-red-900/30 text-red-300'
                        }`}>
                          {result.actualOutput || '(no output)'}
                        </pre>
                      </div>

                      {result.runtimeMs !== null && (
                        <div className="text-xs text-gray-400">
                          Runtime: {result.runtimeMs}ms
                          {result.memoryKb !== null && ` • Memory: ${result.memoryKb}KB`}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
