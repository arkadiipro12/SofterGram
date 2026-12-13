import { useCallback, useEffect, useState } from "react";
import { RefreshCw, ShieldCheck, UserPlus, Ban, Check, X } from "lucide-react";
import toast from "react-hot-toast";
import { axiosInstance } from "../lib/axios";

const AdminPage = () => {
  const [items, setItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ username: "", priceTon: "5", description: "" });
  const [grantTargets, setGrantTargets] = useState({});
  const [busyId, setBusyId] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [inventoryRes, ordersRes, usersRes] = await Promise.all([
        axiosInstance.get("/admin/usernames"),
        axiosInstance.get("/admin/orders"),
        axiosInstance.get("/admin/users"),
      ]);
      setItems(inventoryRes.data || []);
      setOrders(ordersRes.data || []);
      setUsers(usersRes.data || []);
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
        priceTon: Number(form.priceTon),
      });
      setForm({ username: "", priceTon: "5", description: "" });
      toast.success("Username added to marketplace");
      await loadAll();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not add username");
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
      toast.success(action === "approve" ? "Order approved and username assigned" : "Order rejected");
    });
  };

  const updatePrice = async (item) => {
    const entered = window.prompt(`New price for @${item.username} (TON):`, String(item.priceTon));
    if (entered === null) return;
    await withBusy(item._id, async () => {
      await axiosInstance.patch(`/admin/usernames/${item._id}`, { priceTon: Number(entered) });
      toast.success("Price updated");
    });
  };

  return (
    <main className="container mx-auto max-w-6xl px-4 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-primary"><ShieldCheck size={18} /><span className="text-sm font-semibold">Sonia · Admin</span></div>
          <h1 className="mt-1 text-3xl font-bold">Marketplace administration</h1>
          <p className="mt-1 text-sm text-base-content/60">Issue, price, grant and revoke SofterGram collectible nicknames.</p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={loadAll} disabled={loading}>
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      <section className="rounded-xl border border-base-300 bg-base-100 p-5">
        <h2 className="mb-4 text-lg font-semibold">Add a nickname to inventory</h2>
        <form onSubmit={createItem} className="grid gap-3 md:grid-cols-4">
          <input className="input input-bordered" placeholder="username" value={form.username} maxLength={25} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
          <input className="input input-bordered" type="number" min="0.01" step="0.01" placeholder="Price in TON" value={form.priceTon} onChange={(e) => setForm({ ...form, priceTon: e.target.value })} required />
          <input className="input input-bordered md:col-span-1" placeholder="Description (optional)" maxLength={280} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <button className="btn btn-primary" type="submit"><UserPlus size={16} /> Add for sale</button>
        </form>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Purchase requests</h2><span className="badge badge-outline">{orders.filter((order) => order.status === "pending").length} pending</span></div>
        {orders.length === 0 ? (
          <p className="rounded-xl bg-base-200 p-5 text-sm text-base-content/60">No orders yet.</p>
        ) : orders.map((order) => (
          <article key={order._id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-base-300 bg-base-100 p-4">
            <div>
              <p className="font-semibold">@{order.collectibleUsernameId?.username || "deleted"} · {Number(order.priceTon).toLocaleString()} TON</p>
              <p className="text-sm text-base-content/60">Buyer: @{order.buyerId?.username || "unknown"} · Status: {order.status}</p>
              <p className="text-xs text-base-content/40">{new Date(order.createdAt).toLocaleString()}</p>
            </div>
            {order.status === "pending" && (
              <div className="flex gap-2">
                <button className="btn btn-success btn-sm" disabled={busyId === order._id} onClick={() => resolveOrder(order, "approve")}><Check size={15} /> Confirm paid</button>
                <button className="btn btn-error btn-outline btn-sm" disabled={busyId === order._id} onClick={() => resolveOrder(order, "reject")}><X size={15} /> Reject</button>
              </div>
            )}
          </article>
        ))}
        <p className="text-xs text-warning">Approve only after you have independently verified payment. This version does not verify TON transactions automatically.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Username inventory</h2>
        {items.map((item) => (
          <article key={item._id} className="rounded-xl border border-base-300 bg-base-100 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-lg font-bold">@{item.username}</p>
                <p className="text-sm text-base-content/60">{item.priceTon} TON · {item.status}</p>
                <p className="text-xs text-base-content/50">Owner: {item.ownerId?.username ? "@" + item.ownerId.username : "Marketplace"}{item.reservedBy?.username ? " · Reserved by @" + item.reservedBy.username : ""}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-outline btn-xs" disabled={busyId === item._id} onClick={() => updatePrice(item)}>Change price</button>
                <button className="btn btn-error btn-outline btn-xs" disabled={busyId === item._id || item.status === "reserved"} onClick={() => withBusy(item._id, async () => { await axiosInstance.post(`/admin/usernames/${item._id}/revoke`); toast.success("Nickname revoked"); })}><Ban size={13} /> Revoke</button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                className="input input-bordered input-sm max-w-xs"
                placeholder="recipient username"
                value={grantTargets[item._id] || ""}
                onChange={(e) => setGrantTargets((current) => ({ ...current, [item._id]: e.target.value }))}
              />
              <button className="btn btn-primary btn-sm" disabled={busyId === item._id} onClick={() => grantItem(item)}>Grant username</button>
            </div>
          </article>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">SofterGram users</h2>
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
