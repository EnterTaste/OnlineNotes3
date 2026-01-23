import { Stack, StackProps, RemovalPolicy, CfnOutput } from "aws-cdk-lib";
import { Construct } from "constructs";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";

export interface DataStackProps extends StackProps {
    /**
     * Für Dev/MVP: true => Tabellen werden beim "cdk destroy" gelöscht
     * Für Prod: false => Tabellen bleiben erhalten
     */
    readonly isDev?: true;
}

export class DataStack extends Stack {
    public readonly boardsTable: dynamodb.Table;
    public readonly boardMembersTable: dynamodb.Table;
    public readonly notesTable: dynamodb.Table;
    public readonly invitesTable: dynamodb.Table;

    constructor(scope: Construct, id: string, props: DataStackProps = {}) {
        super(scope, id, props);

        const removalPolicy = props.isDev ? RemovalPolicy.DESTROY : RemovalPolicy.RETAIN;

        // 1) Boards
        this.boardsTable = new dynamodb.Table(this, "BoardsTable", {
            tableName: "Boards",
            partitionKey: { name: "boardId", type: dynamodb.AttributeType.STRING },
            billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
            removalPolicy,
        });

        // GSI: alle Boards eines Owners schnell finden
        this.boardsTable.addGlobalSecondaryIndex({
            indexName: "byOwner",
            partitionKey: { name: "ownerUserId", type: dynamodb.AttributeType.STRING },
            sortKey: { name: "createdAt", type: dynamodb.AttributeType.STRING },
            projectionType: dynamodb.ProjectionType.ALL,
        });

        // 2) BoardMembers (Membership / Rollen)
        this.boardMembersTable = new dynamodb.Table(this, "BoardMembersTable", {
            tableName: "BoardMembers",
            partitionKey: { name: "boardId", type: dynamodb.AttributeType.STRING },
            sortKey: { name: "userId", type: dynamodb.AttributeType.STRING },
            billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
            removalPolicy,
        });

        // GSI: alle Boards eines Users finden (z.B. "meine Boards")
        this.boardMembersTable.addGlobalSecondaryIndex({
            indexName: "byUser",
            partitionKey: { name: "userId", type: dynamodb.AttributeType.STRING },
            sortKey: { name: "boardId", type: dynamodb.AttributeType.STRING },
            projectionType: dynamodb.ProjectionType.ALL,
        });

        // 3) Notes
        this.notesTable = new dynamodb.Table(this, "NotesTable", {
            tableName: "Notes",
            partitionKey: { name: "boardId", type: dynamodb.AttributeType.STRING },
            sortKey: { name: "noteId", type: dynamodb.AttributeType.STRING },
            billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
            removalPolicy,
        });

        // 4) Invites (optional fürs MVP, aber vorbereitet)
        this.invitesTable = new dynamodb.Table(this, "InvitesTable", {
            tableName: "Invites",
            partitionKey: { name: "inviteId", type: dynamodb.AttributeType.STRING },
            billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
            // DynamoDB TTL: Attributname "expiresAt" (Unix timestamp in Sekunden)
            timeToLiveAttribute: "expiresAt",
            removalPolicy,
        });

        // Outputs (damit du die Namen leicht findest)
        new CfnOutput(this, "BoardsTableName", { value: this.boardsTable.tableName });
        new CfnOutput(this, "BoardMembersTableName", { value: this.boardMembersTable.tableName });
        new CfnOutput(this, "NotesTableName", { value: this.notesTable.tableName });
        new CfnOutput(this, "InvitesTableName", { value: this.invitesTable.tableName });
    }
}
