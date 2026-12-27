import { z } from 'zod'

export const GoalCadence = z.enum(['DAILY', 'WEEKLY', 'ONCE'])
export const MessageCategory = z.enum(['MORNING', 'GOAL_NUDGE', 'STREAK', 'EVENING', 'CELEBRATE'])

// target = bir dönemdeki toplam birim (DAILY: gün, WEEKLY: hafta, ONCE: toplam)
export const GoalTarget = z.number().int().min(1).max(100)

export const CreateGoalInput = z.object({
  title: z.string().min(1).max(120),
  cadence: GoalCadence,
  target: GoalTarget.optional(),
})

export const UpdateGoalInput = z
  .object({ cadence: GoalCadence.optional(), target: GoalTarget.optional() })
  .refine((v) => v.cadence !== undefined || v.target !== undefined, {
    message: 'cadence ya da target gerekli',
  })

export const CheckinInput = z.object({
  note: z.string().trim().min(1).max(280).optional(),
})

export const NextMessageResponse = z.object({
  id: z.string(),
  text: z.string(),
  category: MessageCategory,
})

export type CreateGoalInput = z.infer<typeof CreateGoalInput>
export type UpdateGoalInput = z.infer<typeof UpdateGoalInput>
export type CheckinInput = z.infer<typeof CheckinInput>
export type NextMessageResponse = z.infer<typeof NextMessageResponse>

// Challenge: belli gün süren, birkaç günlük görevden oluşan plan
export const CreateChallengeInput = z.object({
  title: z.string().trim().min(1).max(60),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  days: z.number().int().min(3).max(100),
  tasks: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(120),
        cue: z.string().trim().max(60).optional(), // ne zaman: "yeğen uyuyunca"
        minimum: z.string().trim().max(80).optional(), // kötü günün asgarisi: "5 dk"
      }),
    )
    .min(1)
    .max(5),
})

export type CreateChallengeInput = z.infer<typeof CreateChallengeInput>
