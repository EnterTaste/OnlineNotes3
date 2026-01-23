"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { configureAmplify } from "../amplify-client";
import { fetchAuthSession } from "aws-amplify/auth";

export default function InviteClient() {
    const sp = useSearchParams();
    const router = useRouter();
    const apiUrl = process.env.NEXT_PUBLIC_API_URL!;

    const [status, setStatus] = useState("Verarbeite Einladung…");
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        configureAmplify();

        const inviteId = sp.get("inviteId");
        const token = sp.get("token");

        if (!inviteId || !token) {
            setStatus("Ungültiger Invite-Link.");
            return;
        }

        (async () => {
            try {
                const session = await fetchAuthSession({ forceRefresh: true });
                const idToken = session.tokens?.idToken?.toString();
                if (!idToken) {
                    setStatus("Bitte einloggen und den Invite-Link erneut öffnen.");
                    return;
                }

                const url = new URL("invites/accept", apiUrl).toString();
                const res = await fetch(url, {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${idToken}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ inviteId, token }),
                });

                const text = await res.text();
                if (!res.ok) throw new Error(`HTTP ${res.status}: ${text}`);

                const data = text ? JSON.parse(text) : {};
                setStatus("Beigetreten. Weiterleitung…");
                router.push(data?.boardId ? `/boards/${data.boardId}` : "/");
            } catch (e: any) {
                setError(e?.message ?? String(e));
                setStatus("Fehler beim Annehmen der Einladung.");
            }
        })();
    }, [sp, router, apiUrl]);

    return (
        <main className="container">
            <div className="card">
                <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>
                    Invite
                </div>
                <div className="muted">{status}</div>
                {error && <div style={{ marginTop: 10, color: "tomato" }}>{error}</div>}
            </div>
        </main>
    );
}
