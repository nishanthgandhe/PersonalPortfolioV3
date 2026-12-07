"use client";

import { useRouter } from "next/navigation";
import { useChat } from "@/components/chat/ChatProvider";

/** Starts a fresh conversation on the Ask me page. */
export default function NewChatButton({ className, onDone }: { className?: string; onDone?: () => void }) {
  const { reset } = useChat();
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        reset();
        router.push("/");
        onDone?.();
      }}
    >
      <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14">
        <path d="M8 2.5v11M2.5 8h11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </svg>
      New chat
    </button>
  );
}
