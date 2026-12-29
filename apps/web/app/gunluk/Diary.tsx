"use client";

import { useEffect, useState } from "react";
import { Nav } from "@/components/layout/Nav";
import { MascotStage } from "@/components/mascot/MascotStage";
import { Scene } from "@/components/mascot/Scene";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { withEntry, type DiaryDay } from "@/lib/diary-rules";
import { ensureSession, type SessionSummary } from "@/lib/session";

type DiaryPage = { today: string; entries: DiaryDay[]; hasMore: boolean };

const MAX_LENGTH = 10_000;
const panel: React.CSSProperties = { background: "var(--surface-glass-strong)" };
const touch: React.CSSProperties = { minHeight: 44 };
const outline: React.CSSProperties = { ...touch, color: "var(--parchment-100)" };

const longDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", weekday: "long", timeZone: "UTC" });

// Yarım kalan yazı sekme kapanana kadar durur: başka sayfaya geçince ya da yenileyince kaybolmasın.
const draftKey = (date: string) => `ps-diary-draft-${date}`;
function readDraft(date: string): string | null {
  try {
    return sessionStorage.getItem(draftKey(date));
  } catch {
    return null;
  }
}
function writeDraft(date: string, text: string | null) {
  try {
    if (text === null) sessionStorage.removeItem(draftKey(date));
    else sessionStorage.setItem(draftKey(date), text);
  } catch {
    // depolama kapalıysa taslak tutulmaz, yazmaya engel değil
  }
}

async function fetchPage(before?: string): Promise<DiaryPage> {
  const res = await fetch(`/api/v1/diary${before ? `?before=${before}` : ""}`, { credentials: "include" });
  if (!res.ok) throw new Error("diary failed");
  return res.json();
}

function Editor({ date, label, initial, onSaved, onCancel }: { date: string; label: string; initial: string; onSaved: (entry: DiaryDay) => void; onCancel?: () => void }) {
  const [text, setText] = useState(() => readDraft(date) ?? initial);
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");

  async function save() {
    setState("saving");
    try {
      const res = await fetch("/api/v1/diary", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ date, text }),
      });
      if (!res.ok) throw new Error("save failed");
      const entry = (await res.json()) as DiaryDay;
      writeDraft(date, null);
      onSaved(entry);
    } catch {
      setState("failed");
    }
  }

  return (
    <>
      <textarea
        aria-label={label}
        value={text}
        maxLength={MAX_LENGTH}
        rows={8}
        readOnly={state === "saving"}
        onChange={(e) => {
          setText(e.target.value);
          writeDraft(date, e.target.value);
        }}
        style={{
          display: "block",
          width: "100%",
          boxSizing: "border-box",
          resize: "vertical",
          padding: "12px 14px",
          background: "var(--surface-card)",
          border: "var(--stroke-default) solid var(--tan-500)",
          borderRadius: "var(--radius-none)",
          color: "var(--text-primary)",
          fontFamily: "var(--font-body)",
          fontSize: 16, // iPhone 16'dan küçükte sayfayı yakınlaştırıyor
          lineHeight: 1.6,
        }}
      />
      {state === "failed" && (
        <p role="alert" style={{ margin: "10px 0 0", fontSize: 14 }}>
          Kaydedilemedi, yazın burada duruyor. Bir daha dene.
        </p>
      )}
      <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
        <Button style={touch} disabled={!text.trim() || state === "saving"} onClick={save}>
          {state === "saving" ? "Kaydediliyor..." : "Kaydet"}
        </Button>
        {onCancel && (
          <Button
            variant="ghost"
            style={outline}
            disabled={state === "saving"}
            onClick={() => {
              writeDraft(date, null);
              onCancel();
            }}
          >
            Vazgeç
          </Button>
        )}
      </div>
    </>
  );
}

function Entry({ entry, onSaved, onDeleted }: { entry: DiaryDay; onSaved: (entry: DiaryDay) => void; onDeleted: (date: string) => void }) {
  const [mode, setMode] = useState<"read" | "edit" | "confirm" | "deleting">("read");
  const [failed, setFailed] = useState(false);

  async function remove() {
    setMode("deleting");
    setFailed(false);
    try {
      const res = await fetch(`/api/v1/diary?date=${entry.date}`, { method: "DELETE", credentials: "include" });
      if (!res.ok) throw new Error("delete failed");
      writeDraft(entry.date, null);
      onDeleted(entry.date);
    } catch {
      setFailed(true);
      setMode("confirm");
    }
  }

  if (mode === "edit") {
    return (
      <Editor
        date={entry.date}
        label={`${longDate(entry.date)} yazısı`}
        initial={entry.text}
        onCancel={() => setMode("read")}
        onSaved={(saved) => {
          setMode("read");
          onSaved(saved);
        }}
      />
    );
  }

  return (
    <>
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.65, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{entry.text}</p>
      {failed && (
        <p role="alert" style={{ margin: "10px 0 0", fontSize: 14 }}>
          Silinemedi. Bir daha dene.
        </p>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginTop: 14 }}>
        {mode === "read" ? (
          <>
            <Button size="sm" variant="ghost" style={outline} onClick={() => setMode("edit")}>
              Düzenle
            </Button>
            <Button size="sm" variant="ghost" style={outline} onClick={() => setMode("confirm")}>
              Sil
            </Button>
          </>
        ) : (
          <>
            <span style={{ fontSize: 14 }}>Bu yazı silinsin mi? Geri gelmez.</span>
            <Button size="sm" variant="danger" style={touch} disabled={mode === "deleting"} onClick={remove}>
              Evet, sil
            </Button>
            <Button size="sm" variant="ghost" style={outline} disabled={mode === "deleting"} onClick={() => setMode("read")}>
              Vazgeç
            </Button>
          </>
        )}
      </div>
    </>
  );
}

export function Diary() {
  const [session, setSession] = useState<SessionSummary | null>(null);
  const [page, setPage] = useState<DiaryPage | null>(null);
  const [failed, setFailed] = useState(false);
  const [moreState, setMoreState] = useState<"idle" | "loading" | "failed">("idle");
  const [justSaved, setJustSaved] = useState(false);

  function start() {
    ensureSession()
      .then((s) => {
        setSession(s);
        return fetchPage();
      })
      .then((loaded) => {
        setPage(loaded);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }

  useEffect(start, []);

  const put = (entry: DiaryDay) => setPage((p) => p && { ...p, entries: withEntry(p.entries, entry) });
  const drop = (date: string) => setPage((p) => p && { ...p, entries: p.entries.filter((e) => e.date !== date) });

  async function loadMore(before: string) {
    setMoreState("loading");
    try {
      const older = await fetchPage(before);
      setPage((p) => p && { ...p, entries: [...p.entries, ...older.entries], hasMore: older.hasMore });
      setMoreState("idle");
    } catch {
      setMoreState("failed");
    }
  }

  const todayEntry = page?.entries.find((e) => e.date === page.today);
  const older = page?.entries.filter((e) => e.date !== page.today) ?? [];

  return (
    <Scene>
      <Nav user={session?.user ?? null} level={session?.level} xpIntoLevel={session?.xpIntoLevel} xpForNextLevel={session?.xpForNextLevel} />
      <main
        style={{ flex: 1, maxWidth: 600, width: "100%", margin: "0 auto", padding: "32px 20px 96px", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 14 }}
      >
        <Card variant="glass" style={panel}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
            <MascotStage state={justSaved ? "happy" : "idle"} frame={false} size={72} />
            <div aria-live="polite">
              <h1 style={{ fontFamily: "var(--font-display)", color: "var(--gold-400)", fontSize: 24, margin: 0 }}>Bugün nasıl geçti?</h1>
              <p style={{ margin: "4px 0 0", fontSize: 14, lineHeight: 1.5 }}>
                {justSaved ? "Yazdın, iyi ettin." : "Neler yaptın, neler hissettin... İçinden geldiği gibi yaz."}
              </p>
            </div>
          </div>

          {failed && (
            <>
              <p style={{ margin: "0 0 12px", fontSize: 14 }}>Günlük yüklenemedi.</p>
              <Button size="sm" style={touch} onClick={start}>
                Tekrar dene
              </Button>
            </>
          )}
          {!page && !failed && <p style={{ margin: 0, fontSize: 14 }}>Yükleniyor...</p>}
          {page && !todayEntry && (
            <Editor
              date={page.today}
              label="Bugünün yazısı"
              initial=""
              onSaved={(entry) => {
                put(entry);
                setJustSaved(true);
              }}
            />
          )}
          {page && todayEntry && (
            <Entry
              entry={todayEntry}
              onSaved={(entry) => {
                put(entry);
                setJustSaved(true);
              }}
              onDeleted={(date) => {
                drop(date);
                setJustSaved(false);
              }}
            />
          )}
          <p style={{ margin: "16px 0 0", fontSize: 13, color: "var(--parchment-200)" }}>Yazdıkların yapay zekâya gitmez.</p>
        </Card>

        {page && older.length > 0 && (
          <section aria-labelledby="older-days" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <h2 id="older-days" style={{ margin: "14px 0 0", fontSize: 18, fontWeight: 700, color: "var(--parchment-100)", textShadow: "0 1px 4px rgba(0,0,0,0.9)" }}>
              Eski günler
            </h2>
            {older.map((entry) => (
              <Card key={entry.date} variant="glass" style={panel}>
                <h3 style={{ margin: "0 0 8px", fontSize: 14, fontWeight: 700, color: "var(--gold-400)" }}>{longDate(entry.date)}</h3>
                <Entry entry={entry} onSaved={put} onDeleted={drop} />
              </Card>
            ))}
            {page.hasMore && (
              <Button style={{ ...touch, alignSelf: "center" }} disabled={moreState === "loading"} onClick={() => loadMore(older[older.length - 1].date)}>
                {moreState === "loading" ? "Yükleniyor..." : moreState === "failed" ? "Yüklenemedi, tekrar dene" : "Daha eskiler"}
              </Button>
            )}
          </section>
        )}
      </main>
    </Scene>
  );
}
