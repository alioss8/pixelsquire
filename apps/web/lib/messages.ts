import { calcStreak } from "./streak";
import { prisma } from './db'
import { formatInTimeZone  } from 'date-fns-tz'

export type MessageCategory = 'MORNING' | 'GOAL_NUDGE' | 'STREAK' | 'EVENING' | 'CELEBRATE' | 'WORKOUT'

function pickCategory(context: string, hour: number, streak: number): MessageCategory {
    if (context === "celebrate") {
        return 'CELEBRATE';
    }

    if (hour < 11 ) {
        return 'MORNING';
    }
    if (hour >= 20 ){
        return 'EVENING';
    }
    if (streak >= 2) {
    return 'STREAK';
}

    return 'GOAL_NUDGE';
}

// Verilen kategoriden rastgele bir mesaj seçer, {streak} ve {goalCount} yer tutucularını doldurur.
export async function pickMessageByCategory(
    category: MessageCategory,
    vars: { streak?: number; goalCount?: number } = {},
) {
    const messages = await prisma.message.findMany({
        where: { category, isActive: true },
    })
    if (messages.length === 0) return null

    const chosen = messages[Math.floor(Math.random() * messages.length)]

    const text = chosen.text
        .replaceAll('{streak}', String(vars.streak ?? 0))
        .replaceAll('{goalCount}', String(vars.goalCount ?? 0))

    return { id: chosen.id, text, category }
}

export async function pickNextMessage(device:{id:string; timezone:string ; userId: string;},context:string) {

    const streak = await calcStreak(device.userId)
    const hour = parseInt(formatInTimeZone(new Date(), device.timezone, 'H'))
    const category = pickCategory(context,hour,streak)

    const goalCount = await prisma.goal.count({
        where: { userId: device.userId, archivedAt: null }
    })

    const message = await pickMessageByCategory(category, { streak, goalCount })
    if (!message) throw new Error(`No active messages for category ${category}`)

    return message
}
