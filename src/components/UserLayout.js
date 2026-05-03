import { Link, useLocation } from "react-router-dom";
import { useState } from "react";

export default function UserLayout({ children }) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  // MENU HE THONG
  const menuMain = [
    { path: "/user/dashboard", name: "Trang chu", icon: "🏠" },
    { path: "/user/control", name: "Thiet bi", icon: "⚙️" },
    { path: "/user/monitoring", name: "Giam sat", icon: "📡" },
    { path: "/user/history", name: "Du lieu", icon: "📊" }
  ];

  // MENU CA NHAN
  const menuAccount = [
    { path: "/user/account", name: "Tai khoan", icon: "👤" }
  ];

  return (
    <div style={{ display: "flex", height: "100vh" }}>

      {/* SIDEBAR */}
      <div
        style={{
          ...styles.sidebar,
          width: collapsed ? "70px" : "230px"
        }}
      >

        {/* TOGGLE */}
        <div style={styles.toggle} onClick={() => setCollapsed(!collapsed)}>
          ☰
        </div>

        {/* LOGO */}
        {!collapsed && (
          <div>
            <h2 style={styles.logo}>AIoT</h2>
            <p style={styles.sub}>He thong giam sat</p>
          </div>
        )}

        {/* USER */}
        {!collapsed && (
          <div style={styles.userBox}>
            <div style={styles.avatar}>U</div>
            <div>
              <p style={{ margin: 0 }}>User</p>
              <small style={{ opacity: 0.6 }}>Dang hoat dong</small>
            </div>
          </div>
        )}

        {/* MENU */}
        <nav style={{ marginTop: "20px" }}>

          {/* HE THONG */}
          {!collapsed && <p style={styles.group}>HE THONG</p>}

          {menuMain.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              style={{
                ...styles.link,
                justifyContent: collapsed ? "center" : "flex-start",
                background:
                  location.pathname === item.path
                    ? "#22c55e"
                    : "transparent",
                fontWeight:
                  location.pathname === item.path ? "bold" : "normal"
              }}
              onMouseOver={(e) =>
                (e.currentTarget.style.background = "#334155")
              }
              onMouseOut={(e) =>
                (e.currentTarget.style.background =
                  location.pathname === item.path
                    ? "#22c55e"
                    : "transparent")
              }
            >
              <span style={styles.icon}>{item.icon}</span>
              {!collapsed && item.name}
            </Link>
          ))}

          {/* GACH NGAN */}
          {!collapsed && <hr style={styles.divider} />}

          {/* CA NHAN */}
          {!collapsed && <p style={styles.group}>CA NHAN</p>}

          {menuAccount.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              style={styles.link}
            >
              <span style={styles.icon}>{item.icon}</span>
              {!collapsed && item.name}
            </Link>
          ))}
        </nav>

        {/* LOGOUT */}
        {!collapsed && (
          <button
            style={styles.logout}
            onClick={() => {
              localStorage.clear();
              window.location.href = "/";
            }}
          >
            Dang xuat
          </button>
        )}
      </div>

      {/* MAIN */}
      <div style={styles.main}>
        <div style={styles.header}>
          <div>
            <h3 style={{ margin: 0 }}>Tai khoan ca nhan cua ban</h3>
            <p style={styles.subHeader}>
              He thong giam sat moi truong nuoi
            </p>
          </div>

          <div style={styles.userMini}>U</div>
        </div>

        {children}
      </div>
    </div>
  );
}

const styles = {
  sidebar: {
    background: "#0f172a",
    color: "white",
    padding: "15px",
    display: "flex",
    flexDirection: "column",
    transition: "0.3s"
  },

  toggle: {
    cursor: "pointer",
    marginBottom: "15px",
    fontSize: "18px"
  },

  logo: {
    textAlign: "center",
    margin: 0
  },

  sub: {
    textAlign: "center",
    fontSize: "12px",
    opacity: 0.6,
    marginBottom: "15px"
  },

  userBox: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "8px",
    background: "#1e293b",
    borderRadius: "8px"
  },

  avatar: {
    width: "35px",
    height: "35px",
    borderRadius: "50%",
    background: "#22c55e",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "bold"
  },

  link: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    color: "white",
    textDecoration: "none",
    padding: "10px",
    borderRadius: "6px",
    marginBottom: "5px",
    transition: "0.2s"
  },

  icon: {
    fontSize: "18px"
  },

  main: {
    flex: 1,
    background: "#f8fafc",
    padding: "20px"
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    background: "white",
    padding: "15px 20px",
    borderRadius: "8px",
    marginBottom: "20px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.05)"
  },

  subHeader: {
    fontSize: "12px",
    opacity: 0.5,
    margin: 0
  },

  userMini: {
    width: "35px",
    height: "35px",
    borderRadius: "50%",
    background: "#22c55e",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "bold"
  },

  logout: {
    marginTop: "auto",
    padding: "10px",
    background: "#ef4444",
    border: "none",
    color: "white",
    borderRadius: "6px",
    cursor: "pointer"
  },

  group: {
    fontSize: "11px",
    opacity: 0.5,
    margin: "10px 5px"
  },

  divider: {
    borderColor: "#334155",
    margin: "10px 0"
  }
};