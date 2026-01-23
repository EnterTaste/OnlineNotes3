import { Suspense } from "react";
import InviteClient from "./InviteClient";

export const dynamic = "force-dynamic";

export default function Page() {
    return (
        <Suspense
            fallback={
                <main className="container">
                    <div className="card">
                        <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>
                            Invite
                        </div>
                        <div className="muted">Lade…</div>
                    </div>
                </main>
            }
        >
            <InviteClient />
        </Suspense>
    );
}
