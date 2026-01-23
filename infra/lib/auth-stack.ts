import { Stack, StackProps, CfnOutput, Duration } from "aws-cdk-lib";
import { Construct } from "constructs";
import * as cognito from "aws-cdk-lib/aws-cognito";



export interface AuthStackProps extends StackProps {
    // Next.js local dev läuft standardmäßig auf 3000
    readonly callbackUrls: string[];
    readonly logoutUrls: string[];
    // damit Domainprefix eindeutig ist
    readonly domainPrefix: string;
}

export class AuthStack extends Stack {
    public readonly userPool: cognito.UserPool;
    public readonly userPoolClient: cognito.UserPoolClient;
    public readonly cognitoDomainUrl: string;

    constructor(scope: Construct, id: string, props: AuthStackProps) {
        super(scope, id, props);

        this.userPool = new cognito.UserPool(this, "UserPool", {
            selfSignUpEnabled: true,
            signInAliases: { email: true },
            autoVerify: { email: true },
            passwordPolicy: {
                minLength: 12,
                requireLowercase: true,
                requireUppercase: true,
                requireDigits: true,
                requireSymbols: true,
                tempPasswordValidity: Duration.days(7),
            },
            accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
            standardAttributes: {
                email: { required: true, mutable: true },
                preferredUsername: { required: true, mutable: true },
            },
        });

        this.userPoolClient = new cognito.UserPoolClient(this, "UserPoolClient", {
            userPool: this.userPool,
            authFlows: {
                userSrp: true,
            },
            generateSecret: false, // wichtig für Browser/SPA
            supportedIdentityProviders: [
                cognito.UserPoolClientIdentityProvider.COGNITO,
            ],
            oAuth: {
                flows: {
                    authorizationCodeGrant: true,
                },
                scopes: [
                    cognito.OAuthScope.OPENID,
                    cognito.OAuthScope.EMAIL,
                    cognito.OAuthScope.PROFILE,
                    cognito.OAuthScope.COGNITO_ADMIN, // <-- WICHTIG
                ],
                callbackUrls: props.callbackUrls,
                logoutUrls: props.logoutUrls,
            },

        });

        const domain = this.userPool.addDomain("UserPoolDomain", {
            cognitoDomain: { domainPrefix: props.domainPrefix },
        });

        // Cognito Hosted UI Domain URL
        this.cognitoDomainUrl = `https://${props.domainPrefix}.auth.${this.region}.amazoncognito.com`;

        new CfnOutput(this, "UserPoolId", { value: this.userPool.userPoolId });
        new CfnOutput(this, "UserPoolClientId", { value: this.userPoolClient.userPoolClientId });
        new CfnOutput(this, "CognitoDomainUrl", { value: this.cognitoDomainUrl });
        new CfnOutput(this, "Region", { value: this.region });
    }
}
