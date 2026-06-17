// src/pages/admin/AdminDevices.js

import { useCallback, useEffect, useMemo, useState } from "react";
import { getDevices, restartDevice, toggleDevice } from "../../api";

export default function AdminDevices() {
  const [devices, setDevices] = useState([]);
  const [selectedPond, setSelectedPond] = useState("Tất cả");
  const [loadingId, setLoadingId] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  const loadDevices = useCallback(async () => {
  try {
    const rawDevices = await getDevices();
    const cleanDevices = normalizeRealPumpDevices(rawDevices);

    setDevices(cleanDevices);
    setLastUpdated(new Date());
  } catch (error) {
    console.error("Không tải được thiết bị:", error);
    setDevices([]);
  }
}, []);

useEffect(() => {
  loadDevices();

  const interval = setInterval(loadDevices, 4000);

  return () => clearInterval(interval);
}, [loadDevices]);
  const ponds = useMemo(() => {
    return [
      "Tất cả",
      ...Array.from(new Set(devices.map((d) => getPondName(d)).filter(Boolean)))
    ];
  }, [devices]);

  const visibleDevices = useMemo(() => {
    if (selectedPond === "Tất cả") return devices;

    return devices.filter((device) => getPondName(device) === selectedPond);
  }, [devices, selectedPond]);

  const groupedByPond = useMemo(() => {
    return visibleDevices.reduce((groups, device) => {
      const pond = getPondName(device);

      if (!groups[pond]) {
        groups[pond] = [];
      }

      groups[pond].push(device);
      return groups;
    }, {});
  }, [visibleDevices]);

  const totalDevices = visibleDevices.length;
  const online = visibleDevices.filter((d) => d.status === "online").length;
  const offline = totalDevices - online;
  const powerOn = visibleDevices.filter((d) => d.power === true).length;

  const handleToggle = async (id) => {
    try {
      setLoadingId(id);

      await toggleDevice(id);
      await loadDevices();

      setTimeout(loadDevices, 900);
    } catch (error) {
      alert(error.message || "Không bật/tắt được thiết bị");
    } finally {
      setLoadingId(null);
    }
  };

  const handleRestart = async (id) => {
    try {
      setLoadingId(id);

      await restartDevice(id);
      await loadDevices();

      setTimeout(loadDevices, 2500);
    } catch (error) {
      alert(error.message || "Không restart được thiết bị");
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div>
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>💧 Quản lý máy bơm hệ thống</h2>

          <p style={styles.subtitle}>
            Admin theo dõi và điều khiển đúng 4 máy bơm thật của bộ điều khiển:
            2 bơm phục vụ chu trình đo nước và 2 bơm xử lý môi trường.
          </p>

          <p style={styles.syncText}>
            Dữ liệu trạng thái được đồng bộ từ backend. Cập nhật gần nhất:{" "}
            <b>{lastUpdated.toLocaleTimeString("vi-VN")}</b>
          </p>
        </div>

        <button style={styles.refreshBtn} onClick={loadDevices}>
          🔄 Làm mới
        </button>
      </div>

      <div style={styles.statsGrid}>
        <StatCard title="Tổng máy bơm" value={totalDevices} />
        <StatCard title="Online" value={online} color="#22c55e" />
        <StatCard title="Offline" value={offline} color="#ef4444" />
        <StatCard title="Đang bật" value={powerOn} color="#f59e0b" />
      </div>

      <div style={styles.filterBox}>
        <label style={styles.label}>Chọn ao:</label>

        <select
          value={selectedPond}
          onChange={(e) => setSelectedPond(e.target.value)}
          style={styles.select}
        >
          {ponds.map((pond) => (
            <option key={pond} value={pond}>
              {pond}
            </option>
          ))}
        </select>
      </div>

      {Object.keys(groupedByPond).length === 0 ? (
        <div style={styles.emptyBox}>
          Không tìm thấy máy bơm thật. Kiểm tra API <b>getDevices()</b> có đang
          trả relay 1, 2, 3, 4 của <b>device_01</b> không.
        </div>
      ) : (
        Object.entries(groupedByPond).map(([pond, pondDevices]) => (
          <div key={pond} style={styles.pondBox}>
            <div style={styles.pondHeader}>
              <div>
                <h3 style={styles.pondTitle}>🌊 {pond}</h3>
                <p style={styles.pondSub}>
                  Đúng 4 máy bơm: Relay 1 lấy mẫu, Relay 2 xả mẫu, Relay 3 xả nước ao,
                  Relay 4 cấp nước ngọt.
                </p>
              </div>

              <span style={styles.pondCount}>{pondDevices.length} máy</span>
            </div>

            <div style={styles.grid}>
              {sortPumps(pondDevices).map((device) => (
                <PumpCard
                  key={device.id}
                  device={device}
                  loading={loadingId === device.id}
                  onToggle={() => handleToggle(device.id)}
                  onRestart={() => handleRestart(device.id)}
                />
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

/* =========================
   COMPONENTS
========================= */

function StatCard({ title, value, color = "#3b82f6" }) {
  return (
    <div style={{ ...styles.statCard, borderTop: `4px solid ${color}` }}>
      <p style={styles.statTitle}>{title}</p>
      <h2 style={{ ...styles.statValue, color }}>{value}</h2>
    </div>
  );
}

function PumpCard({ device, loading, onToggle, onRestart }) {
  const isOn = device.power === true;
  const relayNo = Number(device.relayNo);
  const pumpKind = getPumpKindByRelay(relayNo);

  return (
    <div
      style={{
        ...styles.card,
        borderTop: `5px solid ${getPumpColor(pumpKind)}`
      }}
    >
      <div style={styles.cardTop}>
        <div style={styles.icon}>{getPumpIcon(pumpKind)}</div>
        <StatusBadge status={device.status} />
      </div>

      <h4 style={styles.deviceName}>{getPumpDisplayName(pumpKind)}</h4>

      <p style={styles.deviceType}>{getPumpDescription(pumpKind)}</p>

      <div style={styles.infoLine}>
        <span>Ao: {getPondName(device)}</span>
        <span>Relay: {relayNo}</span>
      </div>

      <div style={styles.groupBadge}>{getPumpGroup(pumpKind)}</div>

      <div
        style={{
          ...styles.powerStatus,
          background: isOn ? "#dcfce7" : "#f1f5f9",
          color: isOn ? "#166534" : "#475569"
        }}
      >
        {isOn ? "🟢 ĐANG BẬT" : "⚪ ĐANG TẮT"}
      </div>

      <div style={styles.actions}>
        <button
          style={{
            ...styles.powerBtn,
            background: isOn ? "#ef4444" : "#22c55e",
            opacity: loading ? 0.6 : 1,
            cursor: loading ? "not-allowed" : "pointer"
          }}
          disabled={loading}
          onClick={onToggle}
        >
          {loading ? "Đang xử lý..." : isOn ? "Tắt" : "Bật"}
        </button>

        <button
          style={{
            ...styles.restartBtn,
            opacity: loading ? 0.6 : 1,
            cursor: loading ? "not-allowed" : "pointer"
          }}
          disabled={loading}
          onClick={onRestart}
        >
          Restart
        </button>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const online = status === "online";

  return (
    <span
      style={{
        ...styles.badge,
        background: online ? "#dcfce7" : "#fee2e2",
        color: online ? "#15803d" : "#dc2626"
      }}
    >
      {online ? "ONLINE" : "OFFLINE"}
    </span>
  );
}

/* =========================
   NORMALIZE / ĐỒNG BỘ DỮ LIỆU THẬT
========================= */

function normalizeRealPumpDevices(rawDevices) {
  const list = Array.isArray(rawDevices) ? rawDevices : [];
  const map = new Map();

  list.forEach((device) => {
    const controllerId = getControllerId(device);

    if (!controllerId) return;

    // Loại dữ liệu cũ/sai: pond_01 không phải thiết bị thật.
    if (String(controllerId).toLowerCase().startsWith("pond_")) return;

    // AdminDevices chỉ quản lý 4 máy bơm, không lấy sensor.
    if (device.group !== "measurement" && device.group !== "treatment") return;

    const relayNo = Number(device.relayNo);

    // Chỉ lấy đúng 4 relay thật.
    if (![1, 2, 3, 4].includes(relayNo)) return;

    const pondName = getPondName(device);

    // Chống nhân đôi relay thành 8 máy.
    const key = `${pondName}-relay-${relayNo}`;

    if (!map.has(key)) {
      map.set(key, {
        ...device,
        relayNo,
        pond: pondName,
        name: getPumpDisplayName(getPumpKindByRelay(relayNo)),
        type: getPumpDisplayName(getPumpKindByRelay(relayNo))
      });
    }
  });

  return [...map.values()].sort((a, b) => Number(a.relayNo) - Number(b.relayNo));
}

function getControllerId(device) {
  return device.backendDeviceId || device.deviceId || "";
}

function getPondName(device) {
  return (
    device.pond ||
    device.pondName ||
    (device.pondId ? `Ao ${device.pondId}` : "Ao 1")
  );
}

/* =========================
   HELPERS
========================= */

function getPumpKindByRelay(relayNo) {
  switch (Number(relayNo)) {
    case 1:
      return "pumpInSample";
    case 2:
      return "pumpOutSample";
    case 3:
      return "drainPump";
    case 4:
      return "freshWaterPump";
    default:
      return "otherPump";
  }
}

function sortPumps(list) {
  return [...list].sort((a, b) => Number(a.relayNo) - Number(b.relayNo));
}

function getPumpIcon(kind) {
  switch (kind) {
    case "pumpInSample":
      return "⬇️";
    case "pumpOutSample":
      return "⬆️";
    case "drainPump":
      return "🌀";
    case "freshWaterPump":
      return "🚰";
    default:
      return "💧";
  }
}

function getPumpDisplayName(kind) {
  switch (kind) {
    case "pumpInSample":
      return "Bơm lấy mẫu nước";
    case "pumpOutSample":
      return "Bơm xả mẫu nước";
    case "drainPump":
      return "Bơm xả nước ao";
    case "freshWaterPump":
      return "Bơm cấp nước ngọt";
    default:
      return "Máy bơm";
  }
}

function getPumpDescription(kind) {
  switch (kind) {
    case "pumpInSample":
      return "Relay 1: Bơm nước từ ao vào buồng đo";
    case "pumpOutSample":
      return "Relay 2: Bơm xả nước khỏi buồng đo sau khi đo";
    case "drainPump":
      return "Relay 3: Bơm xả nước trong ao khi cần xử lý";
    case "freshWaterPump":
      return "Relay 4: Bơm cấp nước ngọt vào ao";
    default:
      return "Máy bơm điều khiển qua relay";
  }
}

function getPumpGroup(kind) {
  switch (kind) {
    case "pumpInSample":
    case "pumpOutSample":
      return "Chu trình đo nước";
    case "drainPump":
    case "freshWaterPump":
      return "Xử lý môi trường";
    default:
      return "Máy bơm";
  }
}

function getPumpColor(kind) {
  switch (kind) {
    case "pumpInSample":
    case "pumpOutSample":
      return "#f59e0b";
    case "drainPump":
    case "freshWaterPump":
      return "#22c55e";
    default:
      return "#3b82f6";
  }
}

/* =========================
   STYLES
========================= */

const styles = {
  header: {
    display: "flex",
    justifyContent: "space-between",
    gap: "16px",
    alignItems: "flex-start",
    marginBottom: "20px",
    flexWrap: "wrap"
  },

  title: {
    margin: 0,
    fontSize: "30px",
    fontWeight: "700",
    color: "#0f172a"
  },

  subtitle: {
    marginTop: "6px",
    color: "#64748b",
    fontSize: "14px",
    maxWidth: "850px"
  },

  syncText: {
    marginTop: "8px",
    color: "#475569",
    fontSize: "13px"
  },

  refreshBtn: {
    border: "none",
    background: "#0ea5e9",
    color: "white",
    padding: "10px 14px",
    borderRadius: "10px",
    fontWeight: "700",
    cursor: "pointer",
    whiteSpace: "nowrap"
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "16px",
    marginBottom: "18px"
  },

  statCard: {
    background: "white",
    padding: "18px",
    borderRadius: "14px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.08)"
  },

  statTitle: {
    margin: 0,
    fontSize: "14px",
    color: "#64748b"
  },

  statValue: {
    margin: "8px 0 0"
  },

  filterBox: {
    background: "white",
    padding: "16px 20px",
    borderRadius: "12px",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.08)"
  },

  label: {
    fontWeight: "600",
    color: "#334155"
  },

  select: {
    padding: "10px 14px",
    borderRadius: "8px",
    border: "1px solid #cbd5e1",
    outline: "none",
    background: "white"
  },

  pondBox: {
    marginTop: "24px",
    background: "white",
    padding: "24px",
    borderRadius: "16px",
    boxShadow: "0 8px 24px rgba(15,23,42,0.06)"
  },

  pondHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "18px",
    gap: "12px",
    flexWrap: "wrap"
  },

  pondTitle: {
    margin: 0,
    fontSize: "22px",
    color: "#0f172a"
  },

  pondSub: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "14px"
  },

  pondCount: {
    padding: "6px 12px",
    borderRadius: "999px",
    background: "#e0f2fe",
    color: "#0369a1",
    fontWeight: "700",
    fontSize: "13px"
  },

  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
    gap: "18px"
  },

  card: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    padding: "20px",
    borderRadius: "14px"
  },

  cardTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center"
  },

  icon: {
    fontSize: "34px"
  },

  deviceName: {
    margin: "14px 0 6px",
    fontSize: "18px",
    color: "#0f172a"
  },

  deviceType: {
    margin: "0 0 10px",
    color: "#64748b",
    fontSize: "14px"
  },

  infoLine: {
    display: "flex",
    justifyContent: "space-between",
    gap: "10px",
    marginBottom: "12px",
    color: "#0369a1",
    fontSize: "12px",
    fontWeight: "700"
  },

  groupBadge: {
    display: "inline-block",
    padding: "6px 10px",
    borderRadius: "999px",
    background: "#f1f5f9",
    color: "#475569",
    fontSize: "12px",
    fontWeight: "800",
    marginBottom: "12px"
  },

  powerStatus: {
    display: "inline-block",
    padding: "8px 12px",
    borderRadius: "999px",
    fontWeight: "800",
    marginBottom: "14px",
    fontSize: "13px"
  },

  actions: {
    display: "flex",
    gap: "10px"
  },

  powerBtn: {
    flex: 1,
    border: "none",
    color: "white",
    padding: "10px",
    borderRadius: "8px",
    fontWeight: "700"
  },

  restartBtn: {
    flex: 1,
    border: "none",
    background: "#f59e0b",
    color: "white",
    padding: "10px",
    borderRadius: "8px",
    fontWeight: "700"
  },

  badge: {
    padding: "5px 10px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: "700",
    whiteSpace: "nowrap"
  },

  emptyBox: {
    marginTop: "24px",
    background: "white",
    padding: "30px",
    borderRadius: "14px",
    textAlign: "center",
    color: "#94a3b8",
    boxShadow: "0 8px 24px rgba(15,23,42,0.06)"
  }
};