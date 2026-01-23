import {
    BatchWriteCommand,
    DeleteCommand,
    GetCommand,
    QueryCommand,
} from "@aws-sdk/lib-dynamodb";
import { ddb, json, getUserId } from "./_shared";

const BOARDS_TABLE = process.env.BOARDS_TABLE!;
const MEMBERS_TABLE = process.env.MEMBERS_TABLE!;
const NOTES_TABLE = process.env.NOTES_TABLE!;

async function batchDelete(tableName: string, keys: Array<Record<string, any>>) {
    for (let i = 0; i < keys.length; i += 25) {
        let req: any = {
            RequestItems: {
                [tableName]: keys.slice(i, i + 25).map((Key) => ({ DeleteRequest: { Key } })),
            },
        };

        for (let attempt = 0; attempt < 5; attempt++) {
            const res = await ddb.send(new BatchWriteCommand(req));
            const unprocessed = res.UnprocessedItems?.[tableName] ?? [];
            if (unprocessed.length === 0) break;

            req = { RequestItems: { [tableName]: unprocessed } };
            await new Promise((r) => setTimeout(r, 100 * (attempt + 1)));
        }
    }
}

async function queryAllKeys(params: any): Promise<any[]> {
    const items: any[] = [];
    let lastKey: any | undefined = undefined;

    do {
        const res = await ddb.send(
            new QueryCommand({
                ...params,
                ExclusiveStartKey: lastKey,
            })
        );
        if (res.Items) items.push(...res.Items);
        lastKey = res.LastEvaluatedKey;
    } while (lastKey);

    return items;
}

export async function handler(event: any) {
    try {
        const userId = getUserId(event);
        const boardId = event.pathParameters?.boardId;
        if (!boardId) return json(400, { message: "Missing boardId" });

        // nur owner darf löschen
        const mem = await ddb.send(
            new GetCommand({ TableName: MEMBERS_TABLE, Key: { boardId, userId } })
        );
        if (mem.Item?.role !== "owner") {
            return json(403, { message: "Only owner can delete board" });
        }

        // 1) Notes: alle Seiten holen und löschen
        const notes = await queryAllKeys({
            TableName: NOTES_TABLE,
            KeyConditionExpression: "boardId = :b",
            ExpressionAttributeValues: { ":b": boardId },
            ProjectionExpression: "boardId, noteId",
        });

        await batchDelete(
            NOTES_TABLE,
            notes.map((n: any) => ({ boardId: n.boardId, noteId: n.noteId }))
        );

        // 2) Members: alle Seiten holen und löschen
        const members = await queryAllKeys({
            TableName: MEMBERS_TABLE,
            KeyConditionExpression: "boardId = :b",
            ExpressionAttributeValues: { ":b": boardId },
            ProjectionExpression: "boardId, userId",
        });

        await batchDelete(
            MEMBERS_TABLE,
            members.map((m: any) => ({ boardId: m.boardId, userId: m.userId }))
        );

        // 3) Board selbst löschen
        await ddb.send(
            new DeleteCommand({
                TableName: BOARDS_TABLE,
                Key: { boardId },
            })
        );

        return json(200, { deleted: true, boardId });
    } catch (e: any) {
        console.error("deleteBoard error:", e);
        return json(500, { message: e?.message ?? "Unknown error" });
    }
}
