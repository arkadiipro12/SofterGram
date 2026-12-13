import { useEffect, useRef, useState } from "react";
import { Link2, Unlink } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore";

const TelegramLinkButton = () => {
  const mountRef = useRef(null);
  const { authUser, linkTelegram, unlinkTelegram } = useAuthStore();
  const [isUnlinking, setIsUnlinking] = useState(false);
  const botUsername = import.meta.env.VITE_TELEGRAM_BOT_USERNAME;

  useEffect(() => {
    if (!botUsername || authUser?.telegramId || !mountRef.current) return undefined;

    let active = true;
    const handleTelegramAuth = async (telegramUser) => {
      if (!active) return;
      await linkTelegram(telegramUser);
    };

    window.onTelegramAuth = handleTelegramAuth;
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.setAttribute("data-telegram-login", botUsername.replace(/^@/, ""));
    script.setAttribute("data-size", "large");
    script.setAttribute("data-userpic", "false");
    script.setAttribute("data-radius", "8");
    script.setAttribute("data-onauth", "onTelegramAuth(user)");
    mountRef.current.appendChild(script);

    return () => {
      active = false;
      script.remove();
      if (window.onTelegramAuth === handleTelegramAuth) {
        delete window.onTelegramAuth;
      }
    };
  }, [botUsername, authUser?.telegramId, linkTelegram]);

  const handleUnlink = async () => {
    setIsUnlinking(true);
    try {
      await unlinkTelegram();
    } finally {
      setIsUnlinking(false);
    }
  };

  return (
    <section className="rounded-xl border border-base-300 bg-base-100 p-5 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">Telegram account</h3>
          <p className="mt-1 text-sm text-base-content/60">
            Verify and link your Telegram identity to this SofterGram account.
          </p>
        </div>
        {authUser?.telegramId ? (
          <span className="badge badge-success badge-outline">Linked</span>
        ) : (
          <span className="badge badge-ghost">Not linked</span>
        )}
      </div>

      {authUser?.telegramId ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm">
            <p className="font-medium">
              {authUser.telegramFirstName || "Telegram user"}
              {authUser.telegramUsername ? ` · @${authUser.telegramUsername}` : ""}
            </p>
            <p className="text-xs text-base-content/50">Telegram ID: {authUser.telegramId}</p>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-outline btn-error"
            onClick={handleUnlink}
            disabled={isUnlinking}
          >
            <Unlink size={15} />
            {isUnlinking ? "Unlinking..." : "Unlink"}
          </button>
        </div>
      ) : botUsername ? (
        <div>
          <div ref={mountRef} className="min-h-10" />
          <p className="mt-2 text-xs text-base-content/50">
            Telegram will ask you to confirm the link. SofterGram never asks for your Telegram password or login code.
          </p>
        </div>
      ) : (
        <div className="text-sm text-warning">
          Telegram linking is not configured yet. Set VITE_TELEGRAM_BOT_USERNAME on the frontend and TELEGRAM_BOT_TOKEN on the backend.
        </div>
      )}

      <div className="flex items-start gap-2 text-xs text-base-content/50">
        <Link2 size={14} className="mt-0.5 shrink-0" />
        <span>Linking confirms the Telegram account you control; it does not move Telegram usernames or TON collectibles.</span>
      </div>
    </section>
  );
};

export default TelegramLinkButton;
