import { useEffect, useMemo, useState } from "react";
import { Search, Users } from "lucide-react";
import { useChatStore } from "../store/useChatStore";
import { useAuthStore } from "../store/useAuthStore";
import SidebarSkeleton from "./skeletons/SidebarSkeleton";

function getInitials(name = "?") {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";
}

const Sidebar = () => {
  const { getUsers, users, selectedUser, setSelectedUser, isUsersLoading } = useChatStore();
  const { onlineUsers, authUser } = useAuthStore();
  const [showOnlineOnly, setShowOnlineOnly] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    getUsers();
  }, [getUsers, authUser?._id]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().replace(/^@/, "").toLowerCase();
    return users.filter((user) => {
      const matchesOnline = !showOnlineOnly || onlineUsers.includes(user._id);
      const aliases = Array.isArray(user.collectibleUsernames) ? user.collectibleUsernames : [];
      const matchesSearch = !query
        || user.username?.toLowerCase().includes(query)
        || user.fullName?.toLowerCase().includes(query)
        || aliases.some((alias) => alias.toLowerCase().includes(query));
      return matchesOnline && matchesSearch;
    });
  }, [users, onlineUsers, showOnlineOnly, search]);

  const onlineContactCount = users.filter((user) => onlineUsers.includes(user._id)).length;

  if (isUsersLoading) {
    return (
      <aside className="tg-sidebar h-full">
        <div className="tg-sidebar-top">
          <div className="h-6 w-28 animate-pulse rounded bg-base-300" />
          <div className="mt-4 h-10 w-full animate-pulse rounded-lg bg-base-200" />
        </div>
        <SidebarSkeleton />
      </aside>
    );
  }

  return (
    <aside className="tg-sidebar h-full">
      <div className="tg-sidebar-top">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">Chats</h1>
            <p className="mt-0.5 text-xs" style={{ color: "var(--tg-muted)" }}>
              Find people and start talking
            </p>
          </div>
          <span className="grid h-9 w-9 place-items-center rounded-full" style={{ background: "var(--tg-accent-soft)", color: "var(--tg-accent)" }}>
            <Users size={18} />
          </span>
        </div>

        <div className="tg-search-wrap">
          <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--tg-muted)" }} />
          <input
            type="search"
            className="tg-search"
            placeholder="Search by name or @username"
            aria-label="Search chats"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs" style={{ color: "var(--tg-muted)" }}>
          <input
            type="checkbox"
            className="checkbox checkbox-xs checkbox-primary"
            checked={showOnlineOnly}
            onChange={(event) => setShowOnlineOnly(event.target.checked)}
          />
          Show online only
          <span className="ml-auto">{onlineContactCount} online</span>
        </label>
      </div>

      <div className="tg-contact-list">
        {filteredUsers.map((user) => {
          const isOnline = onlineUsers.includes(user._id);
          const isSelected = selectedUser?._id === user._id;
          const aliases = Array.isArray(user.collectibleUsernames) ? user.collectibleUsernames : [];
          return (
            <button
              key={user._id}
              type="button"
              onClick={() => setSelectedUser(user)}
              className={"tg-contact " + (isSelected ? "tg-contact-active" : "")}
            >
              <span className="tg-avatar">
                {user.profilePic ? (
                  <img src={user.profilePic} alt="" loading="lazy" onError={(event) => { event.currentTarget.src = "/avatar.png"; }} />
                ) : (
                  getInitials(user.fullName)
                )}
                {isOnline && <span className="tg-online-dot" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold">{user.fullName}</span>
                  {isOnline && <span className="text-[10px] font-medium" style={{ color: "#36a963" }}>online</span>}
                </span>
                <span className="mt-1 block truncate text-xs" style={{ color: "var(--tg-muted)" }}>
                  @{user.username || "user"}{aliases.length ? ` · @${aliases[0]}` : ""}
                </span>
              </span>
            </button>
          );
        })}

        {filteredUsers.length === 0 && (
          <div className="px-4 py-10 text-center">
            <p className="text-sm font-medium">{search.trim() ? "No users found" : "No contacts yet"}</p>
            <p className="mt-1 text-xs" style={{ color: "var(--tg-muted)" }}>
              {search.trim() ? "Try another name or username." : "New users will appear here."}
            </p>
          </div>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
