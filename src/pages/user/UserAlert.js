import { useEffect, useState } from "react";
import { getSensorData, getAIResult } from "../../api";

export default function UserMonitoring() {
  const [data, setData] = useState({});
  const [ai, setAI] = useState({});

  useEffect(() => {
    const load = () => {
      getSensorData().then(res => setData(res));
      getAIResult().then(res => setAI(res));
    };

    load();
    const interval = setInterval(load, 3000);

    return () => clearInterval(interval);
  }, []);

  // 🎯 MÀU TRẠNG THÁI
  const getStatusColor = () => {
    if (!data.temperature) return "#ccc";

    if (data.temperature > 32) return "#ef4444";
    if (data.temperature > 28) return "#facc15";
    return "#22c55e";
  };

  const getStatusText = () => {
    if (!data.temperature) return "Dang tai du lieu...";

    if (data.temperature > 32) return "NGUY HIEM 🔴";
    if (data.temperature > 28) return "CANH BAO 🟡";
    return "ON DINH 🟢";
  };

  return (
    <div>
      <h2>Giam sat he thong</h2>

      {/* TRẠNG THÁI */}
      <div style={{
        ...styles.statusBox,
        borderLeft: `10px solid ${getStatusColor()}`
      }}>
        <h3>Trang thai he thong</h3>
        <h1 style={{ color: getStatusColor() }}>
          {getStatusText()}
        </h1>
      </div>

      {/* DATA */}
      <div style={styles.grid}>
        <Box title="Nhiet do" value={data.temperature} unit="°C" />
        <Box title="pH" value={data.ph} />
        <Box title="Do man" value={data.salinity} unit="‰" />
      </div>

      {/* AI */}
      <div style={styles.aiBox}>
        <h3>AI Phan tich</h3>

        <p><b>Canh bao:</b> {ai.alert}</p>
        <p><b>De xuat:</b> {ai.action}</p>
      </div>
    </div>
  );
}

function Box({ title, value, unit }) {
  return (
    <div style={styles.card}>
      <h4>{title}</h4>
      <p style={styles.value}>
        {value ? value.toFixed(2) : "--"} {unit}
      </p>
    </div>
  );
}

const styles = {
  statusBox: {
    background: "white",
    padding: "20px",
    borderRadius: "12px",
    marginTop: "20px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.1)"
  },

  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: "20px",
    marginTop: "20px"
  },

  card: {
    background: "white",
    padding: "20px",
    borderRadius: "12px",
    textAlign: "center",
    boxShadow: "0 5px 15px rgba(0,0,0,0.1)"
  },

  value: {
    fontSize: "22px",
    fontWeight: "bold"
  },

  aiBox: {
    marginTop: "20px",
    background: "white",
    padding: "20px",
    borderRadius: "12px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.1)"
  }
};