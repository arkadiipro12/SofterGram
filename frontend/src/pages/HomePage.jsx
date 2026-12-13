import { useChatStore } from "../store/useChatStore";
import Sidebar from "../components/Sidebar";
import NoChatSelected from "../components/NoChatSelected";
import ChatContainer from "../components/ChatContainer";

const HomePage = () => {
  const { selectedUser } = useChatStore();

  return (
    <main className="tg-app">
      <div className="tg-shell">
        <div className={"tg-sidebar-wrap h-full " + (selectedUser ? "tg-mobile-hidden" : "")}>
          <Sidebar />
        </div>
        <div className={"tg-chat-pane " + (!selectedUser ? "tg-mobile-hidden" : "")}>
          {selectedUser ? <ChatContainer /> : <NoChatSelected />}
        </div>
      </div>
    </main>
  );
};

export default HomePage;
