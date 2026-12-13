import { useCallback, useEffect, useState } from "react";
import { RefreshCw, ShieldCheck, UserPlus, Ban, Check, X, Star, History, Users, Tag } from "lucide-react";
import toast from "react-hot-toast";
import { axiosInstance } from "../lib/axios";

const AdminPage = () => {
  const [items, setItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [sales, setSales] = useState([]);
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({ users: 0, listed: 0, sold: 0, totalStars: 0 });
  const [settings, setSettings] = useState({ defaultPriceStars: 100 });
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [form, setForm] = useState({ username: "", priceStars: "", description: "" });
  const [grantTargets, setGrantTargets] = useState({});
  const [busyId, setBusyId] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [inventoryRes, ordersRes, usersRes, salesRes, settingsRes, statsRes] = await Promise.all([
        axiosInstance.get("/admin/usernames"),
        axiosInstance.get("/admin/orders"),
        axiosInstance.get("/admin/users"),
        axiosInstance.get("/admin/sales"),
        axiosInstance.get("/admin/settings"),
        axiosInstance.get("/admin/stats"),
      ]);
      setItems(inventoryRes.data || []);
      setOrders(ordersRes.data || []);
      setUsers(usersRes.data || []);
      setSales(salesRes.data || []);
      setSettings(settingsRes.data || { defaultPriceStars: 100 });
      setStats(statsRes.data || { users: 0, listed: 0, sold: 0, totalStars: 0 });
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not load admin data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const createItem = async (event) => {
    event.preventDefault();
    try {
      await axiosInstance.post("/admin/usernames", {
        ...form,
        username: form.username.trim().replace(/^@/, "").toLowerCase(),
        priceStars: form.priceStars === "" ? undefined : Number(form.priceStars),
      });
      setForm({ username: "", priceStars: "", description: "" });
      toast.success("Username added to the Stars marketplace");
      await loadAll();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not add username");
    }
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    setSavingSettings(true);
    try {
      const res = await axiosInstance.put("/admin/settings", {
        defaultPriceStars: Number(settings.defaultPriceStars),
      });
      setSettings(res.data);
      toast.success("Default Stars price saved");
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not save marketplace settings");
    } finally {
      setSavingSettings(false);
    }
  };

  const withBusy = async (id, action) => {
    setBusyId(id);
    try {
      await action();
      await loadAll();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Admin action failed");
    } finally {
      setBusyId("");
    }
  };

  const grantItem = async (item) => {
    const targetUsername = (grantTargets[item._id] || "").trim().replace(/^@/, "");
    if (!targetUsername) {
      toast.error("Enter the SofterGram username to receive this nickname");
      return;
    }
    await withBusy(item._id, async () => {
      await axiosInstance.post(`/admin/usernames/${item._id}/grant`, { targetUsername });
      toast.success(`@${item.username} assigned`);
      setGrantTargets((current) => ({ ...current, [item._id]: "" }));
    });
  };

  const resolveOrder = async (order, action) => {
    await withBusy(order._id, async () => {
      await axiosInstance.post(`/admin/orders/${order._id}/${action}`, {});
      toast.success(action === "approve" ? "Legacy order approved" : "Order rejected");
    });
  };

  const refundOrder = async (order) => {
    await withBusy(order._id, async () => {
      await axiosInstance.post(`/admin/orders/${order._id}/refund`);
      toast.success("Telegram Stars refund completed");
    });
  };

  const updatePrice = async (item) => {
    const entered = window.prompt(
      `New price for @${item.username} (Telegram Stars):`,
      String(item.priceStars || settings.defaultPriceStars)
    );
    if (entered === null) return;
    const priceStars = Number(entered);
    if (!Number.isSafeInteger(priceStars) || priceStars < 1) {
      toast.error("Enter a whole number of Stars");
      return;
    }
    await withBusy(item._id, async () => {
      await axiosInstance.patch(`/admin/usernames/${item._id}`, { priceStars });
      toast.success("Stars price updated");
    });
  };

  const toggleListing = async (item) => {
    const status = item.status === "listed" ? "delisted" : "listed";
    await withBusy(item._id, async () => {
      await axiosInstance.patch(`/admin/usernames/${item._id}`, { status });
      toast.success(status === "listed" ? "Nickname listed" : "Nickname hidden");
    });
  };

  const formatDate = (value) => {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
  };

  const pendingOrders = orders.filter((order) => ["pending_payment", "processing_payment", "refund_required", "pending"].includes(order.status));

  return (
    <main className="container mx-auto max-w-7xl px-4 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-primary"><ShieldCheck size={18} /><span className="text-sm font-semibold">Sonia · Admin</span></div>
          <h1 className="mt-1 text-3xl font-bold">Marketplace administration</h1>
          <p className="mt-1 text-sm text-base-content/60">Manage usernames, Stars prices, buyers, and the permanent sales history.</p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={loadAll} disabled={loading}>
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Accounts", value: stats.users, Icon: Users },
          { label: "Listed usernames", value: stats.listed, Icon: Tag },
          { label: "Completed sales", value: stats.sold, Icon: History },
          { label: "Stars received", value: stats.totalStars, Icon: Star },
        ].map(({ label, value, Icon }) => (
          <div key={label} className="rounded-xl border border-base-300 bg-base-100 p-4">
            <div className="flex items-center gap-2 text-base-content/60"><Icon size={16} /><span className="text-sm">{label}</span></div>
            <p className="mt-2 text-2xl font-bold">{Number(value).toLocaleString()}</p>
          </div>
        ))}
      </div>

      <section className="rounded-xl border border-base-300 bg-base-100 p-5">
        <h2 className="mb-2 text-lg font-semibold">Stars pricing settings</h2>
        <p className="mb-4 text-sm text-base-content/60">Set the default price for new listings. Each username can still have its own Stars price. Telegram sets the actual value of a Star; SofterGram controls only how many Stars a nickname costs.</p>
        <form onSubmit={saveSettings} className="flex flex-wrap items-end gap-3">
          <label className="form-control w-full max-w-xs">
            <span className="label-text mb-1 text-sm">Default price (Stars)</span>
            <input
              className="input input-bordered"
              type="number"
              min="1"
              step="1"
              value={settings.defaultPriceStars}
              onChange={(event) => setSettings({ ...settings, defaultPriceStars: event.target.value })}
              required
            />
          </label>
          <button type="submit" className="btn btn-primary" disabled={savingSettings}>
            {savingSettings ? "Saving..." : "Save default price"}
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-base-300 bg-base-100 p-5">
        <h2 className="mb-4 text-lg font-semibold">Add a nickname to inventory</h2>
        <form onSubmit={createItem} className="grid gap-3 md:grid-cols-4">
          <input className="input input-bordered" placeholder="username" value={form.username} maxLength={25} onChange={(event) => setForm({ ...form, username: event.target.value })} required />
          <input className="input input-bordered" type="number" min="1" step="1" placeholder={`Default ${settings.defaultPriceStars} Stars`} value={form.priceStars} onChange={(event) => setForm({ ...form, priceStars: event.target.value })} />
          <input className="input input-bordered" placeholder="Description (optional)" maxLength={280} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
          <button className="btn btn-primary" type="submit"><UserPlus size={16} /> Add nickname</button>
        </form>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">Orders and payment status</h2>
          <span className="badge badge-outline">{pendingOrders.length} need attention</span>
        </div>
        {orders.length === 0 ? (
          <p className="rounded-xl bg-base-200 p-5 text-sm text-base-content/60">No purchase requests yet.</p>
        ) : orders.map((order) => (
          <article key={order._id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-base-300 bg-base-100 p-4">
            <div className="min-w-0">
              <p className="font-semibold">@{order.collectibleUsernameId?.username || "username"} · {order.priceStars ? `⭐ ${order.priceStars}` : "Legacy order"}</p>
              <p className="text-sm text-base-content/60">
                Buyer: @{order.buyerId?.username || "unknown"}
                {order.buyerId?.telegramUsername ? ` · Telegram @${order.buyerId.telegramUsername}` : ""}
              </p>
              <p className="text-xs text-base-content/40">{order.status} · {formatDate(order.createdAt)}</p>
              {order.status === "refund_required" && <p className="mt-1 text-xs text-error">Payment needs refund review.</p>}
            </div>
            <div className="flex gap-2">
              {(order.status === "pending_payment" || order.status === "pending") && (
                <button className="btn btn-error btn-outline btn-sm" disabled={busyId === order._id} onClick={() => resolveOrder(order, "reject")}>
                  <X size={15} /> Reject / release
                </button>
              )}
              {order.status === "pending" && (
                <button className="btn btn-success btn-sm" disabled={busyId === order._id} onClick={() => resolveOrder(order, "approve")}>
                  <Check size={15} /> Approve legacy
                </button>
              )}
              {order.status === "refund_required" && (
                <button className="btn btn-error btn-sm" disabled={busyId === order._id} onClick={() => refundOrder(order)}>
                  <Ban size={15} /> Retry Stars refund
                </button>
              )}
              {order.invoiceUrl && <a href={order.invoiceUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">Invoice</a>}
            </div>
          </article>
        ))}
        <p className="text-xs text-base-content/50">New Telegram Stars orders are delivered only after Telegram sends a verified successful-payment update. Do not approve a Stars order manually.</p>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2"><History size={19} /><h2 className="text-xl font-semibold">Permanent sales history</h2><span className="badge badge-ghost">{sales.length}</span></div>
        <p className="text-xs text-warning">All Telegram Stars are paid to the SofterGram bot. Seller payouts are not automatic in this version; the seller column is retained for audit/history.</p>
        {sales.length ? (
          <div className="overflow-x-auto rounded-xl border border-base-300 bg-base-100">
            <table className="table table-sm">
              <thead><tr><th>Username</th><th>Buyer</th><th>Seller</th><th>Stars</th><th>Payment ID</th><th>Sold at</th></tr></thead>
              <tbody>
                {sales.map((sale) => (
                  <tr key={sale._id}>
                    <td className="font-semibold">@{sale.username}</td>
                    <td>@{sale.buyerId?.username || "unknown"}</td>
                    <td>{sale.sellerId?.username ? "@" + sale.sellerId.username : "SofterGram"}</td>
                    <td><span className="inline-flex items-center gap-1"><Star size={13} className="text-amber-500" />{sale.amountStars}</span></td>
                    <td className="max-w-36 truncate text-xs" title={sale.telegramPaymentChargeId}>{sale.telegramPaymentChargeId}</td>
                    <td className="text-xs">{formatDate(sale.soldAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-xl bg-base-200 p-5 text-sm text-base-content/60">No successful Stars sales yet. Completed payments will be stored in MongoDB here.</p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Username inventory</h2>
        {items.map((item) => (
          <article key={item._id} className="rounded-xl border border-base-300 bg-base-100 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="break-all text-lg font-bold">@{item.username}</p>
                <p className="inline-flex items-center gap-1 text-sm text-base-content/60"><Star size={13} className="text-amber-500" />{item.priceStars || 100} Stars · {item.status}</p>
                <p className="text-xs text-base-content/50">Owner: {item.ownerId?.username ? "@" + item.ownerId.username : "Marketplace"}{item.reservedBy?.username ? " · Reserved by @" + item.reservedBy.username : ""}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-outline btn-xs" disabled={busyId === item._id || item.status === "reserved"} onClick={() => updatePrice(item)}>Change Stars</button>
                <button className="btn btn-outline btn-xs" disabled={busyId === item._id || item.status === "reserved"} onClick={() => toggleListing(item)}>{item.status === "listed" ? "Hide listing" : "List"}</button>
                <button className="btn btn-error btn-outline btn-xs" disabled={busyId === item._id || item.status === "reserved"} onClick={() => withBusy(item._id, async () => { await axiosInstance.post(`/admin/usernames/${item._id}/revoke`); toast.success("Nickname revoked"); })}><Ban size={13} /> Revoke</button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                className="input input-bordered input-sm max-w-xs"
                placeholder="recipient username"
                value={grantTargets[item._id] || ""}
                onChange={(event) => setGrantTargets((current) => ({ ...current, [item._id]: event.target.value }))}
              />
              <button className="btn btn-primary btn-sm" disabled={busyId === item._id} onClick={() => grantItem(item)}>Grant username</button>
            </div>
          </article>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">All SofterGram users</h2>
        <div className="overflow-x-auto rounded-xl border border-base-300 bg-base-100">
          <table className="table table-sm">
            <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Telegram</th></tr></thead>
            <tbody>
              {users.map((user) => (
                <tr key={user._id}>
                  <td>{user.fullName}</td>
                  <td>@{user.username}</td>
                  <td>{user.role}</td>
                  <td>{user.telegramUsername ? "@" + user.telegramUsername : "Not linked"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
};

export default AdminPage;
