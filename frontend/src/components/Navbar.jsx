import { Link } from "react-router-dom";
import { useAuthStore } from "../store/useAuthStore";
import { LogOut, MessageSquare, Settings, User, ShoppingBag, ShieldCheck, ChevronDown, Plus, UserRoundPlus, Sun, Moon } from "lucide-react";
import { useThemeStore } from "../store/useThemeStore";

const Navbar = () => {
  const {
    logout,
    authUser,
    accounts,
    activeAccountId,
    switchAccount,
  } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();

  return (
    <header className="bg-base-100 border-b border-base-300 fixed w-full top-0 z-40 backdrop-blur-lg bg-base-100/80">
      <div className="container mx-auto px-4 h-16">
        <div className="flex items-center justify-between h-full gap-2">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <Link to="/" className="flex shrink-0 items-center gap-2.5 hover:opacity-80 transition-all">
              <div className="size-9 rounded-lg bg-primary/10 flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-primary" />
              </div>
              <h1 className="text-lg font-bold">SofterGram</h1>
            </Link>
            <Link to="/marketplace" className="btn btn-ghost btn-sm gap-2">
              <ShoppingBag size={16} />
              <span>Marketplace</span>
            </Link>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="btn btn-ghost btn-circle btn-sm transition-transform duration-300 hover:rotate-12"
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              title={theme === "dark" ? "Light theme" : "Dark theme"}
            >
              {theme === "dark" ? <Moon size={19} className="transition-transform duration-300" /> : <Sun size={19} className="transition-transform duration-300" />}
            </button>
            {authUser ? (
              <>
                {authUser.role === "admin" && (
                  <Link to="/admin" className="btn btn-ghost btn-sm gap-2">
                    <ShieldCheck size={16} />
                    <span className="hidden sm:inline">Admin</span>
                  </Link>
                )}
                <Link to="/settings" className="btn btn-ghost btn-sm gap-2">
                  <Settings className="w-4 h-4" />
                  <span className="hidden sm:inline">Settings</span>
                </Link>
                <Link to="/profile" className="btn btn-ghost btn-sm gap-2">
                  <User className="size-5" />
                  <span className="hidden sm:inline">Profile</span>
                </Link>

                <details className="dropdown dropdown-end">
                  <summary className="btn btn-sm btn-outline max-w-44 gap-2">
                    <span className="truncate">@{authUser.username}</span>
                    <ChevronDown size={14} />
                  </summary>
                  <ul className="menu dropdown-content z-[60] mt-2 w-64 rounded-box border border-base-300 bg-base-100 p-2 shadow-xl">
                    <li className="menu-title"><span>Accounts on this browser</span></li>
                    {accounts.map((account) => (
                      <li key={account._id}>
                        <button
                          type="button"
                          className={account._id === activeAccountId ? "active" : ""}
                          onClick={() => {
                            switchAccount(account._id);
                            const details = document.activeElement?.closest("details");
                            details?.removeAttribute("open");
                          }}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate">@{account.username}</span>
                            <span className="block truncate text-xs opacity-60">{account.fullName}</span>
                          </span>
                          {account._id === activeAccountId && <span className="text-xs">Active</span>}
                        </button>
                      </li>
                    ))}
                    <div className="my-1 border-t border-base-300" />
                    <li><Link to="/login?add=1"><Plus size={15} /> Add existing account</Link></li>
                    <li><Link to="/signup?add=1"><UserRoundPlus size={15} /> Create another account</Link></li>
                    <li>
                      <button type="button" onClick={logout}>
                        <LogOut size={15} /> Log out current account
                      </button>
                    </li>
                  </ul>
                </details>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm">Log in</Link>
                <Link to="/signup" className="btn btn-primary btn-sm">Sign up</Link>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
