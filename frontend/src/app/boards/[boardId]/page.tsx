"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { configureAmplify } from "../../amplify-client";
import { fetchAuthSession } from "aws-amplify/auth";

type Note = {
    boardId: string;
    noteId: string;
    title: string;
    content: string;
    updatedAt?: string;
};

export default function BoardPage() {
    const params = useParams<{ boardId: string }>();
    const boardId = params.boardId;
    const apiUrl = process.env.NEXT_PUBLIC_API_URL!;

    const [boardTitle, setBoardTitle] = useState<string>("Board");
    const [inviteLink, setInviteLink] = useState<string | null>(null);

    const [notes, setNotes] = useState<Note[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    const [dirty, setDirty] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);

    const selected = useMemo(
        () => notes.find((n) => n.noteId === selectedId) ?? null,
        [notes, selectedId]
    );

    useEffect(() => {
        configureAmplify();
        if (!boardId) return;

        (async () => {
            try {
                await loadBoardTitle(boardId);
                await loadNotes(boardId);
            } catch (e: any) {
                console.error(e);
            }
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [boardId]);

    async function getToken() {
        const session = await fetchAuthSession({ forceRefresh: true });
        const token = session.tokens?.idToken?.toString();
        if (!token) throw new Error("No idToken");
        return token;
    }

    async function loadBoardTitle(bId: string) {
        const token = await getToken();
        const url = new URL("boards", apiUrl).toString();

        const res = await fetch(url, {
            headers: { Authorization: `Bearer ${token}` },
        });

        const text = await res.text();
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${text}`);

        const data = text ? JSON.parse(text) : {};
        const boards = (data.boards ?? []) as any[];
        const found = boards.find((b) => b.boardId === bId);

        setBoardTitle(found?.title ?? "Board");
    }

    async function loadNotes(bId: string) {
        const token = await getToken();
        const url = new URL(`boards/${encodeURIComponent(bId)}/notes`, apiUrl).toString();

        const res = await fetch(url, {
            headers: { Authorization: `Bearer ${token}` },
        });

        const text = await res.text();
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${text}`);

        const data = text ? JSON.parse(text) : {};
        const list = (data.notes ?? []) as Note[];
        setNotes(list);

        if (!selectedId && list.length > 0) setSelectedId(list[0].noteId);
    }

    async function createNote() {
        if (!boardId) return;

        const token = await getToken();
        const url = new URL(`boards/${encodeURIComponent(boardId)}/notes`, apiUrl).toString();

        const res = await fetch(url, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ title: "Neue Notiz", content: "# Hallo\n\nSchreib los..." }),
        });

        const text = await res.text();
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${text}`);

        const created = text ? JSON.parse(text) : null;

        await loadNotes(boardId);
        if (created?.noteId) setSelectedId(created.noteId);
    }

    async function saveNote(note: Note) {
        if (!boardId) return;

        const token = await getToken();
        const url = new URL(
            `boards/${encodeURIComponent(boardId)}/notes/${note.noteId}`,
            apiUrl
        ).toString();

        const res = await fetch(url, {
            method: "PUT",
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ title: note.title, content: note.content }),
        });

        const text = await res.text();
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${text}`);

        // lokale Liste updaten (kein Flackern)
        const now = new Date().toISOString();
        setNotes((prev) =>
            prev.map((n) => (n.noteId === note.noteId ? { ...n, updatedAt: now } : n))
        );
    }

    async function deleteNote(noteId: string) {
        if (!boardId) return;

        const ok = confirm("Notiz wirklich löschen?");
        if (!ok) return;

        const token = await getToken();
        const url = new URL(
            `boards/${encodeURIComponent(boardId)}/notes/${noteId}`,
            apiUrl
        ).toString();

        const res = await fetch(url, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
        });

        const text = await res.text();
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${text}`);

        // lokal entfernen, Auswahl neu setzen
        setNotes((prev) => prev.filter((n) => n.noteId !== noteId));
        setSelectedId((prevSel) => {
            if (prevSel !== noteId) return prevSel;
            const remaining = notes.filter((n) => n.noteId !== noteId);
            return remaining.length ? remaining[0].noteId : null;
        });

        setDirty(false);
    }

    function updateLocal(patch: Partial<Note>) {
        if (!selected) return;
        setDirty(true);
        setSaveError(null);

        setNotes((prev) =>
            prev.map((n) => (n.noteId === selected.noteId ? { ...n, ...patch } : n))
        );
    }

    async function createInviteLink() {
        if (!boardId) return;

        const token = await getToken();
        const url = new URL(`boards/${encodeURIComponent(boardId)}/invites`, apiUrl).toString();

        const res = await fetch(url, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ role: "member" }),
        });

        const text = await res.text();
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${text}`);

        const data = JSON.parse(text);
        const link = `${window.location.origin}/invite?inviteId=${encodeURIComponent(
            data.inviteId
        )}&token=${encodeURIComponent(data.token)}`;
        setInviteLink(link);
    }

    // Autosave (debounced)
    useEffect(() => {
        if (!boardId) return;
        if (!selected) return;
        if (!dirty) return;

        const handle = setTimeout(async () => {
            try {
                setSaving(true);
                setSaveError(null);
                await saveNote(selected);
                setDirty(false);
            } catch (e: any) {
                setSaveError(e?.message ?? String(e));
            } finally {
                setSaving(false);
            }
        }, 700);

        return () => clearTimeout(handle);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [boardId, selected?.noteId, selected?.title, selected?.content, dirty]);

    const saveStatus = saving ? "Speichert…" : dirty ? "Ungespeichert" : "Gespeichert";

    return (
        <main className="container">
            {/* Topbar */}
            <div className="topbar">
                <div className="row" style={{ gap: 12 }}>
                    <Link href="/" className="muted" style={{ textDecoration: "none" }}>
                        ← Übersicht
                    </Link>
                    <div>
                        <div style={{ fontSize: 18, fontWeight: 700 }}>{boardTitle}</div>
                        <div className="muted" style={{ fontSize: 12 }}>
                            Board-ID: {boardId}
                        </div>
                    </div>
                </div>

                <div className="row">
                    <button className="btn" onClick={createInviteLink} disabled={!boardId}>
                        Invite-Link
                    </button>
                    <button className="btn" onClick={createNote} disabled={!boardId}>
                        + Neue Notiz
                    </button>
                </div>
            </div>

            {/* Invite box */}
            {inviteLink && (
                <div className="card" style={{ marginBottom: 14 }}>
                    <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>
                        Invite-Link
                    </div>
                    <div
                        style={{
                            border: "1px solid var(--border)",
                            borderRadius: 10,
                            padding: 10,
                            background: "rgba(255,255,255,0.03)",
                            wordBreak: "break-all",
                            fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                            fontSize: 12,
                        }}
                    >
                        {inviteLink}
                    </div>
                    <div className="row" style={{ marginTop: 10 }}>
                        <button
                            className="btn"
                            onClick={async () => {
                                await navigator.clipboard.writeText(inviteLink);
                            }}
                        >
                            Kopieren
                        </button>
                        <button className="btn" onClick={() => setInviteLink(null)}>
                            Schließen
                        </button>
                    </div>
                </div>
            )}

            {/* Main grid */}
            <div style={{ display: "grid", gridTemplateColumns: "320px 1fr", gap: 14 }}>
                {/* Left: notes list */}
                <div className="card">
                    <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>
                        Notizen
                    </div>

                    {notes.length === 0 ? (
                        <div className="muted" style={{ fontSize: 14 }}>
                            Noch keine Notizen. Erstelle rechts oben eine neue.
                        </div>
                    ) : (
                        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                            {notes.map((n) => {
                                const active = n.noteId === selectedId;
                                return (
                                    <li key={n.noteId} style={{ marginBottom: 8 }}>
                                        <button
                                            className="btn"
                                            style={{
                                                width: "100%",
                                                textAlign: "left",
                                                background: active ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.04)",
                                                borderColor: active ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.08)",
                                            }}
                                            onClick={() => setSelectedId(n.noteId)}
                                        >
                                            <div style={{ fontWeight: 650 }}>{n.title || "Untitled"}</div>
                                            <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                                                {n.updatedAt ? new Date(n.updatedAt).toLocaleString() : ""}
                                            </div>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>

                {/* Right: editor (NO preview) */}
                <div className="card">
                    {!selected ? (
                        <div className="muted">Wähle links eine Notiz aus.</div>
                    ) : (
                        <>
                            <div className="row" style={{ marginBottom: 10 }}>
                                <input
                                    className="input"
                                    value={selected.title}
                                    onChange={(e) => updateLocal({ title: e.target.value })}
                                    placeholder="Titel…"
                                />

                                <button
                                    className="btn"
                                    onClick={async () => {
                                        if (!selected) return;
                                        setSaving(true);
                                        try {
                                            await saveNote(selected);
                                            setDirty(false);
                                        } catch (e: any) {
                                            setSaveError(e?.message ?? String(e));
                                        } finally {
                                            setSaving(false);
                                        }
                                    }}
                                    disabled={!dirty || saving}
                                    title="Speichert sofort (Autosave ist ohnehin aktiv)"
                                >
                                    Speichern
                                </button>

                                <button
                                    className="btn btn-danger"
                                    onClick={() => deleteNote(selected.noteId)}
                                    disabled={saving}
                                >
                                    Löschen
                                </button>
                            </div>

                            <div className="row" style={{ marginBottom: 10 }}>
                <span className="muted" style={{ fontSize: 12 }}>
                  {saveStatus}
                </span>
                                {saveError && (
                                    <span style={{ color: "tomato", fontSize: 12 }}>
                    Autosave Fehler: {saveError}
                  </span>
                                )}
                            </div>

                            <textarea
                                className="input"
                                value={selected.content}
                                onChange={(e) => updateLocal({ content: e.target.value })}
                                placeholder="Schreib los… (Markdown)"
                                style={{
                                    height: 520,
                                    resize: "vertical",
                                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                                    lineHeight: 1.5,
                                }}
                            />
                        </>
                    )}
                </div>
            </div>
        </main>
    );
}
