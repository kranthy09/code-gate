import { useState } from 'react'
import { CodeSubmission, ProgrammingLanguage } from '../types'
import { apiService } from '../services/api.service'
import { useSubmissionStore } from '../store/editor.store'

export const useCodeSubmit = () => {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { setSubmitting, setLastSubmission, setError: setStoreError } = useSubmissionStore()

  const submit = async (
    sessionId: string,
    questionId: string,
    language: ProgrammingLanguage,
    code: string
  ): Promise<CodeSubmission | null> => {
    setIsLoading(true)
    setError(null)
    setSubmitting(true)

    try {
      const submission = await apiService.submitCode(
        sessionId,
        questionId,
        language,
        code
      )
      setLastSubmission(submission)
      return submission
    } catch (err) {
      const errorMsg = apiService.getErrorMessage(err)
      setError(errorMsg)
      setStoreError(errorMsg)
      return null
    } finally {
      setIsLoading(false)
      setSubmitting(false)
    }
  }

  const clearError = () => {
    setError(null)
    setStoreError(null)
  }

  return {
    submit,
    isLoading,
    error,
    clearError,
  }
}
