import { Stack, StackProps, CfnOutput, Duration } from "aws-cdk-lib";
import { Construct } from "constructs";
import * as apigw from "aws-cdk-lib/aws-apigateway";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as lambda from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import * as path from "path";

export interface ApiStackProps extends StackProps {
    readonly userPool: cognito.UserPool;
    readonly boardsTable: dynamodb.Table;
    readonly boardMembersTable: dynamodb.Table;
    readonly notesTable: dynamodb.Table;
    readonly invitesTable: dynamodb.Table;
}

export class ApiStack extends Stack {
    public readonly api: apigw.RestApi;

    constructor(scope: Construct, id: string, props: ApiStackProps) {
        super(scope, id, props);

        const authorizer = new apigw.CognitoUserPoolsAuthorizer(this, "Authorizer", {
            cognitoUserPools: [props.userPool],
        });

        this.api = new apigw.RestApi(this, "NotesApi", {
            restApiName: "notes-api",
        });

        const lambdaEnv = {
            BOARDS_TABLE: props.boardsTable.tableName,
            MEMBERS_TABLE: props.boardMembersTable.tableName,
            NOTES_TABLE: props.notesTable.tableName,
            INVITES_TABLE: props.invitesTable.tableName,
            CORS_ORIGIN: "http://localhost:3000",
            MEMBERS_BY_USER_INDEX: "byUser",
        };

        const createBoardFn  = this.mkFn("CreateBoardFn",  "backend/src/handlers/createBoard.ts",  lambdaEnv);
        const listBoardsFn   = this.mkFn("ListBoardsFn",   "backend/src/handlers/listBoards.ts",   lambdaEnv);
        const createInviteFn = this.mkFn("CreateInviteFn", "backend/src/handlers/createInvite.ts", lambdaEnv);
        const acceptInviteFn = this.mkFn("AcceptInviteFn", "backend/src/handlers/acceptInvite.ts", lambdaEnv);
        const listNotesFn   = this.mkFn("ListNotesFn",   "backend/src/handlers/listNotes.ts",   lambdaEnv);
        const createNoteFn  = this.mkFn("CreateNoteFn",  "backend/src/handlers/createNote.ts",  lambdaEnv);
        const updateNoteFn  = this.mkFn("UpdateNoteFn",  "backend/src/handlers/updateNote.ts",  lambdaEnv);
        const deleteNoteFn  = this.mkFn("DeleteNoteFn",  "backend/src/handlers/deleteNote.ts",  lambdaEnv);
        const deleteBoardFn = this.mkFn("DeleteBoardFn", "backend/src/handlers/deleteBoard.ts", lambdaEnv);



        // Rechte auf DynamoDB
        props.boardsTable.grantReadWriteData(createBoardFn);
        props.boardMembersTable.grantReadWriteData(createBoardFn);

        props.boardMembersTable.grantReadData(listBoardsFn);
        props.boardsTable.grantReadData(listBoardsFn);

        props.invitesTable.grantReadWriteData(createInviteFn);
        props.invitesTable.grantReadWriteData(acceptInviteFn);

        props.boardMembersTable.grantReadData(createInviteFn);
        props.boardMembersTable.grantReadWriteData(acceptInviteFn);

        props.notesTable.grantReadData(listNotesFn);
        props.boardMembersTable.grantReadData(listNotesFn);

        props.notesTable.grantReadWriteData(createNoteFn);
        props.boardMembersTable.grantReadData(createNoteFn);

        props.notesTable.grantReadWriteData(updateNoteFn);
        props.boardMembersTable.grantReadData(updateNoteFn);

        props.notesTable.grantReadWriteData(deleteNoteFn);
        props.boardMembersTable.grantReadData(deleteNoteFn);

        props.boardsTable.grantWriteData(deleteBoardFn);
        props.boardMembersTable.grantReadWriteData(deleteBoardFn);
        props.notesTable.grantReadWriteData(deleteBoardFn);


        // Routes
        const cors = {
            allowOrigins: apigw.Cors.ALL_ORIGINS,
            allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
            allowHeaders: ["Authorization", "Content-Type"],
        };



// Routes
        const boards = this.api.root.addResource("boards");
        boards.addCorsPreflight(cors);


        boards.addMethod("POST", new apigw.LambdaIntegration(createBoardFn), {
            authorizationType: apigw.AuthorizationType.COGNITO,
            authorizer,
        });

        boards.addMethod("GET", new apigw.LambdaIntegration(listBoardsFn), {
            authorizationType: apigw.AuthorizationType.COGNITO,
            authorizer,
        });

// POST /boards/{boardId}/invites
        const boardId = boards.addResource("{boardId}");
        const invites = boardId.addResource("invites");
        invites.addCorsPreflight(cors);
        boardId.addCorsPreflight(cors);

        boardId.addMethod("DELETE", new apigw.LambdaIntegration(deleteBoardFn), {
            authorizationType: apigw.AuthorizationType.COGNITO,
            authorizer,
        });

        invites.addMethod("POST", new apigw.LambdaIntegration(createInviteFn), {
            authorizationType: apigw.AuthorizationType.COGNITO,
            authorizer,
        });

        // /boards/{boardId}/notes
        const notes = boardId.addResource("notes");
        notes.addCorsPreflight(cors);

        notes.addMethod("GET", new apigw.LambdaIntegration(listNotesFn), {
            authorizationType: apigw.AuthorizationType.COGNITO,
            authorizer,
        });

        notes.addMethod("POST", new apigw.LambdaIntegration(createNoteFn), {
            authorizationType: apigw.AuthorizationType.COGNITO,
            authorizer,
        });

// /boards/{boardId}/notes/{noteId}
        const noteId = notes.addResource("{noteId}");
        noteId.addCorsPreflight(cors);

        noteId.addMethod("PUT", new apigw.LambdaIntegration(updateNoteFn), {
            authorizationType: apigw.AuthorizationType.COGNITO,
            authorizer,
        });

        noteId.addMethod("DELETE", new apigw.LambdaIntegration(deleteNoteFn), {
            authorizationType: apigw.AuthorizationType.COGNITO,
            authorizer,
        });


// POST /invites/accept
        const invitesRoot = this.api.root.addResource("invites");
        const accept = invitesRoot.addResource("accept");
        accept.addCorsPreflight(cors);

        accept.addMethod("POST", new apigw.LambdaIntegration(acceptInviteFn), {
            authorizationType: apigw.AuthorizationType.COGNITO,
            authorizer,
        });

        new CfnOutput(this, "ApiUrl", { value: this.api.url });


    }



    private mkFn(id: string, entryRelFromRepoRoot: string, env: Record<string, string>): NodejsFunction {
        const repoRoot = path.resolve(__dirname, "..", ".."); // von infra/lib -> infra -> Repo-Root

        return new NodejsFunction(this, id, {
            runtime: lambda.Runtime.NODEJS_20_X,
            entry: path.join(repoRoot, entryRelFromRepoRoot),
            handler: "handler",
            timeout: Duration.seconds(10),
            environment: env,
            bundling: {
                minify: false,
                sourceMap: true,
            },
        });
    }

}
