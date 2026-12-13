import { MessageCircle } from "lucide-react";

const NoChatSelected = () => (
  <section className="flex min-w-0 flex-1 flex-col items-center justify-center p-8 text-center" style={{ background: "var(--tg-chat-bg)" }}>
    <div className="mb-5 grid h-20 w-20 place-items-center rounded-full" style={{ background: "var(--tg-accent-soft)", color: "var(--tg-accent)" }}>
      <MessageCircle size={38} strokeWidth={1.6} />
    </div>
    <h2 className="text-xl font-semibold">Your messages</h2>
    <p className="mt-2 max-w-sm text-sm" style={{ color: "var(--tg-muted)" }}>
      Choose a person from the list to open a conversation. Your chats will appear here.
    </p>
    <span className="mt-6 rounded-full px-4 py-2 text-xs" style={{ background: "var(--tg-panel)", color: "var(--tg-muted)" }}>
      SofterGram · private conversations
    </span>
  </section>
);

export default NoChatSelected;
