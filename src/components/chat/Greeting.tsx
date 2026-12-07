import styles from "./chat.module.css";

export default function Greeting({ intro }: { intro?: string }) {
  return (
    <div className={styles.hello}>
      <h1>
        <span><span>Howdy! I&apos;m Nishanth.</span></span>{" "}
        <span><span>Ask me anything.</span></span>
      </h1>
      {intro && <p>{intro}</p>}
    </div>
  );
}
