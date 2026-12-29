import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { moveDiary } from '@/lib/diary'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { keepUserId, deleteUserId, deviceToken } = body

    if (!keepUserId || !deleteUserId || !deviceToken) {
      return NextResponse.json({ error: 'missing fields' }, { status: 400 })
    }

    const [deviceId] = deviceToken.split('.')
    const device = await prisma.device.findUnique({
      where: { id: deviceId },
      include: { user: true },
    })

    if (!device || device.user.id !== deleteUserId) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 403 })
    }

    await prisma.$transaction(async (tx) => {
      await tx.device.updateMany({
        where: { userId: deleteUserId },
        data: { userId: keepUserId },
      })
      await tx.goal.updateMany({
        where: { userId: deleteUserId },
        data: { userId: keepUserId },
      })
      await moveDiary(tx, deleteUserId, keepUserId)
      await tx.user.delete({
        where: { id: deleteUserId },
      })
    })

    return NextResponse.json({ ok: true })

  } catch (error) {
    console.error('Merge error:', error)
    return NextResponse.json({ error: 'server error' }, { status: 500 })
  }
}