import { Amplify } from "aws-amplify";

export function configureAmplify() {
    Amplify.configure({
        Auth: {
            Cognito: {
                userPoolId: process.env.NEXT_PUBLIC_USER_POOL_ID!,
                userPoolClientId: process.env.NEXT_PUBLIC_USER_POOL_CLIENT_ID!,
                loginWith: {
                    oauth: {
                        domain: process.env.NEXT_PUBLIC_COGNITO_DOMAIN!, // nur domain, ohne https://
                        scopes: ["openid", "email", "profile", "aws.cognito.signin.user.admin"],
                        redirectSignIn: [process.env.NEXT_PUBLIC_REDIRECT_SIGNIN!],
                        redirectSignOut: [process.env.NEXT_PUBLIC_REDIRECT_SIGNOUT!],
                        responseType: "code",
                    },
                },
            },
        },
    });
}
