// src/pages/user/UserMonitoring.js

import { useEffect, useMemo, useState } from "react";
import {
  DEVICE_ID,
  getSensorData,
  getDevices,
  sendCommand,
  getOperationMode,
  setOperationMode,
  updateSalinityControlConfig,
  measureNow,
  getCurrentMeasurement,
  getCurrentSalinityCorrection,
  subscribeDeviceRealtime,
} from "../../api";
// const RELAY_UI_STATE_KEY = "user_control_relay_state";

// function readRelayUiState() {
//   try {
//     return JSON.parse(localStorage.getItem(RELAY_UI_STATE_KEY) || "{}");
//   } catch {
//     return {};
//   }
// }

// function saveRelayUiState(deviceId, relayNo, power) {
//   const current = readRelayUiState();
//   const key = `${deviceId}-${Number(relayNo)}`;

//   localStorage.setItem(
//     RELAY_UI_STATE_KEY,
//     JSON.stringify({
//       ...current,
//       [key]: {
//         power: Boolean(power),
//         action: power ? "ON" : "OFF",
//         updatedAt: Date.now(),
//       },
//     })
//   );
// }

// function getSavedRelayPower(deviceId, relayNo) {
//   const current = readRelayUiState();
//   const key = `${deviceId}-${Number(relayNo)}`;

//   if (!current[key]) return undefined;

//   return Boolean(current[key].power);
// }
export default function UserMonitoring() {
  const [data, setData] = useState({});
  const [devices, setDevices] = useState([]);

  // Mặc định là thủ công để người dùng vào trang là có thể bật/tắt bơm.
  // Nếu backend có API operation-mode thì sẽ đồng bộ sau, nhưng lỗi API này không làm vỡ trang.
  const [operationMode, setOperationModeState] = useState("MANUAL");

  const [measurementCycle, setMeasurementCycle] = useState(null);
  const [salinityCycle, setSalinityCycle] = useState(null);

  const [measurementRunning, setMeasurementRunning] = useState(false);
  const [processingRelay, setProcessingRelay] = useState(null);
  const [measurementStep, setMeasurementStep] = useState("Đang chờ chu trình đo");

  const [loadingMode, setLoadingMode] = useState(false);
  
  const [error, setError] = useState("");

  const autoMode = operationMode === "AI_AUTO";
  const syncCyclesAndDevices = async () => {
    try {
      const measurement = await getCurrentMeasurement(DEVICE_ID);
      setMeasurementCycle(measurement || null);

      if (measurement?.status) {
        setMeasurementStep(getMeasurementText(measurement.status));
      }
    } catch {
      setMeasurementCycle(null);
    }

    try {
      const salinity = await getCurrentSalinityCorrection(DEVICE_ID);
      setSalinityCycle(salinity || null);
    } catch {
      setSalinityCycle(null);
    }

    try {
      const deviceList = await getDevices();
      setDevices(normalizeDevices(deviceList));
    } catch {
      setDevices(createFallbackDevices());
    }
  };
  const load = async () => {
    try {
      setError("");

      const sensorData = await getSensorData(DEVICE_ID);
      setData(sensorData || {});

      // Không báo lỗi ra UI nếu API mode chưa ổn.
      // Trang vẫn giữ MANUAL để người dùng điều khiển thủ công được.
      // try {
      //   const mode = await getOperationMode(DEVICE_ID);
      //   if (mode?.operationMode) {
      //     setOperationModeState(mode.operationMode);
      //   }
      // } catch (modeError) {
      //   console.warn("Không lấy được chế độ vận hành, giữ chế độ hiện tại.");
      // }

      try {
        const measurement = await getCurrentMeasurement(DEVICE_ID);
        setMeasurementCycle(measurement || null);

        if (measurement?.status) {
          setMeasurementStep(getMeasurementText(measurement.status));
        }
      } catch {
        setMeasurementCycle(null);
      }

      try {
        const salinity = await getCurrentSalinityCorrection(DEVICE_ID);
        setSalinityCycle(salinity || null);
      } catch {
        setSalinityCycle(null);
      }

      const deviceList = await getDevices();
      setDevices(normalizeDevices(deviceList));
    } catch (err) {
      console.error("Không tải được dữ liệu giám sát:", err);
      setError(err.message || "Không tải được dữ liệu giám sát.");
      setDevices(createFallbackDevices());
    }
  };

useEffect(() => {
  let mounted = true;

  const loadInitial = async () => {
    if (!mounted) return;
    await load();
  };

  loadInitial();

  const unsubscribe = subscribeDeviceRealtime(DEVICE_ID, {
    onConnected: () => {
      console.log("UserMonitoring đã kết nối WebSocket");
    },

    onReading: async (sensorData) => {
      if (!mounted) return;

      console.log("Realtime monitoring reading:", sensorData);

      setData(sensorData || {});

      try {
        const measurement = await getCurrentMeasurement(DEVICE_ID);
        setMeasurementCycle(measurement || null);

        if (measurement?.status) {
          setMeasurementStep(getMeasurementText(measurement.status));
        }
      } catch {
        setMeasurementCycle(null);
      }
    },

    onRelays: async (relayData) => {
      if (!mounted) return;

      console.log("Realtime monitoring relays:", relayData);

      try {
        const deviceList = await getDevices();
        setDevices(normalizeDevices(deviceList));
      } catch (err) {
        console.error("Không cập nhật được relay realtime:", err);
      }
    },

    onAlert: (alert) => {
      console.log("Realtime monitoring alert:", alert);
    },
  });

  return () => {
    mounted = false;
    unsubscribe?.();
  };
}, []);
useEffect(() => {
  const syncOperationModeOnce = async () => {
    try {
      const mode = await getOperationMode(DEVICE_ID);
      setOperationModeState(mode?.operationMode || "MANUAL");
    } catch {
      setOperationModeState("MANUAL");
    }
  };

  syncOperationModeOnce();
}, []);
  const relayDevices = useMemo(() => {
    const relays = devices.filter(
      (item) => item.group !== "sensor" && item.relayNo !== undefined
    );

    const existingNos = relays.map((relay) => Number(relay.relayNo));

    const missing = [1, 2, 3, 4]
      .filter((relayNo) => !existingNos.includes(relayNo))
      .map((relayNo) => createRelayFallback(relayNo));

    return [...relays, ...missing];
  }, [devices]);

  const getRelayDevice = (relayNo) => {
    return relayDevices.find((item) => Number(item.relayNo) === Number(relayNo));
  };

const getRelayMeta = (relayNo) => {
  const relay = getRelayDevice(relayNo);

  const deviceId = relay?.backendDeviceId || relay?.deviceId || DEVICE_ID;

let power = getRelayPower(relay);

  // Đồng bộ hiển thị với chu trình đo nước
  if (Number(relayNo) === 1 && measurementCycle?.status === "FILLING") {
    power = true;
  }

  if (Number(relayNo) === 2 && measurementCycle?.status === "DRAINING") {
    power = true;
  }

  return {
  relay,
  deviceId,
    power,
    pendingAction: relay?.pendingAction,
    optimistic: relay?.optimistic,
    commandStatus: relay?.commandStatus,
    status: normalizeConnectionStatus(relay?.connectionStatus || relay?.status),
    locked: Boolean(relay?.locked),
  };
};

  const handleToggleAIMode = async () => {
    const nextMode = autoMode ? "MANUAL" : "AI_AUTO";

    try {
      setLoadingMode(true);
      setError("");

      if (nextMode === "AI_AUTO") {
        const ok = window.confirm(
   "Bật chế độ tự động? Hệ thống sẽ tự giám sát độ mặn và chỉ xử lý khi vượt ngưỡng an toàn."
        );

        if (!ok) {
          setLoadingMode(false);
          return;
        }

        try {
          await updateSalinityControlConfig(DEVICE_ID, {
            salinityAutoEnabled: true,
          });
        } catch (configError) {
          console.warn("Không cập nhật được cấu hình xử lý độ mặn:", configError);
        }
      }

await setOperationMode(DEVICE_ID, nextMode);
setOperationModeState(nextMode);
localStorage.setItem("operationMode", nextMode);
window.dispatchEvent(new Event("operationModeChanged"));

if (nextMode === "AI_AUTO") {
  try {
    setMeasurementStep("Đang kích hoạt quy trình tự động xử lý độ mặn...");
  } catch (autoRunError) {
    console.warn("Không kích hoạt được quy trình tự động:", autoRunError);
    setError(
      autoRunError.message ||
        "Đã bật chế độ tự động nhưng chưa kích hoạt được quy trình xử lý."
    );
  }
}

await load();
    } catch (err) {
      console.error("Lỗi đổi chế độ tự động:", err);
      setError(
        err.message ||
          "Không đổi được chế độ vận hành. Kiểm tra backend hoặc quyền tài khoản."
      );
    } finally {
      setLoadingMode(false);
    }
  };

  const runMeasurementCycle = async () => {
    if (measurementRunning) return;

    try {
      setMeasurementRunning(true);
      setError("");
      setMeasurementStep("Đang gửi lệnh đo ngay đến hệ thống...");

      await measureNow(DEVICE_ID);

      const timer = setInterval(async () => {
        try {
          const cycle = await getCurrentMeasurement(DEVICE_ID);
          setMeasurementCycle(cycle || null);
          setMeasurementStep(getMeasurementText(cycle?.status));

          try {
            const salinity = await getCurrentSalinityCorrection(DEVICE_ID);
            setSalinityCycle(salinity || null);
          } catch {
            setSalinityCycle(null);
          }

          const deviceList = await getDevices();
          setDevices(normalizeDevices(deviceList));

          if (["COMPLETED", "ERROR"].includes(cycle?.status)) {
            clearInterval(timer);
            setMeasurementRunning(false);

            const sensorData = await getSensorData(DEVICE_ID);
            setData(sensorData || {});
          }
        } catch (err) {
          console.error("Lỗi cập nhật chu trình đo:", err);
          clearInterval(timer);
          setMeasurementRunning(false);
          setMeasurementStep("Lỗi khi cập nhật chu trình đo");
        }
      }, 3000);
    } catch (err) {
      console.error("Lỗi đo ngay:", err);
      setMeasurementStep("Lỗi khi chạy chu trình đo");
      setMeasurementRunning(false);
      setError(err.message || "Không chạy được chu trình đo.");
    }
  };
const toggleRelay = async (relayNo) => {
  if (autoMode && [3, 4].includes(Number(relayNo))) {
    setError("Đang ở chế độ tự động. Hệ thống đang quản lý bơm xử lý độ mặn.");
    return;
  }

  const relayMeta = getRelayMeta(relayNo);
  const action = relayMeta.power ? "OFF" : "ON";

  try {
    setProcessingRelay(relayNo);
    setError("");

    await sendCommand(relayMeta.deviceId, relayNo, action);
    await load();
  } catch (err) {
    console.error("Lỗi điều khiển máy bơm:", err);
    setError(err.message || "Không gửi được lệnh điều khiển máy bơm.");
  } finally {
    setProcessingRelay(null);
  }
};

  const environmentType = getEnvironmentType(data);
  const statusColor = getStatusColor(environmentType);
  const statusText = getStatusText(data, environmentType);
  const ai = getAIAnalysis(data, environmentType);
  const aiDetails = getAIDetails(data);

  const relay1 = getRelayMeta(1);
  const relay2 = getRelayMeta(2);
  const relay3 = getRelayMeta(3);
  const relay4 = getRelayMeta(4);

  return (
    <div style={styles.page}>
      <div style={styles.pageHeader}>
        <div>
          <h2 style={styles.pageTitle}>📡 Giám sát hệ thống AIoT</h2>
          <p style={styles.pageSub}>
            Chu trình đo nước, phát hiện bất thường và điều khiển môi trường ao nuôi.
          </p>
        </div>

        <div style={styles.headerMode}>
          <span style={autoMode ? styles.modeBadgeAuto : styles.modeBadgeManual}>
            {autoMode ? "Tự động" : "Thủ công"}
          </span>

          <button
            type="button"
            onClick={handleToggleAIMode}
            disabled={loadingMode}
            style={{
              ...styles.modeButton,
              background: autoMode ? "#16a34a" : "#0f172a",
              opacity: loadingMode ? 0.7 : 1,
              cursor: loadingMode ? "not-allowed" : "pointer",
            }}
          >
            {loadingMode
              ? "Đang xử lý..."
              : autoMode
              ? "Tắt tự động"
              : "Bật tự động"}
          </button>
        </div>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      <div style={styles.topGrid}>
        <div
          style={{
            ...styles.statusBox,
            borderLeft: `8px solid ${statusColor}`,
          }}
        >
          <span style={styles.boxLabel}>Trạng thái môi trường</span>
          <h1 style={{ ...styles.statusTitle, color: statusColor }}>
            {statusText}
          </h1>

          <p style={styles.statusDesc}>{ai.alert}</p>

          <div style={styles.statusFooter}>
            <span>Cập nhật: {data?.time || "--:--:--"}</span>
            <span>Thiết bị: {data?.deviceId || DEVICE_ID}</span>
          </div>
        </div>

        <div style={styles.modeCard}>
          <span style={styles.boxLabel}>Chế độ vận hành</span>
          <h3 style={styles.modeTitle}>{autoMode ? "Tự động" : "Thủ công"}</h3>
          <p style={styles.modeDesc}>
            {autoMode
              ? "Hệ thống tự quản lý bơm xử lý độ mặn."
              : "Người dùng có thể điều khiển máy bơm thủ công."}
          </p>
        </div>
      </div>

      <div style={styles.sensorGrid}>
        <SensorBox title="🌡 Nhiệt độ" value={data?.temperature} unit="°C" />
        <SensorBox title="🧪 pH" value={data?.ph} />
        <SensorBox title="🌊 Độ mặn" value={data?.salinity} unit="‰" />
        <SensorBox
          title="💨 Oxy hòa tan"
          value={getDOValue(data)}
          unit="mg/L"
        />
      </div>

      <div style={styles.mainGrid}>
        <section style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h3 style={styles.cardTitle}>🔁 Chu trình đo nước</h3>
              <p style={styles.cardSub}>
                Lấy nước vào buồng đo, đọc cảm biến và xả mẫu sau khi đo.
              </p>
            </div>

           
          </div>

<div style={styles.measureGrid}>
<StepCard
  title="Bơm lấy mẫu"
  desc="Đưa nước vào buồng đo"
  relayNo={1}
  power={relay1.power}
  active={measurementCycle?.status === "FILLING"}
/>

  <StepCard
    title="Đọc cảm biến"
    desc="Đo nhiệt độ, pH, độ mặn và oxy hòa tan"
    active={["STABILIZING", "WAITING_READING", "ANALYZING"].includes(
      measurementCycle?.status
    )}
  />

 <StepCard
  title="Bơm xả mẫu"
  desc="Xả nước khỏi buồng đo sau khi đo"
  relayNo={2}
  power={relay2.power}
  active={measurementCycle?.status === "DRAINING"}
/>
</div>



          <div style={styles.measureStatus}>{measurementStep}</div>
<button
  type="button"
  onClick={runMeasurementCycle}
  disabled={measurementRunning}
  style={{
    ...styles.fullActionButton,
    background: measurementRunning ? "#94a3b8" : "#16a34a",
    cursor: measurementRunning ? "not-allowed" : "pointer",
  }}
>
  {measurementRunning ? "Đang đo..." : "Đo ngay"}
</button>
         
        </section>

<section style={styles.card}>
  <div style={styles.cardHeader}>
    <div>
      <h3 style={styles.cardTitle}>
        {autoMode ? "🚰 Quy trình xử lý tự động" : "🎛 Điều khiển xử lý độ mặn"}
      </h3>

      <p style={styles.cardSub}>
        {autoMode
  ? "Hệ thống đang giám sát độ mặn. Khi vượt ngưỡng, backend sẽ tự chạy quy trình xử lý và đo lại."
  : "Người dùng tự bật/tắt bơm xả nước ao và bơm cấp nước ngọt khi cần xử lý."}
      </p>
    </div>

    {autoMode && <span style={styles.autoPill}>Đang tự động</span>}
  </div>

  {autoMode ? (
    <>
      <div style={styles.autoProcessGrid}>
        <ProcessStep
          title="Xả nước ao"
          desc="Giảm lượng nước có độ mặn cao"
          active={relay3.power || salinityCycle?.status === "DRAINING"}
        />

        <ProcessStep
          title="Cấp nước ngọt"
          desc="Pha loãng độ mặn trong ao"
          active={relay4.power || salinityCycle?.status === "FILLING_FRESHWATER"}
        />

        <ProcessStep
          title="Hòa trộn"
          desc="Chờ nước trong ao ổn định"
          active={salinityCycle?.status === "MIXING"}
        />

        <ProcessStep
          title="Đo lại"
          desc="Kiểm tra lại độ mặn sau xử lý"
          active={salinityCycle?.status === "REMEASURING"}
        />
      </div>

      <div style={styles.measureStatus}>
        {getSalinityText(salinityCycle?.status)}
      </div>
    </>
  ) : (
    <>
      <div style={styles.pumpGrid}>
        <TreatmentCard
          title="Bơm xả nước ao"
          relayName="Relay 3"
          description="Xả bớt nước ao khi độ mặn cao."
          active={relay3.power}
          status={relay3.status}
          pendingAction={relay3.pendingAction}
          optimistic={relay3.optimistic}
          loading={processingRelay === 3}
          disabled={false}
          onClick={() => toggleRelay(3)}
        />

        <TreatmentCard
          title="Bơm cấp nước ngọt"
          relayName="Relay 4"
          description="Cấp nước ngọt để pha loãng độ mặn."
          active={relay4.power}
          status={relay4.status}
          pendingAction={relay4.pendingAction}
          optimistic={relay4.optimistic}
          loading={processingRelay === 4}
          disabled={false}
          onClick={() => toggleRelay(4)}
        />
      </div>

      <div style={styles.measureStatus}>
        Chế độ thủ công: tự bật/tắt bơm và bấm “Đo ngay” ở chu trình đo nước nếu muốn kiểm tra lại.
      </div>
    </>
  )}
</section>
      </div>

      <section
        style={{
          ...styles.aiBox,
          borderLeft: `6px solid ${getAIColor(ai.type)}`,
        }}
      >
        <div style={styles.cardHeader}>
          <div>
            <h3 style={styles.cardTitle}>🤖 AI phát hiện bất thường</h3>
            <p style={styles.cardSub}>
              Hệ thống đánh giá dữ liệu cảm biến và đưa ra khuyến nghị xử lý.
            </p>
          </div>

          <span
            style={{
              ...styles.aiStatusBadge,
              background: `${getAIColor(ai.type)}18`,
              color: getAIColor(ai.type),
            }}
          >
            {ai.label}
          </span>
        </div>

        <div style={styles.aiSummary}>
  <div style={styles.aiInfoCard}>
    <span style={styles.aiInfoTitle}>
      ⚠️ Cảnh báo từ AI
    </span>

    <p style={styles.aiInfoText}>
      {ai.alert}
    </p>
  </div>

  <div style={styles.aiInfoCard}>
    <span style={styles.aiInfoTitle}>
      💡 Khuyến nghị xử lý
    </span>

    <p style={styles.aiInfoText}>
      {ai.action}
    </p>
  </div>
</div>

        <div style={styles.aiDetailGrid}>
          {aiDetails.map((item) => (
            <AIDetailCard key={item.label} item={item} />
          ))}
        </div>

        {ai.actions.length > 0 ? (
          <div style={styles.actionList}>
            <h4 style={styles.actionTitle}>Gợi ý thao tác thủ công</h4>
<p style={styles.actionSub}>
  AI chỉ đưa ra đề xuất, người dùng cần kiểm tra thực tế trước khi bật thiết bị.
</p>

            {ai.actions.map((item, index) => (
              <div key={index} style={styles.actionItem}>
                <strong>{item.device}</strong>
                <span>{item.reason}</span>
              </div>
            ))}
          </div>
        ) : (
          <div style={styles.noActionBox}>
            Không có thiết bị cần xử lý ngay. Tiếp tục theo dõi định kỳ.
          </div>
        )}

        <p style={autoMode ? styles.autoText : styles.manualText}>
          {autoMode
            ? "🤖 Chế độ tự động đang bật, hệ thống có thể tự điều khiển thiết bị xử lý."
            : "⚠️ Chế độ thủ công đang bật, AI chỉ đưa ra khuyến nghị."}
        </p>
      </section>

      <section style={styles.futureBox}>
        <div>
          <h3 style={styles.cardTitle}>🔮 Định hướng dự báo AI</h3>
          <p style={styles.cardSub}>
            Phiên bản hiện tại tập trung vào phát hiện bất thường tại thời điểm hiện tại.
            Chức năng dự báo 24 giờ sẽ phát triển khi có đủ dữ liệu lịch sử.
          </p>
        </div>

        <div style={styles.futureGrid}>
          <FutureItem title="Dữ liệu lịch sử" desc="Thu thập dữ liệu theo giờ/ngày." />
          <FutureItem title="Yếu tố thời tiết" desc="Có thể kết hợp mưa, nhiệt độ ngoài trời." />
          <FutureItem title="Mô hình dự báo" desc="Hướng phát triển XGBoost Forecast/LSTM." />
        </div>
      </section>
    </div>
  );
}

/* =========================
   COMPONENTS
========================= */

function SensorBox({ title, value, unit = "" }) {
  return (
    <div style={styles.sensorBox}>
      <span>{title}</span>
      <strong>
        {formatValue(value)} {unit}
      </strong>
    </div>
  );
}

function StepCard({ title, desc, active, relayNo, power }) {
  return (
    <div
      style={{
        ...styles.stepCard,
        borderColor: active ? "#2563eb" : "#e2e8f0",
        background: active ? "#eff6ff" : "#f8fafc",
      }}
    >
      <div>
        <h4>{title}</h4>

        <p>{desc}</p>

{relayNo && (
  <span
    style={{
      fontSize: "12px",
      fontWeight: "700",
      color: power ? "#16a34a" : "#64748b",
    }}
  >
    Relay {relayNo} • {power ? "ON" : "OFF"}
  </span>
)}

      </div>

      <strong style={{ color: active ? "#2563eb" : "#64748b" }}>
        {active ? "ĐANG CHẠY" : "CHỜ"}
      </strong>
    </div>
  );
}
function TreatmentCard({
  title,
  relayName,
  description,
  active,
  status,
  pendingAction,
  optimistic,
  loading,
  disabled,
  onClick,
}) {
  const statusText = optimistic
    ? `Đã gửi lệnh ${pendingAction || ""}`
    : active
    ? "Đang bật"
    : "Đang tắt";

  return (
    <div style={styles.pumpCard}>
      <div style={styles.pumpTop}>
        <div>
          <h4>{title}</h4>
          <span>{relayName}</span>
        </div>

        <b style={{ color: active ? "#16a34a" : "#64748b" }}>
          {active ? "ON" : "OFF"}
        </b>
      </div>

      <p>{description}</p>

      <div style={styles.pumpMeta}>
        <span>{statusText}</span>
        <strong>{status === "online" ? "ONLINE" : "OFFLINE"}</strong>
      </div>

      {disabled ? (
        <div style={styles.aiLockText}>Hệ thống đang tự động quản lý</div>
      ) : (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onClick();
          }}
          disabled={loading}
          style={{
            ...styles.pumpButton,
            background: active ? "#dc2626" : "#16a34a",
            opacity: loading ? 0.65 : 1,
            cursor: loading ? "not-allowed" : "pointer",
          }}
        >
          {loading ? "Đang gửi..." : active ? "Tắt máy bơm" : "Bật máy bơm"}
        </button>
      )}
    </div>
  );
}
function ProcessStep({ title, desc, active }) {
  return (
    <div
      style={{
        ...styles.stepCard,
        borderColor: active ? "#16a34a" : "#e2e8f0",
        background: active ? "#f0fdf4" : "#f8fafc",
      }}
    >
      <h4>{title}</h4>

      <p>{desc}</p>

      <strong style={{ color: active ? "#16a34a" : "#64748b" }}>
        {active ? "ĐANG CHẠY" : "CHỜ"}
      </strong>
    </div>
  );
}

function RelayMiniCard({ title, name, meta }) {
  return (
    <div style={styles.relayMiniCard}>
      <span>{title}</span>
      <strong>{name}</strong>
      <b style={{ color: meta.power ? "#16a34a" : "#64748b" }}>
        {meta.power ? "ON" : "OFF"}
      </b>
    </div>
  );
}

function AIDetailCard({ item }) {
  return (
    <div style={styles.aiDetailCard}>
      <div style={styles.aiDetailTop}>
        <span style={styles.aiDetailLabel}>{item.label}</span>

        <strong
          style={{
            ...styles.aiDetailBadge,
            background: `${getAIStatusColor(item.value)}18`,
            color: getAIStatusColor(item.value),
          }}
        >
          {toUserStatus(item.value)}
        </strong>
      </div>

      <p style={styles.aiDetailDesc}>{item.desc}</p>
    </div>
  );
}

function FutureItem({ title, desc }) {
  return (
    <div style={styles.futureItem}>
      <strong>{title}</strong>
      <span>{desc}</span>
    </div>
  );
}

/* =========================
   HELPERS
========================= */
function getRelayPower(relay) {
  const value =
    relay?.power ??
    relay?.currentState ??
    relay?.relayState ??
    relay?.state ??
    relay?.status ??
    relay?.lastAction;

  if (value === true) return true;
  if (value === 1) return true;

  const text = String(value || "").toUpperCase();

  return (
    text === "ON" ||
    text === "TRUE" ||
    text === "RUNNING"
  );
}
function normalizeDevices(rawDevices) {
  if (!Array.isArray(rawDevices) || rawDevices.length === 0) {
    return createFallbackDevices();
  }

  const normalized = rawDevices.map((device) => ({
    ...device,
    deviceId: device.deviceId || device.backendDeviceId || DEVICE_ID,
    backendDeviceId: device.backendDeviceId || device.deviceId || DEVICE_ID,
    pond: device.pond || device.pondName || "Ao 1",
    pondName: device.pondName || device.pond || "Ao 1",
    status: normalizeConnectionStatus(device.status || device.connectionStatus),
  }));

  const relayNos = normalized
    .filter((device) => device.group !== "sensor" && device.relayNo !== undefined)
    .map((device) => Number(device.relayNo));

  const missing = [1, 2, 3, 4]
    .filter((relayNo) => !relayNos.includes(relayNo))
    .map((relayNo) => createRelayFallback(relayNo));

  return [...normalized, ...missing];
}

function createFallbackDevices() {
  return [
    {
      id: `${DEVICE_ID}-sensor`,
      deviceId: DEVICE_ID,
      backendDeviceId: DEVICE_ID,
      group: "sensor",
      type: "Sensor",
      pond: "Ao 1",
      pondName: "Ao 1",
      status: "online",
      connectionStatus: "ONLINE",
    },
    createRelayFallback(1),
    createRelayFallback(2),
    createRelayFallback(3),
    createRelayFallback(4),
  ];
}

function createRelayFallback(relayNo) {
  return {
    id: `${DEVICE_ID}-relay-${relayNo}`,
    deviceId: DEVICE_ID,
    backendDeviceId: DEVICE_ID,
    relayNo,
    group: relayNo <= 2 ? "measurement" : "treatment",
    type: "Pump",
    pond: "Ao 1",
    pondName: "Ao 1",
    status: "online",
    connectionStatus: "ONLINE",
    power: false,
    locked: false,
  };
}

function normalizeConnectionStatus(status) {
  const value = String(status || "").toUpperCase();

  if (["ONLINE", "ACTIVE", "ON", "TRUE"].includes(value)) return "online";

  return "offline";
}

function getBackendStatus(data) {
  return String(data?.finalStatus || data?.status || "NO_DATA").toUpperCase();
}

function getEnvironmentType(data) {
  const status = getBackendStatus(data);

  if (status === "DANGER") return "danger";
  if (status === "WARNING" || status === "ANOMALY") return "warning";
  if (status === "NORMAL") return "normal";
  if (status === "NO_DATA") return "no_data";

  return "normal";
}

function getStatusColor(type) {
  if (type === "danger") return "#ef4444";
  if (type === "warning") return "#f59e0b";
  if (type === "no_data") return "#94a3b8";
  return "#22c55e";
}

function getStatusText(data, type) {
  if (!data || data.temperature === undefined) return "ĐANG TẢI DỮ LIỆU...";
  if (type === "no_data") return "CHƯA CÓ DỮ LIỆU CẢM BIẾN";
  if (type === "danger") return "PHÁT HIỆN BẤT THƯỜNG";
  if (type === "warning") return "CẦN THEO DÕI";
  return "MÔI TRƯỜNG ỔN ĐỊNH";
}

function getAIAnalysis(data, type) {
  if (!data || data.status === "NO_DATA") {
    return {
      type: "no_data",
      label: "Chưa có dữ liệu",
      alert: "Chưa có dữ liệu cảm biến.",
      action: "Kiểm tra kết nối thiết bị hoặc chờ thiết bị gửi dữ liệu.",
      actions: [],
    };
  }

  const status = getBackendStatus(data);
  const anomalyStatus = String(data?.anomalyStatus || "").toUpperCase();

  let alert = "AI đánh giá môi trường đang ổn định.";

  if (status === "DANGER") {
    alert = "AI phát hiện môi trường có dấu hiệu nguy hiểm. Cần kiểm tra ao ngay.";
  } else if (status === "WARNING" || anomalyStatus === "ANOMALY") {
    alert = "AI phát hiện môi trường có dấu hiệu bất thường. Nên theo dõi và xử lý sớm.";
  } else if (status === "NORMAL") {
    alert = "AI đánh giá môi trường đang ổn định. Các chỉ số hiện nằm trong mức an toàn.";
  }

  const base = {
    type,
    label: toUserStatus(status),
    alert,
    action:
      data.recommendedAction ||
      "Tiếp tục giám sát định kỳ và theo dõi các lần đo tiếp theo.",
    actions: [],
  };

  if (type === "danger") {
    base.actions = [
      {
        device: "Bơm xả nước ao",
        reason: "Có thể cần xả bớt nước ao khi độ mặn cao.",
      },
      {
        device: "Bơm cấp nước ngọt",
        reason: "Có thể cần cấp nước ngọt để hỗ trợ pha loãng.",
      },
    ];
  }

  if (type === "warning") {
    base.actions = [
      {
        device: "Theo dõi hệ thống",
        reason: "Chỉ số đang ở mức cần theo dõi thêm.",
      },
    ];
  }

  return base;
}

function getAIDetails(data) {
  return [
    {
      label: "Ngưỡng an toàn",
      value: data?.ruleStatus || "NOT_RUN",
      desc: "Kiểm tra chỉ số theo ngưỡng môi trường.",
    },
    {
      label: "Dấu hiệu bất thường",
      value: data?.anomalyStatus || "NOT_RUN",
      desc: "Phát hiện mẫu dữ liệu lạ so với dữ liệu đã học.",
    },
    {
      label: "Đánh giá AI",
      value: data?.mlStatus || "NOT_RUN",
      desc: "Phân loại mức độ môi trường.",
    },
    {
      label: "Kết luận",
      value: data?.finalStatus || data?.status || "NO_DATA",
      desc: "Trạng thái cuối cùng dùng để cảnh báo.",
    },
  ];
}

function toUserStatus(value) {
  const status = String(value || "NOT_RUN").toUpperCase();

  if (status === "NORMAL") return "Ổn định";
  if (status === "WARNING") return "Cần theo dõi";
  if (status === "DANGER") return "Nguy hiểm";
  if (status === "ANOMALY") return "Bất thường";
  if (status === "NO_DATA") return "Chưa có dữ liệu";

  return "Chưa chạy";
}

function getAIStatusColor(status) {
  const value = String(status || "").toUpperCase();

  if (value === "DANGER" || value === "ANOMALY") return "#ef4444";
  if (value === "WARNING") return "#f59e0b";
  if (value === "NORMAL") return "#22c55e";

  return "#94a3b8";
}

function getAIColor(type) {
  if (type === "danger") return "#ef4444";
  if (type === "warning") return "#f59e0b";
  if (type === "no_data") return "#94a3b8";
  return "#22c55e";
}

function getMeasurementText(status) {
  switch (status) {
    case "IDLE":
      return "Đang chờ chu trình đo";
    case "FILLING":
      return "Đang bơm nước vào buồng đo";
    case "STABILIZING":
      return "Đang chờ cảm biến ổn định";
    case "WAITING_READING":
      return "Đang chờ dữ liệu cảm biến";
    case "ANALYZING":
      return "Đang phân tích dữ liệu cảm biến";
    case "DRAINING":
      return "Đang xả nước khỏi buồng đo";
    case "COMPLETED":
      return "Hoàn tất chu trình đo nước";
    case "ERROR":
      return "Lỗi chu trình đo";
    default:
      return "Đang chờ chu trình đo";
  }
}

function getSalinityText(status) {
  switch (status) {
    case "IDLE":
      return "Đang giám sát, chưa cần xử lý";
    case "NEED_MANUAL_CHECK":
      return "Cần kiểm tra độ mặn";
    case "DRAINING":
      return "Đang xả nước ao";
    case "FILLING_FRESHWATER":
      return "Đang cấp nước ngọt";
    case "MIXING":
      return "Đang hòa trộn nước";
    case "REMEASURING":
      return "Đang đo lại độ mặn";
    case "COMPLETED":
      return "Đã xử lý độ mặn thành công";
    case "ERROR":
      return "Xử lý độ mặn thất bại";
    default:
      return "Đang giám sát, chưa cần xử lý";
  }
}

function getDOValue(data) {
  if (!data) return null;
  return data.dissolvedOxygen ?? data.oxygen ?? data.doValue ?? null;
}

function formatValue(value) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) {
    return "--";
  }

  return Number(value).toFixed(2);
}

/* =========================
   STYLES
========================= */

const styles = {
  page: {
    color: "#0f172a",
    paddingBottom: "32px",
    width: "100%",
  },

  pageHeader: {
    background:
      "linear-gradient(135deg, rgba(15,23,42,1), rgba(15,118,110,0.92))",
    color: "white",
    borderRadius: "24px",
    padding: "clamp(18px, 4vw, 24px)",
    display: "flex",
    justifyContent: "space-between",
    gap: "18px",
    alignItems: "center",
    flexWrap: "wrap",
    boxShadow: "0 16px 34px rgba(15,23,42,0.14)",
  },

  pageTitle: {
    margin: 0,
    fontSize: "clamp(24px, 4vw, 30px)",
    fontWeight: "900",
    lineHeight: "1.2",
  },

  pageSub: {
    margin: "8px 0 0",
    color: "rgba(255,255,255,0.82)",
    fontSize: "14px",
    lineHeight: "1.6",
    maxWidth: "760px",
  },

  headerMode: {
    display: "flex",
    gap: "10px",
    alignItems: "center",
    flexWrap: "wrap",
  },

  modeBadgeManual: {
    padding: "9px 12px",
    borderRadius: "999px",
    background: "rgba(255,255,255,0.16)",
    color: "white",
    fontSize: "12px",
    fontWeight: "900",
    whiteSpace: "nowrap",
  },

  modeBadgeAuto: {
    padding: "9px 12px",
    borderRadius: "999px",
    background: "#dcfce7",
    color: "#15803d",
    fontSize: "12px",
    fontWeight: "900",
    whiteSpace: "nowrap",
  },

  modeButton: {
    border: "none",
    color: "white",
    padding: "11px 15px",
    borderRadius: "12px",
    fontWeight: "900",
    cursor: "pointer",
    whiteSpace: "nowrap",
  },

  errorBox: {
    marginTop: "16px",
    padding: "13px 15px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    borderRadius: "14px",
    fontWeight: "700",
    lineHeight: "1.5",
  },

  topGrid: {
    marginTop: "18px",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
    gap: "18px",
  },

  statusBox: {
    background: "white",
    padding: "clamp(18px, 4vw, 24px)",
    borderRadius: "22px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
    minWidth: 0,
  },

  boxLabel: {
    color: "#64748b",
    fontSize: "13px",
    fontWeight: "800",
  },

  statusTitle: {
    margin: "10px 0",
    fontSize: "clamp(24px, 4vw, 32px)",
    fontWeight: "950",
    lineHeight: "1.2",
  },

  statusDesc: {
    margin: 0,
    color: "#475569",
    lineHeight: "1.55",
    fontSize: "14px",
  },

  statusFooter: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    marginTop: "16px",
    color: "#64748b",
    fontSize: "13px",
    fontWeight: "700",
  },

  modeCard: {
    background: "white",
    padding: "clamp(18px, 4vw, 24px)",
    borderRadius: "22px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
    minWidth: 0,
  },

  modeTitle: {
    margin: "10px 0",
    fontSize: "clamp(22px, 4vw, 26px)",
    fontWeight: "950",
    lineHeight: "1.2",
  },

  modeDesc: {
    margin: 0,
    color: "#64748b",
    lineHeight: "1.55",
    fontSize: "14px",
  },

  sensorGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
    gap: "14px",
    marginTop: "18px",
  },

  sensorBox: {
    background: "white",
    padding: "18px",
    borderRadius: "18px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
    display: "grid",
    gap: "8px",
    minWidth: 0,
  },

  mainGrid: {
    marginTop: "18px",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
    gap: "18px",
    alignItems: "start",
  },

  card: {
    background: "white",
    padding: "clamp(18px, 4vw, 22px)",
    borderRadius: "22px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
    minWidth: 0,
  },

  cardHeader: {
    display: "block",
    marginBottom: "16px",
  },

  cardTitle: {
    margin: 0,
    fontSize: "clamp(18px, 3vw, 20px)",
    fontWeight: "900",
    lineHeight: "1.25",
  },

  cardSub: {
    margin: "7px 0 0",
    color: "#64748b",
    fontSize: "14px",
    lineHeight: "1.55",
  },

  primaryButton: {
    border: "none",
    color: "white",
    padding: "11px 16px",
    borderRadius: "12px",
    fontWeight: "900",
    whiteSpace: "nowrap",
    cursor: "pointer",
  },

  measureGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
    gap: "10px",
  },

  stepCard: {
    padding: "14px",
    minHeight: "126px",
    borderRadius: "14px",
    border: "1px solid #e2e8f0",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    minWidth: 0,
  },

  measureStatus: {
    marginTop: "12px",
    padding: "12px 14px",
    background: "#f8fafc",
    borderRadius: "14px",
    border: "1px solid #e2e8f0",
    color: "#334155",
    fontWeight: "700",
    fontSize: "14px",
    lineHeight: "1.5",
  },

  fullActionButton: {
    width: "100%",
    marginTop: "12px",
    border: "none",
    color: "white",
    padding: "13px 16px",
    borderRadius: "13px",
    fontWeight: "900",
    fontSize: "14px",
    cursor: "pointer",
  },

  aiBox: {
    marginTop: "18px",
    background: "white",
    padding: "clamp(18px, 4vw, 22px)",
    borderRadius: "22px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
    minWidth: 0,
  },

  aiStatusBadge: {
    padding: "10px 16px",
    borderRadius: "999px",
    fontSize: "13px",
    fontWeight: "900",
    letterSpacing: "0.5px",
    whiteSpace: "nowrap",
  },

  aiSummary: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
    gap: "16px",
    marginTop: "16px",
  },

  aiInfoCard: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "18px",
    minWidth: 0,
  },

  aiInfoTitle: {
    display: "block",
    fontSize: "14px",
    fontWeight: "800",
    color: "#475569",
    marginBottom: "10px",
  },

  aiInfoText: {
    margin: 0,
    lineHeight: "1.7",
    color: "#0f172a",
    fontSize: "15px",
  },

  aiDetailGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: "12px",
    marginTop: "16px",
  },

  aiDetailCard: {
    padding: "18px",
    borderRadius: "16px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    boxShadow: "0 6px 16px rgba(15,23,42,0.04)",
    minWidth: 0,
  },

  aiDetailTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "10px",
    marginBottom: "12px",
    flexWrap: "wrap",
  },

  aiDetailLabel: {
    fontSize: "14px",
    fontWeight: "800",
    color: "#0f172a",
  },

  aiDetailBadge: {
    padding: "5px 10px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: "900",
    whiteSpace: "nowrap",
  },

  aiDetailDesc: {
    margin: 0,
    color: "#475569",
    fontSize: "14px",
    lineHeight: "1.6",
  },

  actionList: {
    marginTop: "16px",
    padding: "16px",
    background: "#f8fafc",
    borderRadius: "14px",
    border: "1px solid #e2e8f0",
  },

  actionTitle: {
    margin: 0,
    fontSize: "16px",
    fontWeight: "900",
    color: "#0f172a",
  },

  actionSub: {
    margin: "6px 0 12px",
    fontSize: "13px",
    color: "#64748b",
    lineHeight: "1.5",
  },

  actionItem: {
    display: "grid",
    gap: "4px",
    padding: "10px 0",
    borderBottom: "1px solid #e5e7eb",
    color: "#334155",
  },

  noActionBox: {
    marginTop: "16px",
    padding: "14px",
    background: "#f0fdf4",
    color: "#15803d",
    borderRadius: "14px",
    border: "1px solid #bbf7d0",
    fontWeight: "700",
    lineHeight: "1.5",
  },

  autoText: {
    color: "#16a34a",
    fontWeight: "700",
  },

  manualText: {
    color: "#f59e0b",
    fontWeight: "700",
  },

  futureBox: {
    marginTop: "18px",
    background: "white",
    padding: "clamp(18px, 4vw, 22px)",
    borderRadius: "22px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
  },

  futureGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: "12px",
    marginTop: "16px",
  },

  autoProcessGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
    gap: "10px",
  },

  pumpGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "14px",
  },

  pumpCard: {
    background: "#f8fafc",
    padding: "18px",
    borderRadius: "18px",
    border: "1px solid #e2e8f0",
    minWidth: 0,
  },

  pumpTop: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    alignItems: "flex-start",
    flexWrap: "wrap",
  },

  pumpMeta: {
    marginTop: "12px",
    display: "flex",
    justifyContent: "space-between",
    gap: "10px",
    color: "#64748b",
    fontSize: "13px",
    flexWrap: "wrap",
  },

  aiLockText: {
    marginTop: "14px",
    padding: "11px",
    borderRadius: "12px",
    background: "#f1f5f9",
    color: "#475569",
    fontSize: "12px",
    fontWeight: "800",
    textAlign: "center",
    lineHeight: "1.45",
  },

  pumpButton: {
    marginTop: "14px",
    width: "100%",
    border: "none",
    color: "white",
    padding: "11px 14px",
    borderRadius: "12px",
    fontWeight: "900",
    cursor: "pointer",
  },

  futureItem: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "14px",
    padding: "14px",
    display: "grid",
    gap: "6px",
    minWidth: 0,
  },
};