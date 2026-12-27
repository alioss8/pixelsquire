import { calcStreak } from "./streak";
import { prisma } from './db'
import { formatInTimeZone  } from 'date-fns-tz'
import { pickFresh, recentLimit } from './message-rules'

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

const SHOWN = 'MESSAGE_SHOWN'

// Bu kullanıcıya bu türden son gösterilen sözler, yeniden eskiye.
async function recentlyShown(userId: string, category: MessageCategory, poolSize: number) {
    const events = await prisma.event.findMany({
        where: { type: SHOWN, device: { userId }, meta: { path: ['category'], equals: category } },
        orderBy: { createdAt: 'desc' },
        take: recentLimit(poolSize),
        select: { meta: true },
    })
    return events.map((e) => (e.meta as { messageId: string }).messageId)
}

async function rememberShown(userId: string, category: MessageCategory, messageId: string) {
    // OAuth ile gelen masaüstü pet'in cihazı yok; kullanıcının herhangi bir cihazına yazarız,
    // çünkü okurken cihaza değil kullanıcıya bakıyoruz.
    const device = await prisma.device.findFirst({ where: { userId }, select: { id: true } })
    if (!device) return
    await prisma.event.create({ data: { deviceId: device.id, type: SHOWN, meta: { category, messageId } } })
}

// Verilen kategoriden bir mesaj seçer, {streak} ve {goalCount} yer tutucularını doldurur.
// Son gösterilenler atlanır, yoksa aynı sözler üst üste geliyordu.
export async function pickMessageByCategory(
    userId: string,
    category: MessageCategory,
    vars: { streak?: number; goalCount?: number } = {},
) {
    const messages = await prisma.message.findMany({
        where: { category, isActive: true },
    })
    const chosen = pickFresh(messages, await recentlyShown(userId, category, messages.length))
    if (!chosen) return null
    await rememberShown(userId, category, chosen.id)

    const text = chosen.text
        .replaceAll('{streak}', String(vars.streak ?? 0))
        .replaceAll('{goalCount}', String(vars.goalCount ?? 0))

    return { id: chosen.id, text, category }
}

export async function pickNextMessage(device:{ timezone:string ; userId: string;},context:string) {

    const streak = await calcStreak(device.userId)
    const hour = parseInt(formatInTimeZone(new Date(), device.timezone, 'H'))
    const category = pickCategory(context,hour,streak)

    const goalCount = await prisma.goal.count({
        where: { userId: device.userId, archivedAt: null }
    })

    const message = await pickMessageByCategory(device.userId, category, { streak, goalCount })
    if (!message) throw new Error(`No active messages for category ${category}`)

    return message
}
