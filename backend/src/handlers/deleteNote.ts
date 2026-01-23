import { DeleteCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, json, getUserId, requireMember } from "./_shared";

const NOTES_TABLE = process.env.NOTES_TABLE!;

export async function handler(event: any) {
    try {
        const userId = getUserId(event);
        const boardId = event.pathParameters?.boardId;
        const noteId = event.pathParameters?.noteId;
        if (!boardId || !noteId) return json(400, { message: "Missing boardId or noteId" });

        await requireMember(boardId, userId);

        await ddb.send(new DeleteCommand({
            TableName: NOTES_TABLE,
            Key: { boardId, noteId },
        }));

        return json(200, { deleted: true });
    } catch (e: any) {
        console.error("deleteNote error:", e);
        return json(e?.statusCode ?? 500, { message: e?.message ?? "Unknown error" });
    }
}
