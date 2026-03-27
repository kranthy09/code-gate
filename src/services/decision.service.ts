import { Verdict, PanelVerdictStrategy } from '@prisma/client'
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'

const POSITIVE: Verdict[] = ['STRONG_YES', 'YES']
const NEGATIVE: Verdict[] = ['STRONG_NO', 'NO']

export const decisionService = {
  async list(sessionId: string) {
    return prisma.stageDecision.findMany({
      where: { sessionId },
      include: { interviewer: { select: { id: true, name: true, role: true } } },
    })
  },

  async create(sessionId: string, interviewerId: string, data: { verdict: Verdict; overallNotes?: string }) {
    const exists = await prisma.stageDecision.findUnique({
      where: { sessionId_interviewerId: { sessionId, interviewerId } },
    })
    if (exists) throw Errors.CONFLICT('Decision already submitted by this interviewer')

    const decision = await prisma.stageDecision.create({
      data: { sessionId, interviewerId, ...data },
    })
    return { decision, resolvedVerdict: await this.resolve(sessionId) }
  },

  async override(decisionId: string, actorId: string, verdict: Verdict, overrideReason: string) {
    const actor = await prisma.interviewer.findUnique({ where: { id: actorId } })
    if (!actor || !['HIRING_MANAGER', 'BAR_RAISER'].includes(actor.role)) {
      throw Errors.FORBIDDEN('Only HIRING_MANAGER or BAR_RAISER can override decisions')
    }
    return prisma.stageDecision.update({
      where: { id: decisionId },
      data: { verdict, isOverride: true, overrideReason },
    })
  },

  async resolve(sessionId: string): Promise<Verdict | null> {
    const session = await prisma.interviewSession.findUnique({
      where: { id: sessionId },
      include: { stage: true, decisions: { include: { interviewer: true } }, panel: true },
    })
    if (!session || session.decisions.length === 0) return null

    const strategy: PanelVerdictStrategy = session.stage.panelVerdictStrategy
    const decisions = session.decisions

    switch (strategy) {
      case 'MAJORITY': {
        const yes = decisions.filter((d) => POSITIVE.includes(d.verdict)).length
        const no  = decisions.filter((d) => NEGATIVE.includes(d.verdict)).length
        if (yes === no) return null // tie
        return yes > no ? 'YES' : 'NO'
      }
      case 'LEAD_DECIDES': {
        const lead = session.panel.find((p) => p.role === 'LEAD')
        if (!lead) return null
        const leadDecision = decisions.find((d) => d.interviewerId === lead.interviewerId)
        return leadDecision?.verdict ?? null
      }
      case 'UNANIMOUS': {
        if (decisions.every((d) => POSITIVE.includes(d.verdict))) return 'YES'
        if (decisions.every((d) => NEGATIVE.includes(d.verdict))) return 'NO'
        return null
      }
      case 'ANY_YES': {
        return decisions.some((d) => POSITIVE.includes(d.verdict)) ? 'YES' : 'NO'
      }
    }
  },
}
