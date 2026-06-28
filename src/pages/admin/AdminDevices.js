// src/pages/admin/AdminDevices.js

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getDevices,
  toggleDevice,
  restartDevice,
  lockDeviceRelay,
  unlockDeviceRelay,
} from "../../api";

export default function AdminDevices() {
  const [devices, setDevices] = useState([]);
  const [selectedPond, setSelectedPond] = useState("Tất cả");
  const [loadingId, setLoadingId] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [error, setError] = useState("");

  const loadDevices = useCallback(async () => {
    try {
      setError("");

      const rawDevices = await getDevices();
      const cleanDevices = normalizeDeviceItems(rawDevices);

      setDevices(cleanDevices);
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Không tải được thiết bị:", err);
      setError(err.message || "Không tải được danh sách thiết bị.");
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
      ...Array.from(new Set(devices.map((d) => getPondName(d)).filter(Boolean))),
    ];
  }, [devices]);

  const visibleDevices = useMemo(() => {
    if (selectedPond === "Tất cả") return devices;

    return devices.filter((device) => getPondName(device) === selectedPond);
  }, [devices, selectedPond]);

  const groupedByPond = useMemo(() => {
    return visibleDevices.reduce((groups, device) => {
      const pond = getPondName(device);

      if (!groups[pond]) groups[pond] = [];

      groups[pond].push(device);
      return groups;
    }, {});
  }, [visibleDevices]);

  const stats = useMemo(() => {
    const sensors = visibleDevices.filter((d) => isSensor(d));
    const relays = visibleDevices.filter((d) => isRelay(d));

    return {
      total: visibleDevices.length,
      sensors: sensors.length,
      relays: relays.length,
      online: visibleDevices.filter((d) => d.status === "online").length,
      offline: visibleDevices.filter((d) => d.status !== "online").length,
      relayOn: relays.filter((d) => d.power === true).length,
      locked: relays.filter((d) => d.locked === true).length,
    };
  }, [visibleDevices]);

  const handleToggle = async (device) => {
    if (isSensor(device)) {
      alert("Bộ cảm biến không bật/tắt bằng relay.");
      return;
    }

    if (device.locked) {
      alert("Relay đang bị khóa, cần mở khóa trước khi điều khiển.");
      return;
    }

    try {
      setLoadingId(device.id);

      await toggleDevice(device.id);
      await loadDevices();

      setTimeout(loadDevices, 900);
    } catch (err) {
      alert(err.message || "Không bật/tắt được relay.");
    } finally {
      setLoadingId(null);
    }
  };

  const handleRestart = async (device) => {
    if (isSensor(device)) {
      alert("Bộ cảm biến không restart bằng relay từ giao diện này.");
      return;
    }

    if (device.locked) {
      alert("Relay đang bị khóa, cần mở khóa trước khi restart.");
      return;
    }

    try {
      setLoadingId(device.id);

      await restartDevice(device.id);
      await loadDevices();

      setTimeout(loadDevices, 2500);
    } catch (err) {
      alert(err.message || "Không restart được relay.");
    } finally {
      setLoadingId(null);
    }
  };

  const handleLockToggle = async (device) => {
    if (!isRelay(device)) return;

    try {
      setLoadingId(device.id);

      const deviceId = device.backendDeviceId || device.deviceId;
      const relayNo = Number(device.relayNo);

      if (device.locked) {
        await unlockDeviceRelay(deviceId, relayNo);
      } else {
        await lockDeviceRelay(deviceId, relayNo);
      }

      await loadDevices();
    } catch (err) {
      alert(err.message || "Không cập nhật trạng thái khóa relay.");
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div>
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>📡 Quản lý thiết bị theo ao</h2>

          <p style={styles.subtitle}>
            Admin theo dõi bộ cảm biến và 4 relay điều khiển của từng ao: lấy
            mẫu nước, xả mẫu nước, xả nước ao và cấp nước ngọt.
          </p>

          <p style={styles.syncText}>
            Đồng bộ từ backend. Cập nhật gần nhất:{" "}
            <b>{lastUpdated.toLocaleTimeString("vi-VN")}</b>
          </p>
        </div>

        <button type="button" style={styles.refreshBtn} onClick={loadDevices}>
          🔄 Làm mới
        </button>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      <div style={styles.statsGrid}>
        <StatCard title="Tổng mục" value={stats.total} color="#2563eb" />
        <StatCard title="Bộ cảm biến" value={stats.sensors} color="#0891b2" />
        <StatCard title="Relay" value={stats.relays} color="#7c3aed" />
        <StatCard title="Online" value={stats.online} color="#16a34a" />
        <StatCard title="Offline" value={stats.offline} color="#dc2626" />
        <StatCard title="Relay đang bật" value={stats.relayOn} color="#d97706" />
        <StatCard title="Relay bị khóa" value={stats.locked} color="#64748b" />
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
          Chưa có dữ liệu thiết bị. Kiểm tra API <b>getDevices()</b> hoặc thiết
          bị đã được gắn vào ao chưa.
        </div>
      ) : (
        Object.entries(groupedByPond).map(([pond, pondDevices]) => {
          const sensors = pondDevices.filter((d) => isSensor(d));
          const relays = sortDevices(pondDevices.filter((d) => isRelay(d)));

          return (
            <div key={pond} style={styles.pondBox}>
              <div style={styles.pondHeader}>
                <div>
                  <h3 style={styles.pondTitle}>🌊 {pond}</h3>
                  <p style={styles.pondSub}>
                    Gồm bộ cảm biến và các relay điều khiển được gắn với ao này.
                  </p>
                </div>

                <span style={styles.pondCount}>
                  {sensors.length} sensor • {relays.length} relay
                </span>
              </div>

              <div style={styles.sectionTitle}>Bộ cảm biến</div>

              {sensors.length === 0 ? (
                <div style={styles.noteBox}>Ao này chưa có bộ cảm biến.</div>
              ) : (
                <div style={styles.grid}>
                  {sensors.map((device) => (
                    <SensorCard key={device.id} device={device} />
                  ))}
                </div>
              )}

              <div style={{ ...styles.sectionTitle, marginTop: "22px" }}>
                Relay điều khiển
              </div>

              {relays.length === 0 ? (
                <div style={styles.noteBox}>Ao này chưa có relay điều khiển.</div>
              ) : (
                <div style={styles.grid}>
                  {relays.map((device) => (
                    <RelayCard
                      key={device.id}
                      device={device}
                      loading={loadingId === device.id}
                      onToggle={() => handleToggle(device)}
                      onRestart={() => handleRestart(device)}
                      onLockToggle={() => handleLockToggle(device)}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

function StatCard({ title, value, color = "#3b82f6" }) {
  return (
    <div style={{ ...styles.statCard, borderTop: `4px solid ${color}` }}>
      <p style={styles.statTitle}>{title}</p>
      <h2 style={{ ...styles.statValue, color }}>{value}</h2>
    </div>
  );
}

function SensorCard({ device }) {
  return (
    <div style={{ ...styles.card, borderTop: "5px solid #0891b2" }}>
      <div style={styles.cardTop}>
        <div style={styles.icon}>📟</div>
        <StatusBadge status={device.status} />
      </div>

      <h4 style={styles.deviceName}>{device.name || "Bộ cảm biến"}</h4>

      <p style={styles.deviceType}>
        Thu thập dữ liệu nhiệt độ, pH, độ mặn và oxy hòa tan.
      </p>

      <div style={styles.infoLine}>
        <span>Ao: {getPondName(device)}</span>
        <span>{device.backendDeviceId || device.deviceId}</span>
      </div>

      <div style={styles.groupBadge}>Thiết bị cảm biến</div>

      <div
  style={{
    ...styles.powerStatus,
    background: device.status === "online" ? "#dcfce7" : "#fee2e2",
    color: device.status === "online" ? "#166534" : "#b91c1c",
  }}
>
  {device.status === "online" ? "Đang hoạt động" : "Mất kết nối"}
</div>
    </div>
  );
}

function RelayCard({ device, loading, onToggle, onRestart, onLockToggle }) {
  const isOn = device.power === true;
  const relayNo = Number(device.relayNo);
  const pumpKind = getPumpKindByRelay(relayNo);
  const locked = device.locked === true;

  return (
    <div
      style={{
        ...styles.card,
        borderTop: `5px solid ${getPumpColor(pumpKind)}`,
        opacity: locked ? 0.78 : 1,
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

      <div style={styles.infoLine}>
        <span>{device.backendDeviceId || device.deviceId}</span>
        <span>{device.commandStatus || ""}</span>
      </div>

      <div style={styles.badgeRow}>
        <div style={styles.groupBadge}>{getPumpGroup(pumpKind)}</div>

        {locked && <div style={styles.lockBadge}>🔒 Đang khóa</div>}
      </div>

      <div
        style={{
          ...styles.powerStatus,
          background: isOn ? "#dcfce7" : "#f1f5f9",
          color: isOn ? "#166534" : "#475569",
        }}
      >
        {isOn ? "🟢 ĐANG BẬT" : "⚪ ĐANG TẮT"}
      </div>

      <div style={styles.actions}>
        <button
          type="button"
          style={{
            ...styles.powerBtn,
            background: isOn ? "#ef4444" : "#22c55e",
            opacity: loading || locked ? 0.6 : 1,
            cursor: loading || locked ? "not-allowed" : "pointer",
          }}
          disabled={loading || locked}
          onClick={onToggle}
        >
          {loading ? "Đang xử lý..." : isOn ? "Tắt" : "Bật"}
        </button>

        <button
          type="button"
          style={{
            ...styles.restartBtn,
            opacity: loading || locked ? 0.6 : 1,
            cursor: loading || locked ? "not-allowed" : "pointer",
          }}
          disabled={loading || locked}
          onClick={onRestart}
        >
          Restart
        </button>
      </div>

      <button
        type="button"
        style={{
          ...styles.lockBtn,
          background: locked ? "#0ea5e9" : "#64748b",
          opacity: loading ? 0.6 : 1,
        }}
        disabled={loading}
        onClick={onLockToggle}
      >
        {locked ? "Mở khóa relay" : "Khóa relay"}
      </button>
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
        color: online ? "#15803d" : "#dc2626",
      }}
    >
      {online ? "ONLINE" : "OFFLINE"}
    </span>
  );
}

function normalizeDeviceItems(rawDevices) {
  const list = Array.isArray(rawDevices) ? rawDevices : [];
  const map = new Map();

  list.forEach((device) => {
    const controllerId = getControllerId(device);

    if (!controllerId) return;
    if (String(controllerId).toLowerCase().startsWith("pond_")) return;

    const pondName = getPondName(device);

    if (isSensor(device)) {
      const key = `${pondName}-${controllerId}-sensor`;

      if (!map.has(key)) {
        map.set(key, {
          ...device,
          pond: pondName,
          status: normalizeStatus(device.status || device.connectionStatus),
          deviceStatus: String(device.deviceStatus || "ACTIVE").toUpperCase(),
        });
      }

      return;
    }

    if (isRelay(device)) {
      const relayNo = Number(device.relayNo);

      if (![1, 2, 3, 4].includes(relayNo)) return;

      const key = `${pondName}-${controllerId}-relay-${relayNo}`;

      if (!map.has(key)) {
        map.set(key, {
          ...device,
          relayNo,
          pond: pondName,
          name: getPumpDisplayName(getPumpKindByRelay(relayNo)),
          type: getPumpDisplayName(getPumpKindByRelay(relayNo)),
          status: normalizeStatus(device.status || device.connectionStatus),
          locked: Boolean(device.locked),
          power: Boolean(device.power),
        });
      }
    }
  });

  return [...map.values()].sort((a, b) => {
    const pondCompare = getPondName(a).localeCompare(getPondName(b), "vi");
    if (pondCompare !== 0) return pondCompare;

    if (isSensor(a) && !isSensor(b)) return -1;
    if (!isSensor(a) && isSensor(b)) return 1;

    return Number(a.relayNo || 0) - Number(b.relayNo || 0);
  });
}

function getControllerId(device) {
  return device.backendDeviceId || device.deviceId || device.raw?.deviceId || "";
}

function getPondName(device) {
  return (
    device.pondName ||
    device.pond ||
    device.raw?.pondName ||
    device.raw?.pond?.name ||
    device.raw?.pond?.pondName ||
    (device.pondId ? `Ao ${device.pondId}` : "Ao chưa xác định")
  );
}

function normalizeStatus(status) {
  const value = String(status || "").toLowerCase();

  if (value === "online" || value === "active" || value === "on") {
    return "online";
  }

  return "offline";
}

function isSensor(device) {
  return device.group === "sensor" || device.type === "Sensor";
}

function isRelay(device) {
  return (
    device.group === "measurement" ||
    device.group === "treatment" ||
    [1, 2, 3, 4].includes(Number(device.relayNo))
  );
}

function sortDevices(list) {
  return [...list].sort((a, b) => Number(a.relayNo) - Number(b.relayNo));
}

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
      return "Relay điều khiển";
  }
}

function getPumpDescription(kind) {
  switch (kind) {
    case "pumpInSample":
      return "Relay 1: Bơm nước từ ao vào buồng đo.";
    case "pumpOutSample":
      return "Relay 2: Bơm xả nước khỏi buồng đo sau khi đo.";
    case "drainPump":
      return "Relay 3: Bơm xả bớt nước trong ao khi xử lý độ mặn.";
    case "freshWaterPump":
      return "Relay 4: Bơm cấp nước ngọt vào ao.";
    default:
      return "Relay điều khiển thiết bị.";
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
      return "Relay";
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

const styles = {
  header: {
    display: "flex",
    justifyContent: "space-between",
    gap: "16px",
    alignItems: "flex-start",
    marginBottom: "20px",
    flexWrap: "wrap",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    fontWeight: "800",
    color: "#0f172a",
  },

  subtitle: {
    marginTop: "6px",
    color: "#64748b",
    fontSize: "14px",
    maxWidth: "850px",
    lineHeight: "1.6",
  },

  syncText: {
    marginTop: "8px",
    color: "#475569",
    fontSize: "13px",
  },

  errorBox: {
    marginBottom: "18px",
    padding: "13px 15px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    borderRadius: "14px",
    fontWeight: "700",
  },

  refreshBtn: {
    border: "none",
    background: "#0ea5e9",
    color: "white",
    padding: "10px 14px",
    borderRadius: "10px",
    fontWeight: "700",
    cursor: "pointer",
    whiteSpace: "nowrap",
  },

statsGrid: {
  display: "grid",
  gridTemplateColumns: "repeat(7, 1fr)",
  gap: "10px",
  marginBottom: "18px",
},

  statCard: {
    background: "white",
    padding: "14px",
    borderRadius: "14px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.08)",
  },

  statTitle: {
    margin: 0,
    fontSize: "14px",
    color: "#64748b",
  },

statValue: {
  margin: "6px 0 0",
  fontSize: "24px",
},

  filterBox: {
    background: "white",
    padding: "16px 20px",
    borderRadius: "12px",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.08)",
  },

  label: {
    fontWeight: "700",
    color: "#334155",
  },

  select: {
    padding: "10px 14px",
    borderRadius: "8px",
    border: "1px solid #cbd5e1",
    outline: "none",
    background: "white",
    fontWeight: "700",
  },

  pondBox: {
    marginTop: "24px",
    background: "white",
    padding: "24px",
    borderRadius: "16px",
    boxShadow: "0 8px 24px rgba(15,23,42,0.06)",
  },

  pondHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "18px",
    gap: "12px",
    flexWrap: "wrap",
  },

  pondTitle: {
    margin: 0,
    fontSize: "22px",
    color: "#0f172a",
  },

  pondSub: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  pondCount: {
    padding: "6px 12px",
    borderRadius: "999px",
    background: "#e0f2fe",
    color: "#0369a1",
    fontWeight: "700",
    fontSize: "13px",
  },

  sectionTitle: {
    color: "#0f172a",
    fontWeight: "900",
    marginBottom: "12px",
  },

  noteBox: {
    background: "#f8fafc",
    border: "1px dashed #cbd5e1",
    padding: "18px",
    borderRadius: "12px",
    color: "#64748b",
    fontWeight: "700",
  },

  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(245px, 1fr))",
    gap: "18px",
  },

  card: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    padding: "20px",
    borderRadius: "14px",
  },

  cardTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },

  icon: {
    fontSize: "34px",
  },

  deviceName: {
    margin: "14px 0 6px",
    fontSize: "18px",
    color: "#0f172a",
  },

  deviceType: {
    margin: "0 0 10px",
    color: "#64748b",
    fontSize: "14px",
    lineHeight: "1.5",
  },

  infoLine: {
    display: "flex",
    justifyContent: "space-between",
    gap: "10px",
    marginBottom: "10px",
    color: "#0369a1",
    fontSize: "12px",
    fontWeight: "700",
  },

  badgeRow: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap",
    alignItems: "center",
  },

  groupBadge: {
    display: "inline-block",
    padding: "6px 10px",
    borderRadius: "999px",
    background: "#f1f5f9",
    color: "#475569",
    fontSize: "12px",
    fontWeight: "800",
    marginBottom: "12px",
  },

  lockBadge: {
    display: "inline-block",
    padding: "6px 10px",
    borderRadius: "999px",
    background: "#e2e8f0",
    color: "#334155",
    fontSize: "12px",
    fontWeight: "800",
    marginBottom: "12px",
  },

  powerStatus: {
    display: "inline-block",
    padding: "8px 12px",
    borderRadius: "999px",
    fontWeight: "800",
    marginBottom: "14px",
    fontSize: "13px",
  },

  actions: {
    display: "flex",
    gap: "10px",
  },

  powerBtn: {
    flex: 1,
    border: "none",
    color: "white",
    padding: "10px",
    borderRadius: "8px",
    fontWeight: "700",
  },

  restartBtn: {
    flex: 1,
    border: "none",
    background: "#f59e0b",
    color: "white",
    padding: "10px",
    borderRadius: "8px",
    fontWeight: "700",
  },

  lockBtn: {
    width: "100%",
    marginTop: "10px",
    border: "none",
    color: "white",
    padding: "10px",
    borderRadius: "8px",
    fontWeight: "700",
    cursor: "pointer",
  },

  badge: {
    padding: "5px 10px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: "700",
    whiteSpace: "nowrap",
  },

  emptyBox: {
    marginTop: "24px",
    background: "white",
    padding: "30px",
    borderRadius: "14px",
    textAlign: "center",
    color: "#94a3b8",
    boxShadow: "0 8px 24px rgba(15,23,42,0.06)",
  },
};