import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1>That page doesn&apos;t exist</h1>
      <p>
        It may have moved. <Link href="/projects">See all projects</Link>, or ask me about it on the{" "}
        <Link href="/">Ask me</Link> tab.
      </p>
    </>
  );
}
