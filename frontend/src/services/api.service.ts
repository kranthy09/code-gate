import axios, { AxiosInstance } from 'axios'
import {
  CodeSubmission,
  TestCase,
  WhiteboardSnapshot,
  ProgrammingLanguage
} from '../types'

class ApiService {
  private client: AxiosInstance

  constructor(baseURL: string = import.meta.env.VITE_API_URL || 'http://localhost:3000') {
    this.client = axios.create({
      baseURL,
      headers: {
        'Content-Type': 'application/json',
      },
    })

    // Add token to requests if available
    this.client.interceptors.request.use((config) => {
      const token = localStorage.getItem('auth_token')
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
      return config
    })
  }

  // ── Test Cases ────────────────────────────────────────────────

  async getTestCases(stageId: string, questionId: string, includeHidden = false): Promise<TestCase[]> {
    const { data } = await this.client.get(
      `/stages/${stageId}/questions/${questionId}/test-cases`,
      { params: { includeHidden } }
    )
    return data
  }

  async createTestCase(
    stageId: string,
    questionId: string,
    input: string,
    expectedOutput: string,
    isHidden = false,
    orderIndex = 0
  ): Promise<TestCase> {
    const { data } = await this.client.post(
      `/stages/${stageId}/questions/${questionId}/test-cases`,
      { input, expectedOutput, isHidden, orderIndex }
    )
    return data
  }

  async deleteTestCase(stageId: string, questionId: string, testCaseId: string): Promise<void> {
    await this.client.delete(
      `/stages/${stageId}/questions/${questionId}/test-cases/${testCaseId}`
    )
  }

  // ── Code Submissions ──────────────────────────────────────────

  async submitCode(
    sessionId: string,
    questionId: string,
    language: ProgrammingLanguage,
    code: string
  ): Promise<CodeSubmission> {
    const { data } = await this.client.post(
      `/sessions/${sessionId}/code-submissions`,
      { questionId, language, code }
    )
    return data
  }

  async getSubmissions(sessionId: string): Promise<CodeSubmission[]> {
    const { data } = await this.client.get(`/sessions/${sessionId}/code-submissions`)
    return data
  }

  async getSubmissionDetail(sessionId: string, submissionId: string): Promise<CodeSubmission> {
    const { data } = await this.client.get(
      `/sessions/${sessionId}/code-submissions/${submissionId}`
    )
    return data
  }

  // ── Whiteboard ────────────────────────────────────────────────

  async getWhiteboard(sessionId: string): Promise<WhiteboardSnapshot> {
    const { data } = await this.client.get(`/sessions/${sessionId}/whiteboard`)
    return data
  }

  async saveWhiteboard(sessionId: string, canvasData: Record<string, any>): Promise<WhiteboardSnapshot> {
    const { data } = await this.client.put(
      `/sessions/${sessionId}/whiteboard`,
      { canvas_data: canvasData }
    )
    return data
  }

  // ── Health Check ──────────────────────────────────────────────

  async checkHealth(): Promise<boolean> {
    try {
      await this.client.get('/health')
      return true
    } catch {
      return false
    }
  }

  // ── Error Handling ────────────────────────────────────────────

  getErrorMessage(error: unknown): string {
    if (axios.isAxiosError(error)) {
      return error.response?.data?.message || error.message || 'An error occurred'
    }
    return 'An unexpected error occurred'
  }
}

export const apiService = new ApiService()
