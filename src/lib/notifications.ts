"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";

export async function markAllNotificationsRead() {
  const user = await requireUser();
  await prisma.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
  refresh();
}

export async function markNotificationRead(id: string) {
  const user = await requireUser();
  if (typeof id !== "string") return;
  await prisma.notification.updateMany({ where: { id, userId: user.id, readAt: null }, data: { readAt: new Date() } });
  refresh();
}
