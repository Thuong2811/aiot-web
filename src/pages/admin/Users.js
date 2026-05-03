import { useEffect, useState } from "react";
import { getUsers, getDevices, getAILogs } from "../../api";

export default function Users() {
  const [users, setUsers] = useState([]);
  const [devices, setDevices] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);

  useEffect(() => {
    const load = async () => {
      const u = await getUsers();
      const d = await getDevices();
      const a = await getAILogs();

      setUsers(u);
      setDevices(d);
      setAlerts(a);
    };

    load();
    const interval = setInterval(load, 4000);
    return () => clearInterval(interval);
  }, []);

  // 🎯 LỌC THEO USER
  const getUserDevices = (userName) => {
    return devices.filter(d => d.user === userName);
  };

  const getUserAlerts = (userName) => {
    return alerts.filter(a => a.user === userName && a.type !== "normal");
  };

  return (
    <div>
      <h2 style={{ marginBottom: "20px" }}>👤 Quan ly nguoi dung</h2>

      <div style={styles.container}>
        {/* ===== LIST ===== */}
        <div style={styles.list}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th>Ten</th>
                <th>Email</th>
                <th>Thiet bi</th>
                <th>Trang thai</th>
              </tr>
            </thead>

            <tbody>
              {users.map(u => (
                <tr
                  key={u.id}
                  style={styles.row}
                  onClick={() => setSelectedUser(u)}
                >
                  <td><b>{u.name}</b></td>
                  <td>{u.email}</td>

                  <td>{getUserDevices(u.name).length}</td>

                  <td>
                    <span style={{
                      ...styles.badge,
                      background:
                        u.status === "active" ? "#22c55e" : "#ef4444"
                    }}>
                      {u.status === "active" ? "Active" : "Inactive"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* ===== DETAIL ===== */}
        <div style={styles.detail}>
          {selectedUser ? (
            <>
              <h3>Chi tiet user</h3>

              <p><b>Ten:</b> {selectedUser.name}</p>
              <p><b>Email:</b> {selectedUser.email}</p>

              <p>
                <b>So thiet bi:</b>{" "}
                {getUserDevices(selectedUser.name).length}
              </p>

              <hr />

              {/* DEVICES */}
              <h4>Thiet bi</h4>
              <ul>
                {getUserDevices(selectedUser.name).map(d => (
                  <li key={d.id}>
                    {d.name} -{" "}
                    <span style={{
                      color:
                        d.status === "online" ? "#22c55e" : "#ef4444"
                    }}>
                      {d.status}
                    </span>
                  </li>
                ))}
              </ul>

              {/* ALERTS */}
              <h4>Canh bao gan day</h4>
              <ul>
                {getUserAlerts(selectedUser.name).slice(0, 3).map((a, i) => (
                  <li key={i}>
                    {a.alert} ({a.time})
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>Chon user de xem chi tiet</p>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    display: "grid",
    gridTemplateColumns: "2fr 1fr",
    gap: "20px"
  },

  list: {
    background: "white",
    padding: "15px",
    borderRadius: "10px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.08)"
  },

  detail: {
    background: "white",
    padding: "15px",
    borderRadius: "10px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.08)"
  },

  table: {
    width: "100%",
    borderCollapse: "collapse"
  },

  row: {
    borderTop: "1px solid #eee",
    cursor: "pointer"
  },

  badge: {
    padding: "4px 10px",
    borderRadius: "6px",
    color: "white",
    fontSize: "12px"
  }
};