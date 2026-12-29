import { z } from 'zod'

export const GoalCadence = z.enum(['DAILY', 'WEEKLY', 'ONCE'])
export const MessageCategory = z.enum(['MORNING', 'GOAL_NUDGE', 'STREAK', 'EVENING', 'CELEBRATE'])

// target = bir dönemdeki toplam birim (DAILY: gün, WEEKLY: hafta, ONCE: toplam)
export const GoalTarget = z.number().int().min(1).max(100)

// Hatırlatma saati: yerel saat, sadece :00 ve :30 (zamanlayıcı yarım saatte bir çalışır)
export const ReminderTime = z.string().regex(/^([01]\d|2[0-3]):(00|30)$/)

export const CreateGoalInput = z.object({
  title: z.string().min(1).max(120),
  cadence: GoalCadence,
  target: GoalTarget.optional(),
  reminderTime: ReminderTime.optional(),
})

export const UpdateGoalInput = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    cadence: GoalCadence.optional(),
    target: GoalTarget.optional(),
    reminderTime: ReminderTime.nullable().optional(), // null = hatırlatmayı kaldır
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), {
    message: 'title, cadence, target ya da reminderTime gerekli',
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

// Günlük: günde bir yazı
export const DiaryDate = z.string().date()

export const SaveDiaryInput = z.object({
  date: DiaryDate,
  text: z.string().trim().min(1).max(10_000),
})

export type SaveDiaryInput = z.infer<typeof SaveDiaryInput>
