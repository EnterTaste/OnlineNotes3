import { UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, json, getUserId, requireMember } from "./_shared";

const NOTES_TABLE = process.env.NOTES_TABLE!;

export async function handler(event: any) {
    try {
        const userId = getUserId(event);
        const boardId = event.pathParameters?.boardId;
        const noteId = event.pathParameters?.noteId;
        if (!boardId || !noteId) return json(400, { message: "Missing boardId or noteId" });

        await requireMember(boardId, userId);

        const body = event.body ? JSON.parse(event.body) : {};
        const title = (body.title ?? "").toString();
        const content = (body.content ?? "").toString();
        const now = new Date().toISOString();

        await ddb.send(new UpdateCommand({
            TableName: NOTES_TABLE,
            Key: { boardId, noteId },
            UpdateExpression: "SET #t = :t, #c = :c, updatedAt = :u",
            ExpressionAttributeNames: { "#t": "title", "#c": "content" },
            ExpressionAttributeValues: { ":t": title, ":c": content, ":u": now },
        }));

        return json(200, { boardId, noteId, updatedAt: now });
    } catch (e: any) {
        console.error("updateNote error:", e);
        return json(e?.statusCode ?? 500, { message: e?.message ?? "Unknown error" });
    }
}
