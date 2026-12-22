import { connection } from "next/server";
import { isBackendConfigured, listNotes } from "@/lib/backend";
import styles from "./page.module.css";

const dateFormatter = new Intl.DateTimeFormat("ja-JP", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Tokyo",
});

// PostgreSQL の内容はリクエストごとに読む。ビルド時(プリレンダー)には実行しない
export async function NoteList() {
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

  if (notes.length === 0) {
    return (
      <div className={styles.empty}>
        <p>まだアイテムがありません</p>
        <p className={styles.muted}>上のフォームから追加してください</p>
      </div>
    );
  }

  return (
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
  );
}
