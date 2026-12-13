import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Moon, Sun, Send, ShoppingBag, Power, Tag, XCircle } from "lucide-react";
import toast from "react-hot-toast";
import { axiosInstance } from "../lib/axios";
import { useThemeStore } from "../store/useThemeStore";
import { useAuthStore } from "../store/useAuthStore";
import TelegramLinkButton from "../components/TelegramLinkButton";

const PREVIEW_MESSAGES = [
  { id: 1, content: "Hey! How's it going?", isSent: false },
  { id: 2, content: "I'm doing great! Just working on some new features.", isSent: true },
];

const MyNicknames = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [priceInputs, setPriceInputs] = useState({});
  const { authUser } = useAuthStore();

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get("/marketplace/mine");
      setItems(res.data || []);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not load your nicknames");
    } finally {
      setLoading(false);
    }
  }, [authUser?._id]);

  useEffect(() => {
    setPriceInputs({});
    loadItems();
  }, [loadItems]);

  const toggle = async (item) => {
    try {
      await axiosInstance.post(`/marketplace/${item._id}/toggle`);
      await loadItems();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not update nickname");
    }
  };

  const list = async (item) => {
    const priceStars = Number(priceInputs[item._id]);
    if (!Number.isFinite(priceStars) || priceStars < 0.01) {
      toast.error("Enter a valid price in Stars");
      return;
    }
    try {
      await axiosInstance.post(`/marketplace/${item._id}/list`, { priceStars });
      toast.success("Nickname listed for sale");
      await loadItems();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not list nickname");
    }
  };

  const delist = async (item) => {
    try {
      await axiosInstance.post(`/marketplace/${item._id}/delist`);
      toast.success("Listing cancelled");
      await loadItems();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not cancel listing");
    }
  };

  return (
    <section className="rounded-xl border border-base-300 bg-base-100 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">My additional nicknames</h3>
          <p className="mt-1 text-sm text-base-content/60">Your secondary SofterGram usernames.</p>
      <p className="mt-2 text-xs text-warning">Telegram Stars paid for a user-listed nickname are received by the SofterGram bot. Seller payouts are not automated in this version.</p>
        </div>
        <Link to="/marketplace" className="btn btn-primary btn-sm"><ShoppingBag size={15} /> Marketplace</Link>
      </div>

      {loading ? (
        <p className="text-sm text-base-content/50">Loading nicknames…</p>
      ) : items.length ? (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item._id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-base-200 p-3">
              <div>
                <p className="font-semibold">@{item.username}</p>
                <p className="text-xs text-base-content/60">
                  {item.status === "listed" ? `Listed · ${item.priceStars} Stars` : item.active ? "Active alias" : "Inactive alias"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {item.status === "listed" ? (
                  <button type="button" className="btn btn-xs btn-outline" onClick={() => delist(item)}>
                    <XCircle size={13} /> Cancel listing
                  </button>
                ) : (
                  <>
                    <button type="button" className="btn btn-xs btn-outline" onClick={() => toggle(item)}>
                      <Power size={13} /> {item.active ? "Disable" : "Enable"}
                    </button>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      className="input input-bordered input-xs w-24"
                      placeholder="Price in Stars"
                      value={priceInputs[item._id] || ""}
                      onChange={(event) => setPriceInputs((current) => ({ ...current, [item._id]: event.target.value }))}
                    />
                    <button type="button" className="btn btn-xs btn-primary" onClick={() => list(item)}>Sell</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-base-content/50">You do not own any additional nicknames yet.</p>
      )}
    </section>
  );
};

const SettingsPage = () => {
  const { theme, setTheme } = useThemeStore();
  const themes = [
    { id: "light", label: "Light", Icon: Sun },
    { id: "dark", label: "Dark", Icon: Moon },
  ];

  return (
    <div className="min-h-[calc(100dvh-4rem)] container mx-auto px-4 pt-4 pb-8 max-w-5xl">
      <div className="space-y-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">Theme</h2>
          <p className="text-sm text-base-content/70">Choose the Telegram-style light or dark appearance</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-w-sm">
          {themes.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={theme === id}
              className={"group flex flex-col items-center gap-2 p-3 rounded-lg transition-colors " + (theme === id ? "bg-base-200 ring-1 ring-primary" : "hover:bg-base-200/50")}
              onClick={() => setTheme(id)}
            >
              <span className="grid h-10 w-10 place-items-center rounded-full bg-primary/10 text-primary"><Icon size={20} /></span>
              <span className="text-sm font-medium">{label}</span>
            </button>
          ))}
        </div>

        <TelegramLinkButton />
        <MyNicknames />

        <div className="rounded-xl border border-base-300 bg-base-100 p-4">
          <div className="flex items-center gap-2"><Tag size={17} /><h3 className="font-semibold">Nickname marketplace</h3></div>
          <p className="mt-1 text-sm text-base-content/60">Browse additional usernames, send a purchase request and manage your own listings.</p>
          <Link to="/marketplace" className="btn btn-primary btn-sm mt-3"><ShoppingBag size={15} /> Open marketplace</Link>
        </div>

        <h3 className="text-lg font-semibold mb-3">Preview</h3>
        <div className="rounded-xl border border-base-300 overflow-hidden bg-base-100 shadow-lg">
          <div className="p-4 bg-base-200">
            <div className="max-w-lg mx-auto">
              <div className="bg-base-100 rounded-xl shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-base-300 bg-base-100">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-content font-medium">J</div>
                    <div><h3 className="font-medium text-sm">John Doe</h3><p className="text-xs text-base-content/70">Online</p></div>
                  </div>
                </div>
                <div className="p-4 space-y-4 min-h-[200px] max-h-[200px] overflow-y-auto bg-base-100">
                  {PREVIEW_MESSAGES.map((message) => (
                    <div key={message.id} className={"flex " + (message.isSent ? "justify-end" : "justify-start")}>
                      <div className={"max-w-[80%] rounded-xl p-3 shadow-sm " + (message.isSent ? "bg-primary text-primary-content" : "bg-base-200")}>
                        <p className="text-sm">{message.content}</p>
                        <p className={"text-[10px] mt-1.5 " + (message.isSent ? "text-primary-content/70" : "text-base-content/70")}>12:00 PM</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="p-4 border-t border-base-300 bg-base-100">
                  <div className="flex gap-2">
                    <input type="text" className="input input-bordered flex-1 text-sm h-10" placeholder="Type a message..." value="This is a preview" readOnly />
                    <button type="button" className="btn btn-primary h-10 min-h-0" aria-label="Preview send button"><Send size={18} /></button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
