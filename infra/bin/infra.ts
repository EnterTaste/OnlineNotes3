#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { DataStack } from "../lib/data-stack";
import { AuthStack } from "../lib/auth-stack";
import { ApiStack } from "../lib/api-stack";

const app = new cdk.App();

const data = new DataStack(app, "DataStack", {
    env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION },
    isDev: true,
});

const auth = new AuthStack(app, "AuthStack", {
    env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION },
    domainPrefix: `notes-${process.env.CDK_DEFAULT_ACCOUNT}-dev`.toLowerCase(),
    callbackUrls: ["http://localhost:3000/"],
    logoutUrls: ["http://localhost:3000/"],
});

new ApiStack(app, "ApiStack", {
    env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION },
    userPool: auth.userPool,
    boardsTable: data.boardsTable,
    boardMembersTable: data.boardMembersTable,
    notesTable: data.notesTable,
    invitesTable: data.invitesTable,
});
