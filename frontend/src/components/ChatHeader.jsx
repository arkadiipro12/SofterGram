import { ArrowLeft } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore";
import { useChatStore } from "../store/useChatStore";

const ChatHeader = () => {
  const { selectedUser, setSelectedUser } = useChatStore();
  const { onlineUsers } = useAuthStore();
  const isOnline = onlineUsers.includes(selectedUser?._id);

  return (
    <header className="tg-chat-header">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button
          type="button"
          className="tg-icon-button tg-mobile-back"
          onClick={() => setSelectedUser(null)}
          aria-label="Back to chats"
        >
          <ArrowLeft size={20} />
        </button>
        <span className="tg-avatar !h-11 !w-11 !basis-11">
          {selectedUser?.profilePic ? (
            <img src={selectedUser.profilePic} alt={selectedUser.fullName} />
          ) : (
            selectedUser?.fullName?.trim().charAt(0).toUpperCase() || "?"
          )}
          {isOnline && <span className="tg-online-dot" />}
        </span>
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold">{selectedUser?.fullName}</h2>
          <p className="truncate text-xs" style={{ color: isOnline ? "#36a963" : "var(--tg-muted)" }}>
            {isOnline ? "online" : "@" + (selectedUser?.username || "user")}
          </p>
        </div>
      </div>
    </header>
  );
};

export default ChatHeader;
