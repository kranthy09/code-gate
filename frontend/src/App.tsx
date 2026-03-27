import { InterviewIDE } from './components/InterviewIDE'

function App() {
  // These would typically come from URL params or context in a real app
  const sessionId = new URLSearchParams(window.location.search).get('sessionId') || 'test-session-123'
  const stageId = new URLSearchParams(window.location.search).get('stageId') || 'test-stage-123'
  const questionId = new URLSearchParams(window.location.search).get('questionId') || 'test-question-123'

  return (
    <div className="bg-gray-900 text-white">
      <InterviewIDE
        sessionId={sessionId}
        stageId={stageId}
        questionId={questionId}
        title="CodeGate Interview Platform"
      />
    </div>
  )
}

export default App
