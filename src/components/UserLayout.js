import { Link, useLocation } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import UserChatBox from "./UserChatBox";
import { DEVICE_ID, subscribeDeviceRealtime } from "../api";

import {
  getUserNotifications,
  markUserNotificationsAsSeen,
} from "./userNotifications";

export default function UserLayout({ children }) {
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [showNotifications, setShowNotifications] = useState(false);
  const showNotificationsRef = useRef(false);
  const [userNotifications, setUserNotifications] = useState([]);
  const [dangerPondIds, setDangerPondIds] = useState([]);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const savedUser =
    JSON.parse(localStorage.getItem("userInfo") || "null") ||
    JSON.parse(localStorage.getItem("user") || "{}");

  const userName =
    savedUser?.name ||
    savedUser?.fullName ||
    savedUser?.username ||
    "Người nuôi";

  const avatarLetter = userName ? userName.charAt(0).toUpperCase() : "U";

  const menuMain = useMemo(
    () => [
      { path: "/user/dashboard", name: "Trang chủ", icon: "🏠" },
      { path: "/user/control", name: "Thiết bị", icon: "⚙️" },
      { path: "/user/monitoring", name: "Giám sát AI", icon: "📡" },
      { path: "/user/history", name: "Dữ liệu", icon: "📊" },
    ],
    []
  );

  const menuAccount = useMemo(
    () => [{ path: "/user/account", name: "Tài khoản", icon: "👤" }],
    []
  );

  const menuItems = useMemo(
    () => [...menuMain, ...menuAccount],
    [menuMain, menuAccount]
  );

  const unreadCount = userNotifications.filter((item) => !item.read).length;

  const currentPage = useMemo(() => {
    return (
      menuItems.find((item) => location.pathname === item.path) || {
        name: "Trang người dùng",
      }
    );
  }, [location.pathname, menuItems]);

  const effectiveCollapsed = isMobile ? true : collapsed;

  useEffect(() => {
    let mounted = true;

    const loadNotifications = async () => {
      const result = await getUserNotifications();

      if (!mounted) return;

      setUserNotifications(result.notifications || []);
      setDangerPondIds(result.currentDangerPondIds || []);
    };

    loadNotifications();

    const unsubscribe = subscribeDeviceRealtime(DEVICE_ID, {
      onReading: (reading) => {
        if (!mounted) return;

        const alerts = buildReadingNotifications(reading).map((item) => ({
          ...item,
          read: showNotificationsRef.current,
        }));

        if (alerts.length === 0) return;

        setUserNotifications((prev) => {
          const next = [...alerts, ...prev];
          const unique = [];
          const seen = new Set();

          for (const item of next) {
            if (seen.has(item.id)) continue;

            seen.add(item.id);
            unique.push(item);
          }

          return unique.slice(0, 20);
        });
      },
    });

    return () => {
      mounted = false;
      unsubscribe?.();
    };
  }, []);

  const handleToggleNotifications = () => {
    const nextOpen = !showNotifications;

    setShowNotifications(nextOpen);
    showNotificationsRef.current = nextOpen;

    if (nextOpen) {
      markUserNotificationsAsSeen({
        dangerPondIds,
      });

      setUserNotifications((prev) =>
        prev.map((item) => ({ ...item, read: true }))
      );
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    window.location.href = "/";
  };

  const handleMenuEnter = (e) => {
    if (isMobile) return;

    e.currentTarget.style.background = "rgba(34,197,94,0.18)";
    e.currentTarget.style.color = "#ffffff";
    e.currentTarget.style.transform = "translateX(4px) scale(1.035)";
    e.currentTarget.style.boxShadow = "0 12px 24px rgba(34,197,94,0.18)";
    e.currentTarget.style.borderColor = "rgba(34,197,94,0.35)";
  };

  const handleMenuLeave = (e, active) => {
    if (isMobile) return;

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
    <div
      style={{
        ...styles.container,
        ...(isMobile ? styles.containerMobile : {}),
      }}
    >
      <aside
        style={{
          ...styles.sidebar,
          width: effectiveCollapsed ? "82px" : "252px",
          ...(isMobile ? styles.sidebarMobile : {}),
        }}
      >
        <div
          style={{
            ...styles.sidebarTop,
            ...(isMobile ? styles.sidebarTopMobile : {}),
          }}
        >
          <div
            style={{
              ...styles.brandArea,
              ...(isMobile ? styles.brandAreaMobile : {}),
            }}
          >
            <div style={styles.logoBox}>
              <span style={styles.logoText}>SI</span>
            </div>

            {!effectiveCollapsed && (
              <div style={styles.brandContent}>
                <h2 style={styles.brandName}>Shrimp IoT</h2>
                <p style={styles.brandSub}>Smart Farm Management</p>
              </div>
            )}

            {!isMobile && (
              <button
                style={styles.collapseButton}
                onClick={() => setCollapsed(!collapsed)}
                title={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
              >
                {collapsed ? "›" : "‹"}
              </button>
            )}
          </div>

          {!isMobile &&
            (!effectiveCollapsed ? (
              <div style={styles.userCard}>
                <div style={styles.avatarOuter}>
                  <div style={styles.avatar}>{avatarLetter}</div>
                </div>

                <h3 style={styles.userName}>{userName}</h3>

                <div style={styles.userRole}>Người nuôi</div>

                <div style={styles.userStatus}>
                  <span style={styles.userStatusDot}></span>
                  Đang hoạt động
                </div>
              </div>
            ) : (
              <div style={styles.collapsedAvatar}>{avatarLetter}</div>
            ))}
        </div>

        <nav
          style={{
            ...styles.nav,
            ...(isMobile ? styles.navMobile : {}),
          }}
        >
          {!effectiveCollapsed && !isMobile && (
            <p style={styles.groupLabel}>Hệ thống</p>
          )}

          {menuMain.map((item) => {
            const active = location.pathname === item.path;

            return (
              <Link
                key={item.path}
                to={item.path}
                title={item.name}
                onMouseEnter={handleMenuEnter}
                onMouseLeave={(e) => handleMenuLeave(e, active)}
                style={{
                  ...styles.navLink,
                  ...(active ? styles.navLinkActive : {}),
                  ...(isMobile ? styles.navLinkMobile : {}),
                  justifyContent: effectiveCollapsed ? "center" : "flex-start",
                }}
              >
                <span style={styles.navIcon}>{item.icon}</span>
                {!effectiveCollapsed && <span>{item.name}</span>}
              </Link>
            );
          })}

          {!effectiveCollapsed && !isMobile && (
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
                title={item.name}
                onMouseEnter={handleMenuEnter}
                onMouseLeave={(e) => handleMenuLeave(e, active)}
                style={{
                  ...styles.navLink,
                  ...(active ? styles.navLinkActive : {}),
                  ...(isMobile ? styles.navLinkMobile : {}),
                  justifyContent: effectiveCollapsed ? "center" : "flex-start",
                }}
              >
                <span style={styles.navIcon}>{item.icon}</span>
                {!effectiveCollapsed && <span>{item.name}</span>}
              </Link>
            );
          })}
        </nav>

        {!isMobile && (
          <div style={styles.sidebarBottom}>
            <button
              style={{
                ...styles.logout,
                justifyContent: effectiveCollapsed ? "center" : "flex-start",
              }}
              onClick={handleLogout}
              title="Đăng xuất"
            >
              <span style={styles.navIcon}>↪</span>
              {!effectiveCollapsed && <span>Đăng xuất</span>}
            </button>
          </div>
        )}
      </aside>

      <div
        style={{
          ...styles.main,
          ...(isMobile ? styles.mainMobile : {}),
        }}
      >
        <header
          style={{
            ...styles.header,
            ...(isMobile ? styles.headerMobile : {}),
          }}
        >
          <h3
            style={{
              ...styles.pageTitle,
              ...(isMobile ? styles.pageTitleMobile : {}),
            }}
          >
            {currentPage.name}
          </h3>

          <div
            style={{
              ...styles.headerRight,
              ...(isMobile ? styles.headerRightMobile : {}),
            }}
          >
            <div style={styles.notificationWrapper}>
              <button
                style={{
                  ...styles.notificationButton,
                  ...(unreadCount > 0 ? styles.notificationButtonActive : {}),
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
                <div
                  style={{
                    ...styles.notificationPanel,
                    ...(isMobile ? styles.notificationPanelMobile : {}),
                  }}
                >
                  <div style={styles.notificationHeader}>
                    <h4 style={styles.notificationHeading}>
                      Cảnh báo ao nuôi
                    </h4>
                    <p style={styles.notificationSub}>
                      {userNotifications.length > 0
                        ? `${unreadCount} thông báo mới`
                        : "Môi trường đang ổn định"}
                    </p>
                  </div>

                  {userNotifications.length === 0 ? (
                    <div style={styles.notificationEmpty}>
                      Chưa có cảnh báo mới
                    </div>
                  ) : (
                    userNotifications.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          ...styles.notificationItem,
                          ...(item.read ? {} : styles.notificationItemUnread),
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
                                : "#22c55e",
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

            {!isMobile && (
              <div style={styles.onlineBadge}>
                <span style={styles.onlineDot}></span>
                <span>Online</span>
              </div>
            )}

            <button
              type="button"
              onClick={isMobile ? handleLogout : undefined}
              style={styles.headerAvatar}
              title={isMobile ? "Đăng xuất" : userName}
            >
              {avatarLetter}
            </button>
          </div>
        </header>

        <main
          style={{
            ...styles.content,
            ...(isMobile ? styles.contentMobile : {}),
          }}
        >
          {children}
        </main>
      </div>

      <UserChatBox />
    </div>
  );
}

function buildReadingNotifications(reading) {
  if (!reading || reading.status === "NO_DATA") return [];

  const deviceId = reading.deviceId || DEVICE_ID;
  const readingId = reading.id || reading.latestReadingId || Date.now();
  const time = reading.createdAt || reading.fullTime || "Vừa xong";

  const notifications = [];

  const temp = Number(reading.temperature);
  const ph = Number(reading.ph);
  const salinity = Number(reading.salinity);
  const oxygen = Number(
    reading.dissolvedOxygen ?? reading.oxygen ?? reading.doValue
  );

  if (!Number.isNaN(temp) && (temp < 18 || temp > 33)) {
    notifications.push(
      makeReadingNotification({
        alertType: temp > 33 ? "TEMP_HIGH" : "TEMP_LOW",
        title: temp > 33 ? "Nhiệt độ cao" : "Nhiệt độ thấp",
        message: `Nhiệt độ hiện tại ${temp.toFixed(
          2
        )}°C vượt ngưỡng an toàn.`,
        deviceId,
        readingId,
        time,
        level: "danger",
      })
    );
  }

  if (!Number.isNaN(ph) && (ph < 7 || ph > 9)) {
    notifications.push(
      makeReadingNotification({
        alertType: ph > 9 ? "PH_HIGH" : "PH_LOW",
        title: ph > 9 ? "pH cao" : "pH thấp",
        message: `pH hiện tại ${ph.toFixed(2)} vượt ngưỡng an toàn.`,
        deviceId,
        readingId,
        time,
        level: "danger",
      })
    );
  }

  if (!Number.isNaN(salinity) && (salinity < 5 || salinity > 35)) {
    notifications.push(
      makeReadingNotification({
        alertType: salinity > 35 ? "SALINITY_HIGH" : "SALINITY_LOW",
        title: salinity > 35 ? "Độ mặn cao" : "Độ mặn thấp",
        message: `Độ mặn hiện tại ${salinity.toFixed(
          2
        )}‰ vượt ngưỡng an toàn.`,
        deviceId,
        readingId,
        time,
        level: "danger",
      })
    );
  }

  if (!Number.isNaN(oxygen) && oxygen < 3.5) {
    notifications.push(
      makeReadingNotification({
        alertType: "DO_LOW",
        title: "Oxy hòa tan thấp",
        message: `Oxy hòa tan hiện tại ${oxygen.toFixed(
          2
        )} mg/L thấp hơn ngưỡng an toàn.`,
        deviceId,
        readingId,
        time,
        level: "danger",
      })
    );
  }

  return notifications;
}

function makeReadingNotification({
  alertType,
  title,
  message,
  deviceId,
  readingId,
  time,
  level,
}) {
  return {
    id: `${alertType}-${deviceId}-${readingId}`,
    title: `Cảnh báo: ${title}`,
    message: `${message} (Thiết bị: ${deviceId})`,
    level,
    time,
    read: false,
    link: `/user/monitoring?deviceId=${deviceId}`,
    raw: {
      alertType,
      deviceId,
      readingId,
    },
  };
}

const styles = {
  container: {
    display: "flex",
    height: "100vh",
    background: "#f8fafc",
    overflow: "hidden",
  },

  containerMobile: {
    flexDirection: "column",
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
    overflow: "hidden",
  },

  sidebarMobile: {
    width: "100%",
    height: "68px",
    minHeight: "68px",
    padding: "8px 10px",
    flexDirection: "row",
    alignItems: "center",
    gap: "8px",
    boxShadow: "0 8px 24px rgba(15,23,42,0.18)",
    overflowX: "auto",
    overflowY: "hidden",
  },

  sidebarTop: {
    flexShrink: 0,
  },

  sidebarTopMobile: {
    display: "flex",
    alignItems: "center",
    flexShrink: 0,
  },

  brandArea: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "2px 3px 13px",
    marginBottom: "10px",
    borderBottom: "1px solid rgba(148, 163, 184, 0.16)",
  },

  brandAreaMobile: {
    padding: 0,
    marginBottom: 0,
    borderBottom: "none",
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
    boxShadow: "0 10px 22px rgba(34,197,94,0.24)",
  },

  logoText: {
    color: "#ffffff",
    fontSize: "14px",
    fontWeight: "900",
    letterSpacing: "0.04em",
  },

  brandContent: {
    minWidth: 0,
    paddingRight: "18px",
  },

  brandName: {
    margin: 0,
    color: "#ffffff",
    fontSize: "17px",
    fontWeight: "850",
    whiteSpace: "nowrap",
  },

  brandSub: {
    margin: "3px 0 0",
    color: "#94a3b8",
    fontSize: "10.5px",
    fontWeight: "650",
    whiteSpace: "nowrap",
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
    justifyContent: "center",
  },

  userCard: {
    padding: "12px 10px",
    borderRadius: "18px",
    background:
      "linear-gradient(180deg, rgba(255,255,255,0.1), rgba(255,255,255,0.045))",
    border: "1px solid rgba(255,255,255,0.1)",
    marginBottom: "12px",
    textAlign: "center",
    boxShadow: "0 12px 24px rgba(0,0,0,0.15)",
  },

  avatarOuter: {
    width: "56px",
    height: "56px",
    borderRadius: "50%",
    margin: "0 auto 8px",
    padding: "3px",
    background: "linear-gradient(135deg, #16a34a, #4ade80)",
    boxShadow: "0 10px 20px rgba(34,197,94,0.22)",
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
    color: "white",
  },

  userName: {
    margin: 0,
    color: "white",
    fontSize: "14px",
    fontWeight: "850",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },

  userRole: {
    margin: "5px auto 7px",
    width: "fit-content",
    padding: "4px 9px",
    borderRadius: "999px",
    background: "rgba(34,197,94,0.13)",
    color: "#bbf7d0",
    fontSize: "11px",
    fontWeight: "800",
    border: "1px solid rgba(34,197,94,0.22)",
  },

  userStatus: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    color: "#cbd5e1",
    fontSize: "11px",
    fontWeight: "700",
  },

  userStatusDot: {
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    background: "#22c55e",
    boxShadow: "0 0 8px rgba(34,197,94,0.9)",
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
    border: "1px solid rgba(255,255,255,0.12)",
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
    scrollbarColor: "rgba(34,197,94,0.55) transparent",
  },

  navMobile: {
    flexDirection: "row",
    alignItems: "center",
    overflowX: "auto",
    overflowY: "hidden",
    paddingRight: 0,
    minHeight: "auto",
    gap: "8px",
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
    willChange: "transform, background, box-shadow",
  },

  navLinkMobile: {
    width: "42px",
    height: "42px",
    padding: 0,
    borderRadius: "14px",
  },

  navLinkActive: {
    background: "rgba(34,197,94,0.14)",
    color: "white",
    border: "1px solid rgba(34,197,94,0.24)",
    boxShadow: "inset 3px 0 0 #22c55e",
  },

  navIcon: {
    width: "22px",
    textAlign: "center",
    fontSize: "17px",
    flexShrink: 0,
  },

  sidebarBottom: {
    flexShrink: 0,
    paddingTop: "10px",
    marginTop: "10px",
    borderTop: "1px solid rgba(148, 163, 184, 0.16)",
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
    transition: "all 0.2s ease",
  },

  main: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    height: "100vh",
  },

  mainMobile: {
    height: "calc(100vh - 68px)",
    width: "100%",
  },

  header: {
    height: "68px",
    background: "rgba(255,255,255,0.96)",
    borderBottom: "1px solid #e2e8f0",
    padding: "0 26px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexShrink: 0,
  },

  headerMobile: {
    height: "60px",
    padding: "0 14px",
  },

  pageTitle: {
    margin: 0,
    fontSize: "22px",
    fontWeight: "850",
    color: "#0f172a",
  },

  pageTitleMobile: {
    fontSize: "17px",
    maxWidth: "170px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },

  headerRight: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },

  headerRightMobile: {
    gap: "8px",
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
    border: "1px solid #86efac",
  },

  onlineDot: {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    background: "#22c55e",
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
    fontWeight: "850",
    border: "none",
    cursor: "pointer",
  },

  notificationWrapper: {
    position: "relative",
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
    boxShadow: "0 8px 18px rgba(34,197,94,0.12)",
  },

  notificationButtonActive: {
    animation: "bellPulse 1.5s infinite",
    boxShadow: "0 0 0 6px rgba(34,197,94,0.12)",
  },

  bellShake: {
    display: "inline-block",
    animation: "bellShake 0.9s infinite",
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
    border: "2px solid white",
  },

  notificationPanel: {
    position: "absolute",
    top: "48px",
    right: 0,
    width: "340px",
    maxHeight: "420px",
    overflowY: "auto",
    background: "white",
    borderRadius: "18px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 20px 45px rgba(15,23,42,0.18)",
    zIndex: 50,
  },

  notificationPanelMobile: {
    position: "fixed",
    top: "132px",
    left: "12px",
    right: "12px",
    width: "auto",
    maxHeight: "65vh",
    zIndex: 999,
  },

  notificationHeader: {
    padding: "15px 16px",
    borderBottom: "1px solid #e2e8f0",
    background: "#f8fafc",
  },

  notificationHeading: {
    margin: 0,
    fontSize: "15px",
    fontWeight: "900",
    color: "#0f172a",
  },

  notificationSub: {
    margin: "4px 0 0",
    fontSize: "12px",
    color: "#64748b",
    fontWeight: "700",
  },

  notificationItem: {
    display: "flex",
    gap: "10px",
    padding: "13px 16px",
    borderBottom: "1px solid #f1f5f9",
    background: "white",
  },

  notificationItemUnread: {
    background: "#f0fdf4",
  },

  notificationLevelDot: {
    width: "9px",
    height: "9px",
    borderRadius: "50%",
    marginTop: "5px",
    flexShrink: 0,
  },

  notificationTitle: {
    fontSize: "13px",
    fontWeight: "900",
    color: "#0f172a",
    marginBottom: "3px",
  },

  notificationMessage: {
    fontSize: "12px",
    color: "#475569",
    lineHeight: "1.4",
  },

  notificationTime: {
    marginTop: "5px",
    fontSize: "11px",
    color: "#94a3b8",
    fontWeight: "700",
  },

  notificationEmpty: {
    padding: "18px",
    textAlign: "center",
    color: "#64748b",
    fontSize: "13px",
    fontWeight: "700",
  },

  groupLabel: {
    margin: "5px 8px 2px",
    color: "#94a3b8",
    fontSize: "10.5px",
    fontWeight: "850",
    letterSpacing: "0.08em",
  },

  divider: {
    height: "1px",
    background: "rgba(148, 163, 184, 0.16)",
    margin: "7px 4px",
  },

  content: {
    flex: 1,
    padding: "24px",
    overflowY: "auto",
    minHeight: 0,
    boxSizing: "border-box",
  },

  contentMobile: {
    padding: "14px",
  },
};