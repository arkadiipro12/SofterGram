import { useEffect, useRef } from "react";
import { useChatStore } from "../store/useChatStore";
import { useAuthStore } from "../store/useAuthStore";
import { formatMessageTime } from "../lib/utils";
import ChatHeader from "./ChatHeader";
import MessageInput from "./MessageInput";
import MessageSkeleton from "./skeletons/MessageSkeleton";

const ChatContainer = () => {
  const {
    messages,
    getMessages,
    isMessagesLoading,
    selectedUser,
    subscribeToMessages,
    unsubscribeFromMessages,
  } = useChatStore();
  const { authUser } = useAuthStore();
  const messageEndRef = useRef(null);

  useEffect(() => {
    if (!selectedUser?._id) return undefined;
    getMessages(selectedUser._id);
    subscribeToMessages();
    return () => unsubscribeFromMessages();
  }, [selectedUser?._id, getMessages, subscribeToMessages, unsubscribeFromMessages]);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <ChatHeader />

      {isMessagesLoading ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <MessageSkeleton />
        </div>
      ) : (
        <div className="tg-chat-messages" aria-live="polite">
          {messages.map((message) => {
            const isOwnMessage = String(message.senderId) === String(authUser?._id);
            return (
              <div key={message._id} className={"tg-message-row " + (isOwnMessage ? "tg-message-row-own" : "")}>
                <article className={"tg-message-bubble " + (isOwnMessage ? "tg-message-bubble-own" : "")}>
                  {message.image && (
                    <img
                      src={message.image}
                      alt="Message attachment"
                      loading="lazy"
                      className="mb-2 max-h-72 max-w-full rounded-lg object-cover"
                    />
                  )}
                  {message.text && <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.text}</p>}
                  <p className="tg-message-meta">{formatMessageTime(message.createdAt)}</p>
                </article>
              </div>
            );
          })}
          <div ref={messageEndRef} />
        </div>
      )}

      <MessageInput />
    </section>
  );
};

export default ChatContainer;
