import { QueryCommand, BatchGetCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, json, getUserId } from "./_shared";

const BOARDS_TABLE = process.env.BOARDS_TABLE!;
const MEMBERS_TABLE = process.env.MEMBERS_TABLE!;
const MEMBERS_BY_USER_INDEX = process.env.MEMBERS_BY_USER_INDEX!;

export async function handler(event: any) {
    try {
        const userId = getUserId(event);

        const memberships = await ddb.send(new QueryCommand({
            TableName: MEMBERS_TABLE,
            IndexName: MEMBERS_BY_USER_INDEX,
            KeyConditionExpression: "userId = :u",
            ExpressionAttributeValues: { ":u": userId },
            ProjectionExpression: "boardId, #r",
            ExpressionAttributeNames: { "#r": "role" },
        }));


        const boardIds = (memberships.Items ?? []).map(i => i.boardId).filter(Boolean);
        if (boardIds.length === 0) return json(200, { boards: [] });

        const batch = await ddb.send(new BatchGetCommand({
            RequestItems: {
                [BOARDS_TABLE]: {
                    Keys: boardIds.map(boardId => ({ boardId })),
                }
            }
        }));

        const boards = batch.Responses?.[BOARDS_TABLE] ?? [];
        return json(200, { boards });
    } catch (e: any) {
        return json(500, { message: e?.message ?? "Unknown error" });
    }
}
