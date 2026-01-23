import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { GetCommand } from "@aws-sdk/lib-dynamodb";
import { createHash, randomBytes, timingSafeEqual } from "crypto";

export const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const ORIGIN = process.env.CORS_ORIGIN ?? "http://localhost:3000";
const MEMBERS_TABLE = process.env.MEMBERS_TABLE!;

export function json(statusCode: number, body: any) {
    return {
        statusCode,
        headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": ORIGIN,
            "Access-Control-Allow-Headers": "Authorization,Content-Type",
            "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
        },
        body: JSON.stringify(body),
    };
}

export function getUserId(event: any): string {
    // REST API (v1) mit Cognito Authorizer:
    const claims = event?.requestContext?.authorizer?.claims;
    const sub = claims?.sub;
    if (!sub) throw new Error("Missing user sub in authorizer claims");
    return sub;
}

export async function requireMember(boardId: string, userId: string) {
    const res = await ddb.send(new GetCommand({
        TableName: MEMBERS_TABLE,
        Key: { boardId, userId },
    }));

    if (!res.Item) {
        const err: any = new Error("Not a member of this board");
        err.statusCode = 403;
        throw err;
    }
}

export function newInviteToken(): string {
    // URL-safe Token (ohne Sonderzeichen)
    return randomBytes(24).toString("base64url"); // Node 20
}

export function hashToken(token: string): string {
    return createHash("sha256").update(token, "utf8").digest("hex");
}

export function safeEqualHex(a: string, b: string): boolean {
    // verhindert Timing Attacks (kleiner Bonus)
    const ba = Buffer.from(a, "hex");
    const bb = Buffer.from(b, "hex");
    if (ba.length !== bb.length) return false;
    return timingSafeEqual(ba, bb);
}