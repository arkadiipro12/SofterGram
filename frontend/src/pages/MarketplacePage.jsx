import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, RefreshCw, ShoppingBag, Tag } from "lucide-react";
import toast from "react-hot-toast";
import { axiosInstance } from "../lib/axios";
import { useAuthStore } from "../store/useAuthStore";

const MarketplacePage = () => {
  const { authUser } = useAuthStore();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [requestingId, setRequestingId] = useState("");

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get("/marketplace");
      setItems(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not load marketplace");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const requestPurchase = async (item) => {
    if (!authUser) return;
    setRequestingId(item._id);
    try {
      const res = await axiosInstance.post(`/marketplace/${item._id}/request`);
      toast.success(res.data.message || "Purchase request created");
      await loadItems();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not reserve this username");
    } finally {
      setRequestingId("");
    }
  };

  return (
    <main className="container mx-auto max-w-6xl px-4 py-8">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-primary font-medium">SofterGram Collectibles</p>
          <h1 className="mt-1 text-3xl font-bold">Username marketplace</h1>
          <p className="mt-2 max-w-2xl text-sm text-base-content/60">
            Browse available secondary nicknames. You can look around without signing in; sign in only when you want to request a nickname.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="https://fragment.com"
            target="_blank"
            rel="noreferrer"
            className="btn btn-sm btn-outline"
          >
            Official Fragment <ExternalLink size={14} />
          </a>
          <button type="button" className="btn btn-sm btn-outline" onClick={loadItems} disabled={loading}>
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      <div className="mb-6 rounded-xl border border-warning/30 bg-warning/10 p-4 text-sm">
        <strong>About purchases:</strong> a request reserves a SofterGram nickname. It is not a Fragment or TON purchase. An administrator must confirm any external payment before assigning it.
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-44 animate-pulse rounded-xl bg-base-200" />
          ))}
        </div>
      ) : items.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <article key={item._id} className="rounded-xl border border-base-300 bg-base-100 p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-base-content/50">SofterGram nickname</p>
                  <h2 className="mt-1 text-2xl font-bold text-primary">@{item.username}</h2>
                </div>
                <span className="rounded-full bg-primary/10 p-2 text-primary"><Tag size={18} /></span>
              </div>
              <p className="mt-3 min-h-10 text-sm text-base-content/60">{item.description || "An additional nickname for your SofterGram profile."}</p>
              <div className="mt-5 flex items-center justify-between gap-3 border-t border-base-300 pt-4">
                <div>
                  <p className="text-xs text-base-content/50">Listed price</p>
                  <p className="font-semibold">{Number(item.priceTon).toLocaleString(undefined, { maximumFractionDigits: 2 })} TON</p>
                </div>
                {authUser ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => requestPurchase(item)}
                    disabled={requestingId === item._id}
                  >
                    <ShoppingBag size={15} />
                    {requestingId === item._id ? "Reserving..." : "Request"}
                  </button>
                ) : (
                  <Link to="/login" className="btn btn-primary btn-sm">
                    Log in to request
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-base-300 bg-base-100 p-12 text-center">
          <ShoppingBag className="mx-auto mb-3 text-base-content/40" size={32} />
          <h2 className="font-semibold">No nicknames listed yet</h2>
          <p className="mt-1 text-sm text-base-content/60">Check back later for new listings.</p>
        </div>
      )}
    </main>
  );
};

export default MarketplacePage;
