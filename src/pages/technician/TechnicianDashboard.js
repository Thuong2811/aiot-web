// src/pages/technician/TechnicianDashboard.js

import { useCallback, useEffect, useMemo, useState } from "react";
import { getDevices, getSensorData } from "../../api";

export default function TechnicianDashboard() {
  const [devices, setDevices] = useState([]);
  const [sensorDataByDevice, setSensorDataByDevice] = useState({});
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [selectedPond, setSelectedPond] = useState("ALL");

  const loadDashboard = useCallback(async ({ showLoading = false } = {}) => {
    try {
      if (showLoading) setLoading(true);

      const rawDevices = await getDevices();
      const cleanDevices = normalizeRealDevices(rawDevices);

      setDevices(cleanDevices);

      const controllerIds = getControllerIds(cleanDevices);

      const sensorEntries = await Promise.all(
        controllerIds.map(async (deviceId) => {
          const sensor = await getSensorData(deviceId);
          return [deviceId, sensor];
        })
      );

      setSensorDataByDevice(Object.fromEntries(sensorEntries));
      setLastUpdated(new Date());
    } catch (error) {
      console.error("Lỗi tải dashboard kỹ thuật:", error);
      setDevices([]);
      setSensorDataByDevice({});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard({ showLoading: true });

    const interval = setInterval(() => {
      loadDashboard({ showLoading: false });
    }, 5000);

    return () => clearInterval(interval);
  }, [loadDashboard]);

  const getDevicePondName = (device) => {
    if (device.pond) return device.pond;
    if (device.pondName) return device.pondName;
    if (device.pondId) return `Ao ${device.pondId}`;
    return "Ao 1";
  };

  const pondOptions = useMemo(() => {
    const ponds = devices.map((device) => getDevicePondName(device));
    return ["ALL", ...Array.from(new Set(ponds))];
  }, [devices]);

  const filteredDevices = useMemo(() => {
    if (selectedPond === "ALL") return devices;
    return devices.filter(
      (device) => getDevicePondName(device) === selectedPond
    );
  }, [devices, selectedPond]);

  const sensorDevices = filteredDevices.filter((d) => d.group === "sensor");

  const pumpDevices = filteredDevices.filter(
    (d) => d.group === "measurement" || d.group === "treatment"
  );

  const measurementDevices = filteredDevices.filter(
    (d) => d.group === "measurement"
  );

  const treatmentDevices = filteredDevices.filter(
    (d) => d.group === "treatment"
  );

  const stats = useMemo(() => {
    const total = filteredDevices.length;
    const online = filteredDevices.filter((d) => d.status === "online").length;
    const offline = filteredDevices.filter((d) => d.status === "offline").length;

    const pumpTotal = pumpDevices.length;
    const pumpOn = pumpDevices.filter((d) => d.power === true).length;

    const health = total === 0 ? 0 : Math.round((online / total) * 100);

    return {
      total,
      online,
      offline,
      pumpTotal,
      pumpOn,
      health: Math.max(0, Math.min(100, health)),
    };
  }, [filteredDevices, pumpDevices]);

  const controllerIds = useMemo(() => {
    return getControllerIds(filteredDevices);
  }, [filteredDevices]);

  const recentAlerts = filteredDevices.filter((d) => d.status === "offline");

  return (
    <div style={styles.page}>
      <div style={styles.hero}>
        <div>
          <div style={styles.kicker}>TECHNICIAN CENTER</div>

          <h1 style={styles.title}>Giám sát kỹ thuật hệ thống AIoT</h1>

          <p style={styles.subtitle}>
            Theo dõi dữ liệu cảm biến và trạng thái 4 relay thật của hệ thống:
            Relay 1-2 phục vụ chu trình đo nước, Relay 3-4 hỗ trợ xử lý độ mặn cao.
          </p>

          <div style={styles.heroMeta}>
            <span style={styles.metaPill}>Thiết bị: {stats.total}</span>
            <span style={styles.metaPill}>Máy bơm: {stats.pumpTotal}</span>
            <span style={styles.metaPill}>Online: {stats.online}</span>
            <span style={styles.metaPill}>
              Cập nhật: {lastUpdated.toLocaleTimeString("vi-VN")}
            </span>
          </div>

          <div style={styles.pondSelectorBox}>
            <span style={styles.pondLabel}>Đang giám sát</span>

            <select
              value={selectedPond}
              onChange={(e) => setSelectedPond(e.target.value)}
              style={styles.pondSelect}
            >
              {pondOptions.map((pond) => (
                <option key={pond} value={pond} style={styles.pondOption}>
                  {pond === "ALL" ? "Tất cả ao" : pond}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={styles.healthBox}>
          <div style={styles.healthLabel}>Sức khỏe hệ thống</div>

          <div style={styles.healthValue}>{stats.health}%</div>

          <div style={styles.progressTrack}>
            <div
              style={{
                ...styles.progressFill,
                width: `${stats.health}%`,
                background:
                  stats.health >= 80
                    ? "#22c55e"
                    : stats.health >= 50
                    ? "#f59e0b"
                    : "#ef4444",
              }}
            />
          </div>

          <div style={styles.healthText}>
            {stats.health >= 80
              ? "Hệ thống đang vận hành ổn định"
              : stats.health >= 50
              ? "Cần theo dõi thêm một số thiết bị"
              : "Có thiết bị mất kết nối cần kiểm tra"}
          </div>
        </div>
      </div>

      <div style={styles.statGrid}>
        <StatCard
          label="Bộ cảm biến"
          value={sensorDevices.length}
          icon="🌡"
          tone="blue"
          desc="Nhiệt độ, pH, độ mặn, DO"
        />

        <StatCard
          label="Tổng máy bơm"
          value={stats.pumpTotal}
          icon="🚰"
          tone="green"
          desc="Đúng 4 máy bơm của hệ thống"
        />

        <StatCard
          label="Bơm đang bật"
          value={stats.pumpOn}
          icon="⚡"
          tone="amber"
          desc="Lấy theo trạng thái relay thật"
        />

        <StatCard
          label="Mất kết nối"
          value={stats.offline}
          icon="🔴"
          tone="red"
          desc="Thiết bị offline"
        />
      </div>

      <div style={styles.overviewGrid}>
        <OverviewCard
          title="Bơm đo mẫu"
          value={measurementDevices.length}
          desc="Relay 1: bơm lấy mẫu, Relay 2: bơm xả mẫu"
        />

        <OverviewCard
          title="Bơm xử lý"
          value={treatmentDevices.length}
          desc="Relay 3: xả nước ao, Relay 4: cấp nước ngọt"
        />

        <OverviewCard
          title="Cảnh báo"
          value={recentAlerts.length}
          desc="Thiết bị offline hoặc mất kết nối"
          danger={recentAlerts.length > 0}
        />
      </div>

      <div style={styles.sensorPanel}>
        <div style={styles.panelHeader}>
          <div>
            <h3 style={styles.panelTitle}>Dữ liệu môi trường mới nhất</h3>
            <p style={styles.panelSub}>
              Hiển thị dữ liệu thật từ backend theo deviceId của bộ điều khiển.
            </p>
          </div>

          <button
  type="button"
  style={styles.reloadButton}
  onClick={() => loadDashboard({ showLoading: true })}
>
  Tải lại
</button>
        </div>

        {loading ? (
          <EmptyState
            icon="⏳"
            title="Đang tải dữ liệu cảm biến..."
            desc="Hệ thống đang đồng bộ dữ liệu mới nhất."
          />
        ) : controllerIds.length === 0 ? (
          <EmptyState
            icon="📭"
            title="Chưa có bộ điều khiển"
            desc="Không có thiết bị thật hợp lệ trong ao đang chọn."
          />
        ) : (
          <div style={styles.sensorGrid}>
            {controllerIds.map((deviceId) => {
              const sensor = sensorDataByDevice[deviceId];
              const device = filteredDevices.find(
                (item) =>
                  item.deviceId === deviceId ||
                  item.backendDeviceId === deviceId
              );

              return (
                <SensorSummaryCard
                  key={deviceId}
                  deviceId={deviceId}
                  pondName={device ? getDevicePondName(device) : "Ao nuôi"}
                  sensor={sensor}
                />
              );
            })}
          </div>
        )}
      </div>

      <div style={styles.contentGrid}>
        <div style={styles.panel}>
          <div style={styles.panelHeader}>
            <div>
              <h3 style={styles.panelTitle}>Danh sách thiết bị thật</h3>
              <p style={styles.panelSub}>
                Một bộ cảm biến và đúng 4 máy bơm: 2 bơm đo mẫu, 2 bơm xử lý.
              </p>
            </div>

            <span style={styles.countBadge}>
              {filteredDevices.length} mục
            </span>
          </div>

          <div style={styles.table}>
            <div style={{ ...styles.tableRow, ...styles.tableHead }}>
              <span>Thiết bị</span>
              <span>Nhóm</span>
              <span>Nguồn</span>
              <span>Kết nối</span>
            </div>

            {loading ? (
              <EmptyState
                icon="⏳"
                title="Đang tải dữ liệu thiết bị..."
                desc="Hệ thống đang đồng bộ trạng thái từ backend."
              />
            ) : filteredDevices.length === 0 ? (
              <EmptyState
                icon="📭"
                title="Không có thiết bị trong ao này"
                desc="Hãy chọn ao khác hoặc kiểm tra phân quyền thiết bị."
              />
            ) : (
              filteredDevices.map((device) => (
                <div key={device.id} style={styles.tableRow}>
                  <div style={styles.deviceCell}>
                    <div style={styles.deviceIcon}>{getDeviceIcon(device)}</div>

                    <div>
                      <strong style={styles.deviceName}>{device.name}</strong>
                      <p style={styles.deviceMeta}>
                        {getDevicePondName(device)}{" "}
                        {device.relayNo ? `• Relay ${device.relayNo}` : ""}
                      </p>
                    </div>
                  </div>

                  <span style={styles.groupTag}>
                    {getGroupLabel(device.group)}
                  </span>

                  {device.group === "sensor" ? (
                    <span style={styles.sensorBadge}>MODULE</span>
                  ) : (
                    <span
                      style={{
                        ...styles.powerBadge,
                        background: device.power ? "#dcfce7" : "#f1f5f9",
                        color: device.power ? "#15803d" : "#64748b",
                      }}
                    >
                      {device.power ? "ĐANG BẬT" : "ĐANG TẮT"}
                    </span>
                  )}

                  <span
                    style={{
                      ...styles.statusBadge,
                      background:
                        device.status === "online" ? "#dcfce7" : "#fee2e2",
                      color:
                        device.status === "online" ? "#15803d" : "#dc2626",
                    }}
                  >
                    {device.status === "online" ? "ONLINE" : "OFFLINE"}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div style={styles.sideColumn}>
          <div style={styles.panel}>
            <div style={styles.panelHeader}>
              <div>
                <h3 style={styles.panelTitle}>Cảnh báo kỹ thuật</h3>
                <p style={styles.panelSub}>
                  Thiết bị cần kiểm tra trong ao đang chọn.
                </p>
              </div>

              <span
                style={{
                  ...styles.alertCount,
                  background: recentAlerts.length > 0 ? "#fee2e2" : "#dcfce7",
                  color: recentAlerts.length > 0 ? "#dc2626" : "#15803d",
                }}
              >
                {recentAlerts.length}
              </span>
            </div>

            {recentAlerts.length === 0 ? (
              <div style={styles.goodBox}>
                <div style={styles.goodIcon}>✅</div>
                <strong>Không có cảnh báo</strong>
                <p>Toàn bộ thiết bị trong ao đang chọn ổn định.</p>
              </div>
            ) : (
              <div style={styles.alertList}>
                {recentAlerts.slice(0, 8).map((device) => (
                  <div key={device.id} style={styles.alertItem}>
                    <div style={styles.alertIcon}>🔴</div>

                    <div>
                      <strong style={styles.alertName}>{device.name}</strong>
                      <p style={styles.alertText}>
                        Thiết bị mất kết nối. Cần kiểm tra nguồn, WiFi hoặc bộ điều khiển.
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={styles.panel}>
            <h3 style={styles.panelTitle}>Checklist kỹ thuật</h3>

            <div style={styles.checkList}>
              <CheckItem text="Kiểm tra trạng thái online của bộ điều khiển" />
              <CheckItem text="Đối chiếu relay 1/2 với chu trình đo mẫu" />
              <CheckItem text="Kiểm tra relay 3/4 khi xử lý độ mặn" />
              <CheckItem text="Theo dõi dữ liệu cảm biến mới nhất" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================
   CHUẨN HÓA DỮ LIỆU THẬT
========================= */

function normalizeRealDevices(rawDevices) {
  const list = Array.isArray(rawDevices) ? rawDevices : [];

  const validDevices = list.filter((device) => {
    const controllerId = getControllerId(device);

    if (!controllerId) return false;

    // Loại dữ liệu cũ/sai: pond_01 không phải thiết bị thật
    if (String(controllerId).toLowerCase().startsWith("pond_")) {
      return false;
    }

    return true;
  });

  const map = new Map();

  validDevices.forEach((device) => {
    const pondName =
      device.pond || device.pondName || (device.pondId ? `Ao ${device.pondId}` : "Ao 1");

    let key = "";

    if (device.group === "sensor") {
      key = `${pondName}-sensor`;
    } else if (device.relayNo) {
      // Mỗi ao chỉ có 4 relay, tránh bị nhân đôi thành 8
      key = `${pondName}-relay-${device.relayNo}`;
    } else {
      key = device.id || device.deviceId || device.backendDeviceId || device.name;
    }

    if (!map.has(key)) {
      map.set(key, device);
    }
  });

  return [...map.values()].sort((a, b) => {
    const groupOrder = {
      sensor: 0,
      measurement: 1,
      treatment: 2,
    };

    const groupA = groupOrder[a.group] ?? 9;
    const groupB = groupOrder[b.group] ?? 9;

    if (groupA !== groupB) return groupA - groupB;

    return Number(a.relayNo || 0) - Number(b.relayNo || 0);
  });
}

function getControllerId(device) {
  return device.backendDeviceId || device.deviceId || "";
}

function getControllerIds(devices) {
  const sensorDevices = devices.filter((device) => device.group === "sensor");

  const sourceList = sensorDevices.length > 0 ? sensorDevices : devices;

  return [
    ...new Set(
      sourceList
        .map((device) => getControllerId(device))
        .filter(Boolean)
        .filter((id) => !String(id).toLowerCase().startsWith("pond_"))
        .filter((id) => !String(id).toLowerCase().includes("relay"))
    ),
  ];
}

/* =========================
   COMPONENTS
========================= */

function SensorSummaryCard({ deviceId, pondName, sensor }) {
  const sensorStatus = String(
    sensor?.finalStatus || sensor?.status || "NO_DATA"
  ).toUpperCase();

  const noData = sensorStatus === "NO_DATA";

  return (
    <div style={styles.sensorCard}>
      <div style={styles.sensorCardHeader}>
        <div>
          <strong style={styles.sensorCardTitle}>{pondName}</strong>
          <p style={styles.sensorCardSub}>{deviceId}</p>
        </div>

        <span
          style={{
            ...styles.sensorStatus,
            background: noData ? "#fef3c7" : "#dcfce7",
            color: noData ? "#92400e" : "#15803d",
          }}
        >
          {noData ? "NO DATA" : sensorStatus}
        </span>
      </div>

      <div style={styles.sensorValueGrid}>
        <MiniSensor
          label="Nhiệt độ"
          value={formatValue(sensor?.temperature, 1, "°C")}
        />

        <MiniSensor label="pH" value={formatValue(sensor?.ph, 2, "")} />

        <MiniSensor
          label="Độ mặn"
          value={formatValue(sensor?.salinity, 1, "‰")}
        />

        <MiniSensor
          label="DO"
          value={formatValue(
            sensor?.doValue ?? sensor?.dissolvedOxygen ?? sensor?.oxygen,
            2,
            "mg/L"
          )}
        />
      </div>

      <div style={styles.aiMiniBox}>
        <span>Rule: {sensor?.ruleStatus || "NOT_RUN"}</span>
        <span>IF: {sensor?.anomalyStatus || "NOT_RUN"}</span>
        <span>XGB: {sensor?.mlStatus || "NOT_RUN"}</span>
      </div>

      <p style={styles.sensorTime}>
        Cập nhật: {sensor?.fullTime || "Chưa có dữ liệu"}
      </p>
    </div>
  );
}

function MiniSensor({ label, value }) {
  return (
    <div style={styles.miniSensor}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function StatCard({ label, value, icon, tone, desc }) {
  const toneMap = {
    blue: {
      bg: "#eff6ff",
      color: "#2563eb",
      shadow: "rgba(37, 99, 235, 0.16)",
    },
    green: {
      bg: "#f0fdf4",
      color: "#16a34a",
      shadow: "rgba(22, 163, 74, 0.16)",
    },
    red: {
      bg: "#fef2f2",
      color: "#dc2626",
      shadow: "rgba(220, 38, 38, 0.16)",
    },
    amber: {
      bg: "#fffbeb",
      color: "#d97706",
      shadow: "rgba(217, 119, 6, 0.16)",
    },
  };

  const current = toneMap[tone] || toneMap.blue;

  return (
    <div
      style={{
        ...styles.statCard,
        boxShadow: `0 14px 28px ${current.shadow}`,
      }}
    >
      <div
        style={{
          ...styles.statIcon,
          background: current.bg,
          color: current.color,
        }}
      >
        {icon}
      </div>

      <div>
        <div style={styles.statValue}>{value}</div>
        <div style={styles.statLabel}>{label}</div>
        <p style={styles.statDesc}>{desc}</p>
      </div>
    </div>
  );
}

function OverviewCard({ title, value, desc, danger }) {
  return (
    <div
      style={{
        ...styles.overviewCard,
        borderColor: danger ? "#fecaca" : "#e2e8f0",
        background: danger ? "#fff7f7" : "white",
      }}
    >
      <div style={styles.overviewValue}>{value}</div>
      <div>
        <strong style={styles.overviewTitle}>{title}</strong>
        <p style={styles.overviewDesc}>{desc}</p>
      </div>
    </div>
  );
}

function CheckItem({ text }) {
  return (
    <div style={styles.checkItem}>
      <span style={styles.checkDot}>✓</span>
      <span>{text}</span>
    </div>
  );
}

function EmptyState({ icon, title, desc }) {
  return (
    <div style={styles.emptyState}>
      <div style={styles.emptyIcon}>{icon}</div>
      <strong>{title}</strong>
      <p>{desc}</p>
    </div>
  );
}

function getDeviceIcon(device) {
  if (device.group === "sensor") return "🌡";
  if (device.group === "measurement") return "🔁";
  if (device.group === "treatment") return "🚰";
  return "📡";
}

function getGroupLabel(group) {
  if (group === "sensor") return "Cảm biến";
  if (group === "measurement") return "Đo mẫu";
  if (group === "treatment") return "Xử lý";
  return "Thiết bị";
}

function formatValue(value, digits, unit) {
  if (value === null || value === undefined || value === "") return "--";

  const numberValue = Number(value);

  if (Number.isNaN(numberValue)) return "--";

  return `${numberValue.toFixed(digits)}${unit ? ` ${unit}` : ""}`;
}

const styles = {
  page: {
    width: "100%",
  },

  hero: {
    display: "grid",
    gridTemplateColumns: "1fr minmax(280px, 360px)",
    gap: "24px",
    alignItems: "stretch",
    marginBottom: "24px",
    padding: "28px",
    borderRadius: "24px",
    background:
      "linear-gradient(135deg, #0f172a 0%, #1e3a8a 48%, #0f766e 100%)",
    color: "white",
    boxShadow: "0 18px 40px rgba(15, 23, 42, 0.22)",
  },

  kicker: {
    display: "inline-block",
    padding: "6px 10px",
    borderRadius: "999px",
    background: "rgba(255,255,255,0.14)",
    border: "1px solid rgba(255,255,255,0.24)",
    color: "#dbeafe",
    fontSize: "12px",
    fontWeight: "800",
    letterSpacing: "0.08em",
    marginBottom: "12px",
  },

  title: {
    margin: 0,
    fontSize: "32px",
    fontWeight: "850",
    lineHeight: "1.2",
  },

  subtitle: {
    margin: "10px 0 0",
    color: "rgba(255,255,255,0.82)",
    fontSize: "15px",
    lineHeight: "1.6",
    maxWidth: "680px",
  },

  heroMeta: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    marginTop: "20px",
  },

  metaPill: {
    padding: "8px 12px",
    borderRadius: "999px",
    background: "rgba(255,255,255,0.12)",
    border: "1px solid rgba(255,255,255,0.2)",
    fontSize: "13px",
    fontWeight: "700",
  },

  pondSelectorBox: {
    marginTop: "18px",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap",
  },
  aiMiniBox: {
  marginTop: "12px",
  display: "flex",
  gap: "8px",
  flexWrap: "wrap",
  color: "#64748b",
  fontSize: "11px",
  fontWeight: "800"
},

  pondLabel: {
    color: "rgba(255,255,255,0.82)",
    fontSize: "13px",
    fontWeight: "700",
  },

  pondSelect: {
    border: "1px solid rgba(255,255,255,0.3)",
    background: "white",
    color: "#0f172a",
    padding: "9px 12px",
    borderRadius: "12px",
    outline: "none",
    fontWeight: "700",
    cursor: "pointer",
  },

  pondOption: {
    color: "#0f172a",
    background: "white",
  },

  healthBox: {
    background: "rgba(255,255,255,0.12)",
    border: "1px solid rgba(255,255,255,0.2)",
    borderRadius: "20px",
    padding: "22px",
    backdropFilter: "blur(10px)",
  },

  healthLabel: {
    color: "rgba(255,255,255,0.78)",
    fontSize: "14px",
    fontWeight: "700",
  },

  healthValue: {
    fontSize: "46px",
    fontWeight: "900",
    marginTop: "8px",
  },

  progressTrack: {
    height: "10px",
    background: "rgba(255,255,255,0.2)",
    borderRadius: "999px",
    overflow: "hidden",
    marginTop: "10px",
  },

  progressFill: {
    height: "100%",
    borderRadius: "999px",
  },

  healthText: {
    marginTop: "12px",
    color: "rgba(255,255,255,0.82)",
    fontSize: "13px",
    lineHeight: "1.5",
  },

  statGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "18px",
    marginBottom: "18px",
  },

  statCard: {
    background: "white",
    borderRadius: "20px",
    padding: "20px",
    display: "flex",
    gap: "15px",
    alignItems: "center",
    border: "1px solid #e2e8f0",
  },

  statIcon: {
    width: "54px",
    height: "54px",
    borderRadius: "16px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "25px",
    flexShrink: 0,
  },

  statValue: {
    fontSize: "30px",
    fontWeight: "850",
    color: "#0f172a",
    lineHeight: "1",
  },

  statLabel: {
    marginTop: "6px",
    color: "#334155",
    fontSize: "14px",
    fontWeight: "800",
  },

  statDesc: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "12px",
    lineHeight: "1.4",
  },

  overviewGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "16px",
    marginBottom: "24px",
  },

  overviewCard: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
    padding: "16px",
    borderRadius: "18px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 10px 24px rgba(15, 23, 42, 0.05)",
  },

  overviewValue: {
    width: "48px",
    height: "48px",
    borderRadius: "15px",
    background: "#f8fafc",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "22px",
    fontWeight: "900",
    color: "#0f172a",
    flexShrink: 0,
  },

  overviewTitle: {
    color: "#0f172a",
  },

  overviewDesc: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "13px",
    lineHeight: "1.4",
  },

  sensorPanel: {
    background: "white",
    borderRadius: "22px",
    padding: "24px",
    boxShadow: "0 14px 32px rgba(15, 23, 42, 0.07)",
    border: "1px solid #e2e8f0",
    marginBottom: "24px",
  },

  sensorGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
    gap: "16px",
  },

  sensorCard: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "16px",
  },

  sensorCardHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: "10px",
    alignItems: "flex-start",
    marginBottom: "14px",
  },

  sensorCardTitle: {
    color: "#0f172a",
    fontSize: "16px",
  },

  sensorCardSub: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "12px",
  },

  sensorStatus: {
    padding: "5px 9px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: "900",
  },

  sensorValueGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, 1fr)",
    gap: "10px",
  },

  miniSensor: {
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "14px",
    padding: "10px",
    display: "grid",
    gap: "4px",
  },

  sensorTime: {
    margin: "12px 0 0",
    color: "#64748b",
    fontSize: "12px",
  },

  contentGrid: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1.65fr) minmax(320px, 0.9fr)",
    gap: "24px",
    alignItems: "start",
  },

  sideColumn: {
    display: "flex",
    flexDirection: "column",
    gap: "20px",
  },

  panel: {
    background: "white",
    borderRadius: "22px",
    padding: "24px",
    boxShadow: "0 14px 32px rgba(15, 23, 42, 0.07)",
    border: "1px solid #e2e8f0",
  },

  panelHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "16px",
    marginBottom: "18px",
  },

  panelTitle: {
    margin: 0,
    fontSize: "20px",
    color: "#0f172a",
    fontWeight: "850",
  },

  panelSub: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "13px",
    lineHeight: "1.5",
  },

  reloadButton: {
    border: "none",
    background: "#0ea5e9",
    color: "white",
    padding: "9px 13px",
    borderRadius: "10px",
    fontWeight: "800",
    cursor: "pointer",
  },

  countBadge: {
    background: "#eff6ff",
    color: "#2563eb",
    padding: "7px 12px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: "800",
    whiteSpace: "nowrap",
  },

  table: {
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    overflow: "hidden",
  },

  tableRow: {
    display: "grid",
    gridTemplateColumns: "minmax(220px, 2fr) 110px 110px 105px",
    alignItems: "center",
    gap: "14px",
    padding: "15px 16px",
    borderBottom: "1px solid #eef2f7",
  },

  tableHead: {
    background: "#f8fafc",
    color: "#475569",
    fontSize: "13px",
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: "0.03em",
  },

  deviceCell: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },

  deviceIcon: {
    width: "42px",
    height: "42px",
    borderRadius: "14px",
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "21px",
    flexShrink: 0,
  },

  deviceName: {
    color: "#0f172a",
    fontSize: "14px",
  },

  deviceMeta: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "12px",
  },

  groupTag: {
    display: "inline-flex",
    width: "fit-content",
    background: "#f8fafc",
    color: "#334155",
    padding: "6px 10px",
    borderRadius: "999px",
    border: "1px solid #e2e8f0",
    fontSize: "12px",
    fontWeight: "800",
  },

  powerBadge: {
    display: "inline-flex",
    width: "fit-content",
    padding: "6px 10px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: "900",
  },

  sensorBadge: {
    display: "inline-flex",
    width: "fit-content",
    padding: "6px 10px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: "900",
    background: "#eff6ff",
    color: "#2563eb",
  },

  statusBadge: {
    display: "inline-flex",
    width: "fit-content",
    padding: "6px 10px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: "900",
  },

  alertCount: {
    minWidth: "34px",
    height: "34px",
    borderRadius: "999px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "900",
  },

  alertList: {
    display: "grid",
    gap: "12px",
  },

  alertItem: {
    display: "flex",
    gap: "12px",
    alignItems: "flex-start",
    padding: "14px",
    borderRadius: "16px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
  },

  alertIcon: {
    width: "40px",
    height: "40px",
    borderRadius: "14px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "18px",
    flexShrink: 0,
  },

  alertName: {
    color: "#0f172a",
    fontSize: "14px",
  },

  alertText: {
    fontSize: "13px",
    color: "#64748b",
    margin: "5px 0 0",
    lineHeight: "1.45",
  },

  goodBox: {
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#166534",
    padding: "18px",
    borderRadius: "18px",
    textAlign: "center",
  },

  goodIcon: {
    fontSize: "28px",
    marginBottom: "8px",
  },

  checkList: {
    display: "grid",
    gap: "12px",
    marginTop: "14px",
  },

  checkItem: {
    display: "flex",
    gap: "10px",
    alignItems: "center",
    color: "#334155",
    fontSize: "14px",
  },

  checkDot: {
    width: "24px",
    height: "24px",
    borderRadius: "50%",
    background: "#dcfce7",
    color: "#15803d",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    fontWeight: "900",
    flexShrink: 0,
  },

  emptyState: {
    padding: "42px 20px",
    textAlign: "center",
    color: "#64748b",
  },

  emptyIcon: {
    fontSize: "34px",
    marginBottom: "10px",
  },
};