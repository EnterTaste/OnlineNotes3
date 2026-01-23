import { GetCommand, PutCommand, DeleteCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, json, getUserId, hashToken, safeEqualHex } from "./_shared";

const INVITES_TABLE = process.env.INVITES_TABLE!;
const MEMBERS_TABLE = process.env.MEMBERS_TABLE!;

function roleRank(role: string): number {
    switch (role) {
        case "owner": return 3;
        case "admin": return 2;
        case "member": return 1;
        default: return 0;
    }
}

export async function handler(event: any) {
    try {
        const userId = getUserId(event);
        const body = event.body ? JSON.parse(event.body) : {};
        const inviteId = (body.inviteId ?? "").toString();
        const token = (body.token ?? "").toString();

        if (!inviteId || !token) return json(400, { message: "Missing inviteId or token" });

        const inv = await ddb.send(new GetCommand({
            TableName: INVITES_TABLE,
            Key: { inviteId },
        }));

        if (!inv.Item) return json(404, { message: "Invite not found or expired" });

        const tokenHash = hashToken(token);
        const stored = inv.Item.tokenHash as string;

        if (!stored || !safeEqualHex(tokenHash, stored)) {
            return json(401, { message: "Invalid invite token" });
        }

        const boardId = inv.Item.boardId as string;
        const invitedRole = (inv.Item.invitedRole ?? "member") as string;

        // 1) Bestehende Membership prüfen
        const existing = await ddb.send(new GetCommand({
            TableName: MEMBERS_TABLE,
            Key: { boardId, userId },
        }));

        const existingRole = (existing.Item?.role ?? null) as string | null;

        // 2) Final Role bestimmen: niemals downgraden, nur upgraden
        const finalRole =
            existingRole && roleRank(existingRole) >= roleRank(invitedRole)
                ? existingRole
                : invitedRole;

        // 3) Nur schreiben, wenn neu oder Upgrade nötig
        if (!existingRole || finalRole !== existingRole) {
            await ddb.send(new PutCommand({
                TableName: MEMBERS_TABLE,
                Item: {
                    boardId,
                    userId,
                    role: finalRole,
                    joinedAt: existing.Item?.joinedAt ?? new Date().toISOString(),
                },
            }));
        }

        // 4) Invite einmalig machen: löschen (auch wenn Membership schon existiert)
        await ddb.send(new DeleteCommand({
            TableName: INVITES_TABLE,
            Key: { inviteId },
        }));

        return json(200, { accepted: true, boardId, role: finalRole });
    } catch (e: any) {
        console.error("acceptInvite error:", e);
        return json(e?.statusCode ?? 500, { message: e?.message ?? "Unknown error" });
    }
}
