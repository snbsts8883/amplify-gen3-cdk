import { connection } from "next/server";
import { isBackendConfigured, listNotes } from "@/lib/backend";
import { createNote } from "./notes-actions";
import { SubmitButton } from "./submit-button";
import styles from "./page.module.css";

const dateFormatter = new Intl.DateTimeFormat("ja-JP", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Tokyo",
});

// Amplify の PostgreSQL(notes テーブル)の読み書き
export async function NotesSection() {
  // リクエストごとに読む。ビルド時(プリレンダー)には実行しない
  await connection();

  if (!isBackendConfigured()) {
    return (
      <div className={styles.empty}>
        <p>バックエンドに接続できません</p>
        <p className={styles.muted}>AMPLIFY_BACKEND_URL が設定されていません</p>
      </div>
    );
  }

  const notes = await listNotes();

  return (
    <>
      <form action={createNote} className={styles.form}>
        <input
          type="text"
          name="body"
          className={styles.input}
          placeholder="新しいメモを入力"
          aria-label="メモ"
          required
          maxLength={500}
          autoComplete="off"
        />
        <SubmitButton />
      </form>
      {notes.length === 0 ? (
        <div className={styles.empty}>
          <p>まだメモがありません</p>
        </div>
      ) : (
        <>
          <p className={styles.count}>{notes.length} 件</p>
          <ul className={styles.list}>
            {notes.map((note) => (
              <li key={note.id} className={styles.item}>
                <span className={styles.itemTitle}>{note.body}</span>
                <time className={styles.muted} dateTime={note.created_at}>
                  {dateFormatter.format(new Date(note.created_at))}
                </time>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
