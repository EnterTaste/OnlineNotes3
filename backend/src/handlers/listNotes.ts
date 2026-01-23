import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, json, getUserId, requireMember } from "./_shared";

const NOTES_TABLE = process.env.NOTES_TABLE!;

export async function handler(event: any) {
    try {
        const userId = getUserId(event);
        const boardId = event.pathParameters?.boardId;
        if (!boardId) return json(400, { message: "Missing boardId" });

        await requireMember(boardId, userId);

        const res = await ddb.send(new QueryCommand({
            TableName: NOTES_TABLE,
            KeyConditionExpression: "boardId = :b",
            ExpressionAttributeValues: { ":b": boardId },
            // optional: nur Metadaten laden, Content später separat (für MVP erstmal alles)
        }));

        const notes = (res.Items ?? []).sort((a: any, b: any) =>
            String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? ""))
        );

        return json(200, { notes });
    } catch (e: any) {
        console.error("listNotes error:", e);
        return json(e?.statusCode ?? 500, { message: e?.message ?? "Unknown error" });
    }
}
