import { useEffect, useState } from 'react'
import { CodeSubmission, TestCase } from '../types'
import { apiService } from '../services/api.service'

export const useFetchSubmissions = (sessionId: string | null) => {
  const [submissions, setSubmissions] = useState<CodeSubmission[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!sessionId) return

    const fetchSubmissions = async () => {
      setIsLoading(true)
      setError(null)

      try {
        const data = await apiService.getSubmissions(sessionId)
        setSubmissions(data)
      } catch (err) {
        setError(apiService.getErrorMessage(err))
      } finally {
        setIsLoading(false)
      }
    }

    fetchSubmissions()

    // Poll for updates every 2 seconds
    const interval = setInterval(fetchSubmissions, 2000)

    return () => clearInterval(interval)
  }, [sessionId])

  return { submissions, isLoading, error }
}

export const useFetchTestCases = (stageId: string | null, questionId: string | null, includeHidden = false) => {
  const [testCases, setTestCases] = useState<TestCase[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!stageId || !questionId) return

    const fetchTestCases = async () => {
      setIsLoading(true)
      setError(null)

      try {
        const data = await apiService.getTestCases(stageId, questionId, includeHidden)
        setTestCases(data)
      } catch (err) {
        setError(apiService.getErrorMessage(err))
      } finally {
        setIsLoading(false)
      }
    }

    fetchTestCases()
  }, [stageId, questionId, includeHidden])

  return { testCases, isLoading, error }
}
