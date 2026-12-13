import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, RefreshCw, ShoppingBag, Star, Tag, WalletCards } from "lucide-react";
import toast from "react-hot-toast";
import { axiosInstance } from "../lib/axios";
import { useAuthStore } from "../store/useAuthStore";

const MarketplacePage = () => {
  const { authUser } = useAuthStore();
  const [items, setItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [requestingId, setRequestingId] = useState("");
  const [invoice, setInvoice] = useState(null);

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

  const loadMyOrders = useCallback(async () => {
    if (!authUser) {
      setOrders([]);
      return;
    }
    try {
      const res = await axiosInstance.get("/marketplace/orders/mine");
      setOrders(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      if (error?.response?.status !== 401) {
        toast.error(error?.response?.data?.message || "Could not load your purchases");
      }
    }
  }, [authUser?._id]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  useEffect(() => {
    setInvoice(null);
    loadMyOrders();
  }, [loadMyOrders]);

  const requestPurchase = async (item) => {
    if (!authUser) {
      toast.error("Sign in first to buy a nickname");
      return;
    }
    if (!authUser.telegramId) {
      toast.error("Link your Telegram account in Settings before buying with Stars");
      return;
    }

    setRequestingId(item._id);
    setInvoice(null);
    try {
      const res = await axiosInstance.post(`/marketplace/${item._id}/checkout`);
      setInvoice({
        url: res.data.invoiceUrl,
        username: res.data.order.username,
        stars: res.data.order.priceStars,
      });
      toast.success("Telegram Stars invoice created");
      await loadItems();
      await loadMyOrders();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not create Stars invoice");
    } finally {
      setRequestingId("");
    }
  };

  const formatDate = (value) => {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
  };

  const statusLabel = (status) => ({
    pending_payment: "Waiting for Telegram payment",
    processing_payment: "Payment being processed",
    sold: "Paid · nickname delivered",
    refunded: "Refunded",
    refund_required: "Refund needs review",
    cancelled: "Cancelled",
    rejected: "Rejected",
  }[status] || status);

  return (
    <main className="container mx-auto max-w-6xl px-4 py-8">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-primary">SofterGram · Telegram Stars</p>
          <h1 className="mt-1 text-3xl font-bold">Username marketplace</h1>
          <p className="mt-2 max-w-2xl text-sm text-base-content/60">
            Browse available nicknames and pay securely with Telegram Stars. The nickname is assigned only after Telegram confirms the payment.
          </p>
        </div>
        <button type="button" className="btn btn-sm btn-outline" onClick={() => { loadItems(); loadMyOrders(); }} disabled={loading}>
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {!authUser && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-base-300 bg-base-100 p-4">
          <div>
            <p className="font-semibold">You can browse without an account</p>
            <p className="mt-1 text-sm text-base-content/60">Sign in and link Telegram when you are ready to buy.</p>
          </div>
          <Link to="/login" className="btn btn-primary btn-sm">Log in</Link>
        </div>
      )}

      {authUser && !authUser.telegramId && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4">
          <div>
            <p className="font-semibold">Link Telegram to pay with Stars</p>
            <p className="mt-1 text-sm text-base-content/70">Your Telegram account must be verified in SofterGram Settings.</p>
          </div>
          <Link to="/settings" className="btn btn-primary btn-sm">Open Settings</Link>
        </div>
      )}

      {invoice && (
        <section className="mb-6 rounded-xl border border-primary/30 bg-primary/5 p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
              <WalletCards size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">Invoice ready for @{invoice.username}</h2>
              <p className="mt-1 text-sm text-base-content/70">Total: <strong>{invoice.stars} Telegram Stars</strong>.</p>
              <p className="mt-1 text-xs text-base-content/60">
                Open the invoice in Telegram, approve the payment, then return here and refresh. Telegram confirms payment directly to our server.
              </p>
              <a href={invoice.url} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm mt-3">
                Pay {invoice.stars} Stars in Telegram <ExternalLink size={14} />
              </a>
            </div>
          </div>
        </section>
      )}

      <div className="mb-4 flex items-center gap-2">
        <Tag size={18} className="text-primary" />
        <h2 className="text-xl font-semibold">Available usernames</h2>
        <span className="badge badge-ghost">{items.length}</span>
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
                  <h3 className="mt-1 break-all text-2xl font-bold text-primary">@{item.username}</h3>
                </div>
                <span className="rounded-full bg-primary/10 p-2 text-primary"><Tag size={18} /></span>
              </div>
              <p className="mt-3 min-h-10 text-sm text-base-content/60">
                {item.description || "An additional nickname for your SofterGram profile."}
              </p>
              <div className="mt-5 flex items-center justify-between gap-3 border-t border-base-300 pt-4">
                <div>
                  <p className="text-xs text-base-content/50">Price</p>
                  <p className="flex items-center gap-1.5 font-semibold">
                    <Star size={17} className="fill-amber-400 text-amber-500" />
                    {Number(item.priceStars).toLocaleString()} Stars
                  </p>
                </div>
                {authUser ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => requestPurchase(item)}
                    disabled={requestingId === item._id || !authUser.telegramId}
                    title={!authUser.telegramId ? "Link Telegram in Settings to purchase" : "Buy with Telegram Stars"}
                  >
                    <ShoppingBag size={15} />
                    {requestingId === item._id ? "Creating..." : "Buy"}
                  </button>
                ) : (
                  <Link to="/login" className="btn btn-primary btn-sm">Log in to buy</Link>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-base-300 bg-base-100 p-12 text-center">
          <ShoppingBag className="mx-auto mb-3 text-base-content/40" size={32} />
          <h2 className="font-semibold">No nicknames listed yet</h2>
          <p className="mt-1 text-sm text-base-content/60">New usernames will appear here when listed.</p>
        </div>
      )}

      {authUser && (
        <section className="mt-10">
          <div className="mb-3 flex items-center gap-2">
            <WalletCards size={18} className="text-primary" />
            <h2 className="text-xl font-semibold">Your purchase history</h2>
          </div>
          {orders.length ? (
            <div className="overflow-x-auto rounded-xl border border-base-300 bg-base-100">
              <table className="table">
                <thead><tr><th>Username</th><th>Stars</th><th>Status</th><th>Date</th></tr></thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order._id}>
                      <td className="font-semibold">@{order.collectibleUsernameId?.username || "username"}</td>
                      <td><span className="inline-flex items-center gap-1"><Star size={14} className="text-amber-500" />{order.priceStars || "—"}</span></td>
                      <td><span className={"badge " + (order.status === "sold" ? "badge-success" : order.status === "refunded" ? "badge-error" : "badge-ghost")}>{statusLabel(order.status)}</span></td>
                      <td className="text-xs text-base-content/60">{formatDate(order.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-xl bg-base-200 p-5 text-sm text-base-content/60">Your purchases will appear here.</p>
          )}
        </section>
      )}

      <p className="mt-8 text-xs text-base-content/50">
        Telegram Stars are sold and processed by Telegram. One Star is one XTR unit; SofterGram admins can change the price of each nickname, not Telegram&apos;s underlying Star value.
      </p>
    </main>
  );
};

export default MarketplacePage;
