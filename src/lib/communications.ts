import { z } from "zod";
import {
  assertInstitutionContext,
  assertInstitutionPermission,
  hasInstitutionPermission,
  type InstitutionContext
} from "./authorization";
import { prisma } from "./prisma";

const draftSchema = z.object({
  recipientId: z.string().min(1),
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(4000)
});

export class CommunicationValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CommunicationValidationError";
  }
}

export async function listCommunicationRecipients(context: InstitutionContext) {
  assertInstitutionPermission(context, "communications:draft");
  return prisma.membership.findMany({
    where: { institutionId: context.institutionId },
    orderBy: [{ user: { name: "asc" } }, { userId: "asc" }],
    select: {
      userId: true,
      role: true,
      user: { select: { name: true, email: true } }
    },
    take: 500
  });
}

/** Keep non-senders limited to drafts they created. */
export function buildMessageDraftScope(context: InstitutionContext) {
  return {
    institutionId: context.institutionId,
    ...(hasInstitutionPermission(context.role, "communications:send")
      ? {}
      : { createdById: context.userId })
  };
}

export async function listMessageDrafts(context: InstitutionContext) {
  assertInstitutionPermission(context, "communications:draft");
  return prisma.messageDraft.findMany({
    where: buildMessageDraftScope(context),
    orderBy: [{ createdAt: "desc" }],
    take: 100,
    select: {
      id: true,
      recipientId: true,
      title: true,
      body: true,
      status: true,
      createdAt: true,
      sentAt: true
    }
  });
}

export async function createMessageDraft(context: InstitutionContext, input: unknown) {
  assertInstitutionPermission(context, "communications:draft");
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) {
    throw new CommunicationValidationError(parsed.error.issues[0]?.message ?? "Invalid message draft.");
  }
  const recipient = await prisma.membership.findFirst({
    where: { institutionId: context.institutionId, userId: parsed.data.recipientId },
    select: { userId: true }
  });
  if (!recipient) throw new CommunicationValidationError("The recipient is not a member of this institution.");

  return prisma.$transaction(async (tx) => {
    const draft = await tx.messageDraft.create({
      data: {
        institutionId: context.institutionId,
        createdById: context.userId,
        recipientId: recipient.userId,
        title: parsed.data.title,
        body: parsed.data.body
      }
    });
    await tx.auditEvent.create({
      data: {
        institutionId: context.institutionId,
        actorUserId: context.userId,
        action: "communication.draft_created",
        entityType: "MessageDraft",
        entityId: draft.id,
        metadata: { recipientId: draft.recipientId }
      }
    });
    return draft;
  });
}

/**
 * Sends only into MIRFAD's own notification center. No email, SMS, WhatsApp,
 * push, or other external provider is called by this operation.
 */
export async function sendInternalMessage(
  context: InstitutionContext,
  draftId: string,
  confirm: unknown
) {
  assertInstitutionPermission(context, "communications:send");
  if (confirm !== true) throw new CommunicationValidationError("Explicit confirmation is required to send.");
  return prisma.$transaction(async (tx) => {
    const draft = await tx.messageDraft.findFirst({
      where: {
        id: draftId,
        institutionId: context.institutionId,
        status: "DRAFT"
      }
    });
    if (!draft) throw new CommunicationValidationError("The message draft is unavailable or already sent.");
    const recipient = await tx.membership.findFirst({
      where: { institutionId: context.institutionId, userId: draft.recipientId },
      select: { userId: true }
    });
    if (!recipient) throw new CommunicationValidationError("The recipient is no longer in this institution.");

    const sentAt = new Date();
    await tx.notification.create({
      data: {
        institutionId: context.institutionId,
        recipientId: recipient.userId,
        draftId: draft.id,
        title: draft.title,
        body: draft.body
      }
    });
    const result = await tx.messageDraft.updateMany({
      where: { id: draft.id, status: "DRAFT" },
      data: { status: "SENT", sentAt }
    });
    if (result.count !== 1) throw new CommunicationValidationError("This draft was already sent.");

    await tx.auditEvent.create({
      data: {
        institutionId: context.institutionId,
        actorUserId: context.userId,
        action: "communication.internal_notification_sent",
        entityType: "MessageDraft",
        entityId: draft.id,
        metadata: { recipientId: recipient.userId, channel: "IN_APP" }
      }
    });
    return { sent: true, sentAt: sentAt.toISOString(), channel: "IN_APP" as const };
  }, { isolationLevel: "Serializable" });
}

export async function listNotifications(context: InstitutionContext) {
  assertInstitutionContext(context);
  const notifications = await prisma.notification.findMany({
    where: {
      institutionId: context.institutionId,
      recipientId: context.userId
    },
    orderBy: [{ createdAt: "desc" }],
    take: 100,
    select: { id: true, title: true, body: true, readAt: true, createdAt: true }
  });
  return {
    unreadCount: notifications.filter((item) => item.readAt === null).length,
    notifications
  };
}

export async function markNotificationRead(
  context: InstitutionContext,
  notificationId: string
) {
  assertInstitutionContext(context);
  const result = await prisma.notification.updateMany({
    where: {
      id: notificationId,
      institutionId: context.institutionId,
      recipientId: context.userId,
      readAt: null
    },
    data: { readAt: new Date() }
  });
  return { updated: result.count === 1 };
}
