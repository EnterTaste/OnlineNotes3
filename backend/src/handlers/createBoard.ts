import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, json, getUserId } from "./_shared";
import { randomUUID } from "crypto";

const BOARDS_TABLE = process.env.BOARDS_TABLE!;
const MEMBERS_TABLE = process.env.MEMBERS_TABLE!;

export async function handler(event: any) {
    try {
        const userId = getUserId(event);
        const body = event.body ? JSON.parse(event.body) : {};
        const title = (body.title ?? "Untitled").toString();

        const boardId = randomUUID();
        const createdAt = new Date().toISOString();

        await ddb.send(new PutCommand({
            TableName: BOARDS_TABLE,
            Item: { boardId, ownerUserId: userId, title, createdAt },
        }));

        // Owner wird automatisch Member
        await ddb.send(new PutCommand({
            TableName: MEMBERS_TABLE,
            Item: { boardId, userId, role: "owner", joinedAt: createdAt },
        }));

        return json(201, { boardId, title, createdAt });
    } catch (e: any) {
        return json(500, { message: e?.message ?? "Unknown error" });
    }
}
