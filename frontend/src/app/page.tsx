import { Suspense } from "react";
import { connection } from "next/server";
import { listItems } from "@/lib/items";
import { createItem } from "./actions";
import { createNote } from "./notes-actions";
import { NoteList } from "./notes-section";
import { SubmitButton } from "./submit-button";
import styles from "./page.module.css";

const dateFormatter = new Intl.DateTimeFormat("ja-JP", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Tokyo",
});

// DynamoDB の内容はリクエストごとに読む。ビルド時(プリレンダー)には実行しない
async function ItemList() {
  await connection();
  const items = await listItems();

  if (items.length === 0) {
    return (
      <div className={styles.empty}>
        <p>まだアイテムがありません</p>
        <p className={styles.muted}>上のフォームから追加してください</p>
      </div>
    );
  }

  return (
    <>
      <p className={styles.count}>{items.length} 件</p>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.id} className={styles.item}>
            <span className={styles.itemTitle}>{item.title}</span>
            <time className={styles.muted} dateTime={item.createdAt}>
              {dateFormatter.format(new Date(item.createdAt))}
            </time>
          </li>
        ))}
      </ul>
    </>
  );
}

function ItemListSkeleton() {
  return (
    <ul className={styles.list} aria-busy="true" aria-label="読み込み中">
      {[0, 1, 2].map((i) => (
        <li key={i} className={`${styles.item} ${styles.skeleton}`} />
      ))}
    </ul>
  );
}

export default function Home() {
  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <header className={styles.header}>
          <h1 className={styles.title}>Items</h1>
          <p className={styles.muted}>Amplify Gen3 + DynamoDB / PostgreSQL のサンプル</p>
        </header>

        <h2 className={styles.sectionTitle}>DynamoDB</h2>
        <section className={styles.card}>
          <form action={createItem} className={styles.form}>
            <input
              type="text"
              name="title"
              className={styles.input}
              placeholder="新しいアイテムを入力"
              aria-label="タイトル"
              required
              maxLength={200}
              autoComplete="off"
            />
            <SubmitButton />
          </form>
        </section>

        <section className={styles.card}>
          <Suspense fallback={<ItemListSkeleton />}>
            <ItemList />
          </Suspense>
        </section>
        <h2 className={styles.sectionTitle}>PostgreSQL</h2>
        <section className={styles.card}>
          <form action={createNote} className={styles.form}>
            <input
              type="text"
              name="body"
              className={styles.input}
              placeholder="新しいアイテムを入力"
              aria-label="タイトル"
              required
              maxLength={500}
              autoComplete="off"
            />
            <SubmitButton />
          </form>
        </section>
        <section className={styles.card}>
          <Suspense fallback={<ItemListSkeleton />}>
            <NoteList />
          </Suspense>
        </section>
      </main>
    </div>
  );
}
