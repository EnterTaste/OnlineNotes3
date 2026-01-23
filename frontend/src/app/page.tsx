"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { configureAmplify } from "./amplify-client";
import {
  signInWithRedirect,
  signOut,
  getCurrentUser,
  fetchUserAttributes,
  fetchAuthSession,
} from "aws-amplify/auth";

type Board = {
  boardId: string;
  title?: string;
  createdAt?: string;
};

export default function Home() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL!;

  const clientId = process.env.NEXT_PUBLIC_USER_POOL_CLIENT_ID!;
  const cognitoDomain = process.env.NEXT_PUBLIC_COGNITO_DOMAIN!; // without https://
  const redirectSignOut =
      process.env.NEXT_PUBLIC_REDIRECT_SIGNOUT ?? "http://localhost:3000/";

  const [authChecked, setAuthChecked] = useState(false);
  const [displayName, setDisplayName] = useState<string | null>(null);

  const [boards, setBoards] = useState<Board[]>([]);
  const [boardsLoading, setBoardsLoading] = useState(false);
  const [boardsError, setBoardsError] = useState<string | null>(null);

  const [newBoardTitle, setNewBoardTitle] = useState("");
  const [creating, setCreating] = useState(false);

  const loggedIn = useMemo(() => !!displayName, [displayName]);

  useEffect(() => {
    configureAmplify();
    refresh();

    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function refresh() {
    try {
      configureAmplify();

      // Tokens nach Redirect sicher einsammeln
      await fetchAuthSession({ forceRefresh: true });

      await getCurrentUser();
      const attrs = await fetchUserAttributes();

      const name =
          attrs.preferred_username ??
          attrs.name ??
          attrs.email ??
          "eingeloggt";

      setDisplayName(name);

      await loadBoards();
    } catch {
      setDisplayName(null);
      setBoards([]);
    } finally {
      setAuthChecked(true);
    }
  }

  async function getToken() {
    const session = await fetchAuthSession({ forceRefresh: true });
    const token = session.tokens?.idToken?.toString();
    if (!token) throw new Error("No idToken (not logged in?)");
    return token;
  }

  async function loadBoards() {
    setBoardsLoading(true);
    setBoardsError(null);

    try {
      const token = await getToken();
      const url = new URL("boards", apiUrl).toString();

      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const text = await res.text();
      if (!res.ok) throw new Error(`GET /boards -> ${res.status}: ${text}`);

      const data = text ? JSON.parse(text) : {};
      setBoards((data.boards ?? []) as Board[]);
    } catch (e: any) {
      setBoards([]);
      setBoardsError(e?.message ?? String(e));
    } finally {
      setBoardsLoading(false);
    }
  }

  async function createBoard() {
    const title = newBoardTitle.trim();
    if (!title) return;

    setCreating(true);
    setBoardsError(null);

    try {
      const token = await getToken();
      const url = new URL("boards", apiUrl).toString();

      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title }),
      });

      const text = await res.text();
      if (!res.ok) throw new Error(`POST /boards -> ${res.status}: ${text}`);

      setNewBoardTitle("");
      await loadBoards();
    } catch (e: any) {
      setBoardsError(e?.message ?? String(e));
    } finally {
      setCreating(false);
    }
  }

  async function deleteBoard(boardId: string) {
    const ok = confirm("Board wirklich löschen? Alle Notizen werden entfernt.");
    if (!ok) return;

    // sofort aus UI entfernen (smooth)
    const prev = boards;
    setBoards((p) => p.filter((b) => b.boardId !== boardId));
    setBoardsError(null);

    try {
      const token = await getToken();
      const url = new URL(
          `boards/${encodeURIComponent(boardId)}`,
          apiUrl
      ).toString();

      const res = await fetch(url, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      const text = await res.text();
      if (!res.ok) throw new Error(`DELETE /boards -> ${res.status}: ${text}`);

      await loadBoards();
    } catch (e: any) {
      setBoards(prev);
      setBoardsError(e?.message ?? String(e));
    }
  }

  async function onLogin() {
    // Falls lokale Amplify Tokens da sind: weg damit
    try {
      await signOut({ global: true });
    } catch {}

    // Hosted UI Login starten
    await signInWithRedirect();
  }

  async function onLogout() {
    // 1) Amplify Session löschen
    try {
      await signOut({ global: true });
    } catch {}

    // 2) Hosted-UI Session löschen -> erzwingt erneute Eingabe von Email/Passwort beim nächsten Login
    const domainUrl = `https://${cognitoDomain}`;
    const logoutUrl =
        `${domainUrl}/logout?client_id=${encodeURIComponent(clientId)}` +
        `&logout_uri=${encodeURIComponent(redirectSignOut)}`;

    // harter Redirect, damit Cognito-Cookies wirklich weg sind
    window.location.assign(logoutUrl);
  }

  return (
      <main className="container">
        {/* Topbar */}
        <div className="topbar">
          <div>
            <div style={{ fontSize: 20, fontWeight: 700 }}>OnlineNotes</div>
            <div className="muted" style={{ fontSize: 12 }}>
              {!authChecked
                  ? "Lade Auth…"
                  : loggedIn
                      ? `Eingeloggt als: ${displayName}`
                      : "Nicht eingeloggt"}
            </div>
          </div>

          {!loggedIn ? (
              <button className="btn" onClick={onLogin} disabled={!authChecked}>
                Login
              </button>
          ) : (
              <button className="btn" onClick={onLogout}>
                Logout
              </button>
          )}
        </div>

        {!loggedIn ? (
            <div className="card">
              <div style={{ fontSize: 16, fontWeight: 650, marginBottom: 6 }}>
                Willkommen 👋
              </div>
              <div className="muted" style={{ lineHeight: 1.5 }}>
                Bitte logge dich ein, um deine Boards zu sehen und Notizen zu erstellen.
              </div>
            </div>
        ) : (
            <>
              {/* Create board */}
              <div className="card" style={{ marginBottom: 14 }}>
                <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>
                  Neues Board
                </div>

                <div className="row">
                  <input
                      className="input"
                      value={newBoardTitle}
                      onChange={(e) => setNewBoardTitle(e.target.value)}
                      placeholder="Board-Name…"
                  />
                  <button
                      className="btn"
                      onClick={createBoard}
                      disabled={!newBoardTitle.trim() || creating}
                  >
                    {creating ? "Erstelle…" : "Board erstellen"}
                  </button>
                </div>

                <div className="row" style={{ marginTop: 10 }}>
                  <button className="btn" onClick={loadBoards} disabled={boardsLoading}>
                    {boardsLoading ? "Lade…" : "Aktualisieren"}
                  </button>

                  {boardsError && (
                      <span style={{ color: "tomato", fontSize: 13 }}>{boardsError}</span>
                  )}
                </div>
              </div>

              {/* Boards list */}
              <div className="card">
                <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>
                  Boards
                </div>

                {boardsLoading ? (
                    <div className="muted">Boards werden geladen…</div>
                ) : boards.length === 0 ? (
                    <div className="muted">Noch keine Boards. Erstelle oben dein erstes.</div>
                ) : (
                    <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                      {boards.map((b) => (
                          <li
                              key={b.boardId}
                              style={{
                                display: "flex",
                                gap: 10,
                                alignItems: "center",
                                marginBottom: 10,
                              }}
                          >
                            <Link href={`/boards/${b.boardId}`} style={{ flex: 1 }}>
                              <div style={{ fontWeight: 700 }}>
                                {b.title ?? "Untitled Board"}
                              </div>
                              <div className="muted" style={{ fontSize: 12 }}>
                                {b.boardId}
                              </div>
                            </Link>

                            <button
                                className="btn btn-danger"
                                onClick={() => deleteBoard(b.boardId)}
                            >
                              Löschen
                            </button>
                          </li>
                      ))}
                    </ul>
                )}
              </div>
            </>
        )}
      </main>
  );
}
