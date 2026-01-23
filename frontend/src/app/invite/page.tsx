"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { configureAmplify } from "../amplify-client";
import { fetchAuthSession, getCurrentUser, signInWithRedirect } from "aws-amplify/auth";

export default function InvitePage() {
    const sp = useSearchParams();
    const router = useRouter();
    const apiUrl = process.env.NEXT_PUBLIC_API_URL!;

    const [status, setStatus] = useState<string>("Initialisiere...");

    const inviteId = sp.get("inviteId");
    const token = sp.get("token");

    useEffect(() => {
        configureAmplify();
        (async () => {
            if (!inviteId || !token) {
                setStatus("Fehlender inviteId oder token in der URL.");
                return;
            }

            // sicherstellen, dass der User eingeloggt ist
            try {
                await fetchAuthSession({ forceRefresh: true });
                await getCurrentUser();
            } catch {
                setStatus("Bitte einloggen, um die Einladung anzunehmen...");
                await signInWithRedirect();
                return;
            }

            try {
                setStatus("Nehme Einladung an...");

                const session = await fetchAuthSession({ forceRefresh: true });
                const jwt = session.tokens?.idToken?.toString();
                if (!jwt) throw new Error("No idToken");

                const url = new URL("invites/accept", apiUrl).toString();
                const res = await fetch(url, {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${jwt}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ inviteId, token }),
                });

                const text = await res.text();
                if (!res.ok) throw new Error(`HTTP ${res.status}: ${text}`);

                const data = JSON.parse(text);
                setStatus("Erfolg! Weiterleitung...");
                router.push(`/boards/${data.boardId}`);
            } catch (e: any) {
                setStatus("Fehler: " + (e?.message ?? String(e)));
            }
        })();
    }, [inviteId, token, apiUrl, router]);

    return (
        <main style={{ padding: 24, fontFamily: "system-ui" }}>
            <h1>Einladung</h1>
            <p>{status}</p>
        </main>
    );
}
