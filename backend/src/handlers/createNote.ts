import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, json, getUserId, requireMember } from "./_shared";
import { randomUUID } from "crypto";

const NOTES_TABLE = process.env.NOTES_TABLE!;

export async function handler(event: any) {
    try {
        const userId = getUserId(event);
        const boardId = event.pathParameters?.boardId;
        if (!boardId) return json(400, { message: "Missing boardId" });

        await requireMember(boardId, userId);

        const body = event.body ? JSON.parse(event.body) : {};
        const title = (body.title ?? "Untitled").toString();
        const content = (body.content ?? "").toString();

        const noteId = randomUUID();
        const now = new Date().toISOString();

        await ddb.send(new PutCommand({
            TableName: NOTES_TABLE,
            Item: {
                boardId,
                noteId,
                title,
                content,           // Markdown string
                createdAt: now,
                updatedAt: now,
                createdBy: userId,
            },
        }));

        return json(201, { boardId, noteId, title, createdAt: now, updatedAt: now });
    } catch (e: any) {
        console.error("createNote error:", e);
        return json(e?.statusCode ?? 500, { message: e?.message ?? "Unknown error" });
    }
}
