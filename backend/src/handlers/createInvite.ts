import { PutCommand, GetCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, json, getUserId, requireMember, newInviteToken, hashToken } from "./_shared";
import { randomUUID } from "crypto";

const INVITES_TABLE = process.env.INVITES_TABLE!;
const MEMBERS_TABLE = process.env.MEMBERS_TABLE!;

export async function handler(event: any) {
    try {
        const userId = getUserId(event);
        const boardId = event.pathParameters?.boardId;
        if (!boardId) return json(400, { message: "Missing boardId" });

        // muss Mitglied sein (für MVP reicht das)
        await requireMember(boardId, userId);

        // optional: nur owner/admin darf einladen
        const mem = await ddb.send(new GetCommand({
            TableName: MEMBERS_TABLE,
            Key: { boardId, userId },
        }));
        const role = mem.Item?.role ?? "member";
        if (role !== "owner" && role !== "admin") {
            return json(403, { message: "Only owner/admin can invite" });
        }

        const body = event.body ? JSON.parse(event.body) : {};
        const invitedRole = (body.role ?? "member").toString(); // member/admin etc.

        const inviteId = randomUUID();
        const token = newInviteToken();
        const tokenHash = hashToken(token);

        const now = new Date().toISOString();
        const expiresInDays = 7;
        const ttl = Math.floor(Date.now() / 1000) + expiresInDays * 24 * 60 * 60;

        await ddb.send(new PutCommand({
            TableName: INVITES_TABLE,
            Item: {
                inviteId,
                boardId,
                tokenHash,
                invitedRole,
                createdBy: userId,
                createdAt: now,
                ttl, // DynamoDB TTL (wenn im Table aktiviert)
            },
            // verhindert Überschreiben falls UUID-Kollision (sehr unwahrscheinlich)
            ConditionExpression: "attribute_not_exists(inviteId)",
        }));

        // Frontend baut daraus den Link; du kannst hier auch gleich link zurückgeben:
        return json(201, { inviteId, token, invitedRole, expiresInDays });
    } catch (e: any) {
        console.error("createInvite error:", e);
        return json(e?.statusCode ?? 500, { message: e?.message ?? "Unknown error" });
    }
}
