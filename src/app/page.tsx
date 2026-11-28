import { ThemeSelect } from "@/ui/controls/ThemeSelect";
import { Game } from "@/ui/game/Game";
import styles from "./page.module.css";

export default function Home() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>슬리더 링크</h1>
        <ThemeSelect />
      </header>
      <Game />
    </main>
  );
}
