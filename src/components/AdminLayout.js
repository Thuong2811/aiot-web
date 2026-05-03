import { Link, useLocation } from "react-router-dom";

export default function AdminLayout({ children }) {
  const location = useLocation();

  const menu = [
    { path: "/admin/dashboard", name: "Dashboard", icon: "📊" },
    { path: "/admin/alerts", name: "Canh bao", icon: "🚨" },
    { path: "/admin/devices", name: "Thiet bi", icon: "📡" },
    { path: "/admin/users", name: "Nguoi dung", icon: "👤" },
    { path: "/admin/ai", name: "AI Monitor", icon: "🤖" },
    { path: "/admin/system", name: "Cai dat", icon: "⚙️" }
  ];

  return (
    <div style={styles.container}>

      {/* SIDEBAR */}
      <div style={styles.sidebar}>
        <div>
          <h2 style={styles.logo}>ADMIN</h2>

          <nav>
            {menu.map(item => (
              <Link
                key={item.path}
                to={item.path}
                style={{
                  ...styles.link,
                  background:
                    location.pathname === item.path
                      ? "#22c55e"
                      : "transparent"
                }}
              >
                <span>{item.icon}</span>
                {item.name}
              </Link>
            ))}
          </nav>
        </div>

        {/* LOGOUT */}
        <button
          style={styles.logout}
          onClick={() => {
            localStorage.clear();
            window.location.href = "/";
          }}
        >
          Dang xuat
        </button>
      </div>

      {/* MAIN */}
      <div style={styles.main}>

        {/* HEADER */}
        <div style={styles.header}>
          <div>
            <h3 style={{ margin: 0 }}>Admin Dashboard</h3>
            <p style={styles.sub}>AIoT Monitoring</p>
          </div>

          <div style={styles.avatar}>A</div>
        </div>

        {/* CONTENT */}
        {children}
      </div>
    </div>
  );
}

const styles = {
  container: {
    display: "flex",
    height: "100vh",
    background: "#f1f5f9"
  },

  sidebar: {
    width: "240px",
    background: "#020617",
    color: "white",
    padding: "20px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between"
  },

  logo: {
    marginBottom: "20px"
  },

  link: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "10px",
    marginBottom: "8px",
    color: "white",
    textDecoration: "none",
    borderRadius: "6px"
  },

  main: {
    flex: 1,
    display: "flex",
    flexDirection: "column"
  },

  header: {
    background: "white",
    padding: "15px 20px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    boxShadow: "0 2px 8px rgba(0,0,0,0.05)"
  },

  sub: {
    fontSize: "12px",
    opacity: 0.6,
    margin: 0
  },

  avatar: {
    width: "35px",
    height: "35px",
    borderRadius: "50%",
    background: "#22c55e",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "white"
  },

  logout: {
    padding: "10px",
    background: "#ef4444",
    border: "none",
    color: "white",
    borderRadius: "6px",
    cursor: "pointer"
  }
};