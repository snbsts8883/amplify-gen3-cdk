"use client";

import { useFormStatus } from "react-dom";
import styles from "./page.module.css";

// 送信中はボタンを無効にし、二重送信を防ぐ
export function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={styles.button} disabled={pending}>
      {pending ? "追加中..." : "追加"}
    </button>
  );
}
