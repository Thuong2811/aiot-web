// src/layouts/AdminLayout.js
import { Link, useLocation } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import {
  getAdminNotifications,
  markAdminNotificationsAsSeen
} from "./adminNotifications";

export default function AdminLayout({ children }) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [adminNotifications, setAdminNotifications] = useState([]);
  const [pendingUserIds, setPendingUserIds] = useState([]);
  const [dangerPondIds, setDangerPondIds] = useState([]);

  const savedUser =
    JSON.parse(localStorage.getItem("userInfo") || "null") ||
    JSON.parse(localStorage.getItem("user") || "{}");

  const adminName =
    savedUser?.name ||
    savedUser?.fullName ||
    savedUser?.username ||
    "Administrator";

  const avatarLetter = adminName ? adminName.charAt(0).toUpperCase() : "A";

  const menuSystem = [
    { path: "/admin/dashboard", name: "Dashboard", icon: "📊" },
    { path: "/admin/alerts", name: "Cảnh báo", icon: "🚨" },
    { path: "/admin/devices", name: "Thiết bị", icon: "📡" },
    { path: "/admin/users", name: "Người dùng", icon: "👥" },
    { path: "/admin/ai", name: "AI Monitor", icon: "🤖" },
    { path: "/admin/system", name: "Cài đặt", icon: "⚙️" }
  ];

  const menuAccount = [
    { path: "/admin/profile", name: "Tài khoản", icon: "👤" }
  ];

  const allMenus = useMemo(
    () => [...menuSystem, ...menuAccount],
    []
  );

  const unreadCount = adminNotifications.filter((item) => !item.read).length;

  const currentPage = useMemo(() => {
    return (
      allMenus.find((item) => location.pathname === item.path) || {
        name: "Quản trị hệ thống"
      }
    );
  }, [location.pathname, allMenus]);

  useEffect(() => {
    const loadNotifications = async () => {
      const result = await getAdminNotifications();

      setAdminNotifications(result.notifications || []);
      setPendingUserIds(result.currentPendingUserIds || []);
      setDangerPondIds(result.currentDangerPondIds || []);
    };

    loadNotifications();

    const timer = setInterval(loadNotifications, 30000);

    return () => clearInterval(timer);
  }, []);

  const handleToggleNotifications = () => {
    const nextOpen = !showNotifications;
    setShowNotifications(nextOpen);

    if (nextOpen) {
      markAdminNotificationsAsSeen({
        pendingUserIds,
        dangerPondIds
      });

      setAdminNotifications((prev) =>
        prev.map((item) => ({ ...item, read: true }))
      );
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    window.location.href = "/";
  };

  const handleMenuEnter = (e) => {
    e.currentTarget.style.background = "rgba(34,197,94,0.18)";
    e.currentTarget.style.color = "#ffffff";
    e.currentTarget.style.transform = "translateX(4px) scale(1.035)";
    e.currentTarget.style.boxShadow = "0 12px 24px rgba(34,197,94,0.18)";
    e.currentTarget.style.borderColor = "rgba(34,197,94,0.35)";
  };

  const handleMenuLeave = (e, active) => {
    e.currentTarget.style.transform = "translateX(0) scale(1)";

    if (active) {
      e.currentTarget.style.background = "rgba(34,197,94,0.14)";
      e.currentTarget.style.color = "#ffffff";
      e.currentTarget.style.boxShadow = "inset 3px 0 0 #22c55e";
      e.currentTarget.style.borderColor = "rgba(34,197,94,0.24)";
      return;
    }

    e.currentTarget.style.background = "transparent";
    e.currentTarget.style.color = "#cbd5e1";
    e.currentTarget.style.boxShadow = "none";
    e.currentTarget.style.borderColor = "transparent";
  };

  return (
    <div style={styles.container}>
      <aside
        style={{
          ...styles.sidebar,
          width: collapsed ? "82px" : "252px"
        }}
      >
        <div style={styles.sidebarTop}>
          <div style={styles.brandArea}>
            <div style={styles.logoBox}>
              <span style={styles.logoText}>SI</span>
            </div>

            {!collapsed && (
              <div style={styles.brandContent}>
                <h2 style={styles.brandName}>Shrimp IoT</h2>
                <p style={styles.brandSub}>Smart Farm Management</p>
              </div>
            )}

            <button
              style={styles.collapseButton}
              onClick={() => setCollapsed(!collapsed)}
              title={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
            >
              {collapsed ? "›" : "‹"}
            </button>
          </div>

          {!collapsed ? (
            <div style={styles.adminCard}>
              <div style={styles.avatarOuter}>
                <div style={styles.avatar}>{avatarLetter}</div>
              </div>

              <h3 style={styles.adminName}>{adminName}</h3>

              <div style={styles.adminRole}>Quản trị viên</div>

              <div style={styles.adminStatus}>
                <span style={styles.adminStatusDot}></span>
                System online
              </div>
            </div>
          ) : (
            <div style={styles.collapsedAvatar}>{avatarLetter}</div>
          )}
        </div>

        <nav style={styles.nav}>
          {!collapsed && <p style={styles.groupLabel}>Hệ thống</p>}

          {menuSystem.map((item) => {
            const active = location.pathname === item.path;

            return (
              <Link
                key={item.path}
                to={item.path}
                title={collapsed ? item.name : ""}
                onMouseEnter={handleMenuEnter}
                onMouseLeave={(e) => handleMenuLeave(e, active)}
                style={{
                  ...styles.navLink,
                  ...(active ? styles.navLinkActive : {}),
                  justifyContent: collapsed ? "center" : "flex-start"
                }}
              >
                <span style={styles.navIcon}>{item.icon}</span>
                {!collapsed && <span>{item.name}</span>}
              </Link>
            );
          })}

          {!collapsed && (
            <>
              <div style={styles.divider} />
              <p style={styles.groupLabel}>Cá nhân</p>
            </>
          )}

          {menuAccount.map((item) => {
            const active = location.pathname === item.path;

            return (
              <Link
                key={item.path}
                to={item.path}
                title={collapsed ? item.name : ""}
                onMouseEnter={handleMenuEnter}
                onMouseLeave={(e) => handleMenuLeave(e, active)}
                style={{
                  ...styles.navLink,
                  ...(active ? styles.navLinkActive : {}),
                  justifyContent: collapsed ? "center" : "flex-start"
                }}
              >
                <span style={styles.navIcon}>{item.icon}</span>
                {!collapsed && <span>{item.name}</span>}
              </Link>
            );
          })}
        </nav>

        <div style={styles.sidebarBottom}>
          <button
            style={{
              ...styles.logout,
              justifyContent: collapsed ? "center" : "flex-start"
            }}
            onClick={handleLogout}
            title="Đăng xuất"
          >
            <span style={styles.navIcon}>↪</span>
            {!collapsed && <span>Đăng xuất</span>}
          </button>
        </div>
      </aside>

      <div style={styles.main}>
        <header style={styles.header}>
          <h3 style={styles.pageTitle}>{currentPage.name}</h3>

          <div style={styles.headerRight}>
            <div style={styles.notificationWrapper}>
              <button
                style={{
                  ...styles.notificationButton,
                  ...(unreadCount > 0 ? styles.notificationButtonActive : {})
                }}
                onClick={handleToggleNotifications}
                title="Thông báo"
              >
                <span style={unreadCount > 0 ? styles.bellShake : {}}>
                  🔔
                </span>

                {unreadCount > 0 && (
                  <span style={styles.notificationCount}>{unreadCount}</span>
                )}
              </button>

              {showNotifications && (
                <div style={styles.notificationPanel}>
                  <div style={styles.notificationHeader}>
                    <h4 style={styles.notificationHeading}>Thông báo</h4>
                    <p style={styles.notificationSub}>
                      {adminNotifications.length > 0
                         ? `${unreadCount} thông báo mới`
                       : "Hệ thống đang ổn định"}
                    </p>
                  </div>

                  {adminNotifications.length === 0 ? (
                    <div style={styles.notificationEmpty}>
                      Không có thông báo mới
                    </div>
                  ) : (
                    adminNotifications.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          ...styles.notificationItem,
                          ...(item.read ? {} : styles.notificationItemUnread)
                        }}
                      >
                        <div
                          style={{
                            ...styles.notificationLevelDot,
                            background:
                              item.level === "danger"
                                ? "#ef4444"
                                : item.level === "warning"
                                ? "#f59e0b"
                                : "#22c55e"
                          }}
                        />

                        <div>
                          <div style={styles.notificationTitle}>
                            {item.title}
                          </div>
                          <div style={styles.notificationMessage}>
                            {item.message}
                          </div>
                          <div style={styles.notificationTime}>
                            {item.time}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div style={styles.onlineBadge}>
              <span style={styles.onlineDot}></span>
              <span>System Online</span>
            </div>

            <div style={styles.headerAvatar}>{avatarLetter}</div>
          </div>
        </header>

        <main style={styles.content}>{children}</main>
      </div>
    </div>
  );
}

const styles = {
  container: {
    display: "flex",
    height: "100vh",
    background: "#f8fafc",
    overflow: "hidden"
  },

  sidebar: {
    background:
      "linear-gradient(180deg, #020617 0%, #0f172a 45%, #111827 100%)",
    color: "white",
    padding: "14px 12px",
    display: "flex",
    flexDirection: "column",
    transition: "width 0.25s ease",
    flexShrink: 0,
    boxShadow: "10px 0 30px rgba(15,23,42,0.24)",
    height: "100vh",
    boxSizing: "border-box",
    overflow: "hidden"
  },

  sidebarTop: {
    flexShrink: 0
  },

  brandArea: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "2px 3px 13px",
    marginBottom: "10px",
    borderBottom: "1px solid rgba(148, 163, 184, 0.16)"
  },

  logoBox: {
    width: "40px",
    height: "40px",
    borderRadius: "14px",
    background: "linear-gradient(135deg, #16a34a, #4ade80)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    boxShadow: "0 10px 22px rgba(34,197,94,0.24)"
  },

  logoText: {
    color: "#ffffff",
    fontSize: "14px",
    fontWeight: "900",
    letterSpacing: "0.04em"
  },

  brandContent: {
    minWidth: 0,
    paddingRight: "18px"
  },

  brandName: {
    margin: 0,
    color: "#ffffff",
    fontSize: "17px",
    fontWeight: "850",
    whiteSpace: "nowrap"
  },

  brandSub: {
    margin: "3px 0 0",
    color: "#94a3b8",
    fontSize: "10.5px",
    fontWeight: "650",
    whiteSpace: "nowrap"
  },

  collapseButton: {
    position: "absolute",
    right: "-2px",
    top: "9px",
    width: "25px",
    height: "25px",
    borderRadius: "8px",
    border: "1px solid rgba(255,255,255,0.16)",
    background: "rgba(255,255,255,0.08)",
    color: "#e2e8f0",
    cursor: "pointer",
    fontSize: "17px",
    fontWeight: "900",
    display: "flex",
    alignItems: "center",
    justifyContent: "center"
  },

  adminCard: {
    padding: "12px 10px",
    borderRadius: "18px",
    background:
      "linear-gradient(180deg, rgba(255,255,255,0.1), rgba(255,255,255,0.045))",
    border: "1px solid rgba(255,255,255,0.1)",
    marginBottom: "12px",
    textAlign: "center",
    boxShadow: "0 12px 24px rgba(0,0,0,0.15)"
  },

  avatarOuter: {
    width: "56px",
    height: "56px",
    borderRadius: "50%",
    margin: "0 auto 8px",
    padding: "3px",
    background: "linear-gradient(135deg, #16a34a, #4ade80)",
    boxShadow: "0 10px 20px rgba(34,197,94,0.22)"
  },

  avatar: {
    width: "100%",
    height: "100%",
    borderRadius: "50%",
    background: "#0f172a",
    border: "2px solid #1e293b",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "21px",
    fontWeight: "900",
    color: "white"
  },

  adminName: {
    margin: 0,
    color: "white",
    fontSize: "14px",
    fontWeight: "850",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis"
  },

  adminRole: {
    margin: "5px auto 7px",
    width: "fit-content",
    padding: "4px 9px",
    borderRadius: "999px",
    background: "rgba(34,197,94,0.13)",
    color: "#bbf7d0",
    fontSize: "11px",
    fontWeight: "800",
    border: "1px solid rgba(34,197,94,0.22)"
  },

  adminStatus: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    color: "#cbd5e1",
    fontSize: "11px",
    fontWeight: "700"
  },

  adminStatusDot: {
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    background: "#22c55e",
    boxShadow: "0 0 8px rgba(34,197,94,0.9)"
  },

  collapsedAvatar: {
    width: "42px",
    height: "42px",
    borderRadius: "50%",
    background: "#1e293b",
    color: "white",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    margin: "0 auto 12px",
    fontWeight: "900",
    border: "1px solid rgba(255,255,255,0.12)"
  },

  nav: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
    flex: 1,
    overflowY: "auto",
    overflowX: "hidden",
    paddingRight: "5px",
    minHeight: 0,
    scrollbarWidth: "thin",
    scrollbarColor: "rgba(34,197,94,0.55) transparent"
  },

  groupLabel: {
    margin: "5px 8px 2px",
    color: "#94a3b8",
    fontSize: "10.5px",
    fontWeight: "850",
    letterSpacing: "0.08em"
  },

  divider: {
    height: "1px",
    background: "rgba(148, 163, 184, 0.16)",
    margin: "7px 4px"
  },

  navLink: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    color: "#cbd5e1",
    textDecoration: "none",
    padding: "10px 12px",
    borderRadius: "14px",
    fontSize: "14px",
    fontWeight: "750",
    transition: "all 0.22s ease",
    border: "1px solid transparent",
    flexShrink: 0,
    transform: "translateX(0) scale(1)",
    willChange: "transform, background, box-shadow"
  },

  navLinkActive: {
    background: "rgba(34,197,94,0.14)",
    color: "white",
    border: "1px solid rgba(34,197,94,0.24)",
    boxShadow: "inset 3px 0 0 #22c55e"
  },

  navIcon: {
    width: "22px",
    textAlign: "center",
    fontSize: "17px",
    flexShrink: 0
  },

  sidebarBottom: {
    flexShrink: 0,
    paddingTop: "10px",
    marginTop: "10px",
    borderTop: "1px solid rgba(148, 163, 184, 0.16)"
  },

  logout: {
    width: "100%",
    border: "1px solid rgba(248,113,113,0.25)",
    borderRadius: "14px",
    padding: "10px 12px",
    background: "rgba(248,113,113,0.06)",
    color: "#fecaca",
    cursor: "pointer",
    fontWeight: "800",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    transition: "all 0.2s ease"
  },

  main: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    height: "100vh"
  },

  header: {
    height: "68px",
    background: "rgba(255,255,255,0.96)",
    borderBottom: "1px solid #e2e8f0",
    padding: "0 26px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexShrink: 0
  },

  pageTitle: {
    margin: 0,
    fontSize: "22px",
    fontWeight: "850",
    color: "#0f172a"
  },

  headerRight: {
    display: "flex",
    alignItems: "center",
    gap: "12px"
  },

  onlineBadge: {
    display: "flex",
    alignItems: "center",
    gap: "7px",
    background: "#f0fdf4",
    color: "#15803d",
    padding: "7px 11px",
    borderRadius: "999px",
    fontSize: "13px",
    fontWeight: "800",
    border: "1px solid #86efac"
  },

  onlineDot: {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    background: "#22c55e"
  },

  headerAvatar: {
    width: "38px",
    height: "38px",
    borderRadius: "50%",
    background: "#166534",
    color: "white",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "850"
  },

  notificationWrapper: {
    position: "relative"
  },

  notificationButton: {
    position: "relative",
    width: "40px",
    height: "40px",
    borderRadius: "50%",
    border: "1px solid #bbf7d0",
    background: "#f0fdf4",
    color: "#166534",
    cursor: "pointer",
    fontSize: "18px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 8px 18px rgba(34,197,94,0.12)"
  },

  notificationButtonActive: {
    animation: "bellPulse 1.5s infinite",
    boxShadow: "0 0 0 6px rgba(34,197,94,0.12)"
  },

  bellShake: {
    display: "inline-block",
    animation: "bellShake 0.9s infinite"
  },

  notificationCount: {
    position: "absolute",
    top: "-5px",
    right: "-5px",
    minWidth: "18px",
    height: "18px",
    padding: "0 5px",
    borderRadius: "999px",
    background: "#ef4444",
    color: "white",
    fontSize: "11px",
    fontWeight: "900",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    border: "2px solid white"
  },

  notificationPanel: {
    position: "absolute",
    top: "48px",
    right: 0,
    width: "340px",
    background: "white",
    borderRadius: "18px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 20px 45px rgba(15,23,42,0.18)",
    zIndex: 50,
    overflow: "hidden"
  },

  notificationHeader: {
    padding: "15px 16px",
    borderBottom: "1px solid #e2e8f0",
    background: "#f8fafc"
  },

  notificationHeading: {
    margin: 0,
    fontSize: "15px",
    fontWeight: "900",
    color: "#0f172a"
  },

  notificationSub: {
    margin: "4px 0 0",
    fontSize: "12px",
    color: "#64748b",
    fontWeight: "700"
  },

  notificationItem: {
    display: "flex",
    gap: "10px",
    padding: "13px 16px",
    borderBottom: "1px solid #f1f5f9",
    background: "white"
  },

  notificationItemUnread: {
    background: "#f0fdf4"
  },

  notificationLevelDot: {
    width: "9px",
    height: "9px",
    borderRadius: "50%",
    marginTop: "5px",
    flexShrink: 0
  },

  notificationTitle: {
    fontSize: "13px",
    fontWeight: "900",
    color: "#0f172a",
    marginBottom: "3px"
  },

  notificationMessage: {
    fontSize: "12px",
    color: "#475569",
    lineHeight: "1.4"
  },

  notificationTime: {
    marginTop: "5px",
    fontSize: "11px",
    color: "#94a3b8",
    fontWeight: "700"
  },

  notificationEmpty: {
    padding: "18px",
    textAlign: "center",
    color: "#64748b",
    fontSize: "13px",
    fontWeight: "700"
  },

  content: {
    flex: 1,
    padding: "24px",
    overflowY: "auto",
    minHeight: 0,
    boxSizing: "border-box"
  }
};