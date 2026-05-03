import { useEffect, useState } from "react";
import { getSensorData, getAIResult } from "../../api";

export default function UserControl() {
  const [data, setData] = useState({});
  const [ai, setAI] = useState({});
  const [devices, setDevices] = useState({
    fan: false,
    pump: false
  });

 useEffect(() => {
  const load = async () => {
    const res = await getSensorData();
    setData(res);

    const aiRes = getAIResult(res); // ❗ bỏ .then
    setAI(aiRes);
  };

  load();
  const interval = setInterval(load, 3000);

  return () => clearInterval(interval);
}, []);

  const toggleDevice = (name) => {
    setDevices(prev => ({
      ...prev,
      [name]: !prev[name]
    }));
  };

  return (
    <div>
      <h2>Dieu khien thiet bi</h2>

      <div style={styles.grid}>

        {/* QUẠT */}
        <DeviceCard
          name="Quat lam mat"
          status={devices.fan}
          onToggle={() => toggleDevice("fan")}
          ai={ai}
          data={data}
        />

        {/* BƠM */}
        <DeviceCard
          name="Bom nuoc"
          status={devices.pump}
          onToggle={() => toggleDevice("pump")}
          ai={ai}
          data={data}
        />

      </div>
    </div>
  );
}

function DeviceCard({ name, status, onToggle, ai, data }) {
  const getSuggestion = () => {
    if (!data.temperature) return "Dang cho du lieu...";

    if (data.temperature > 32) {
      return name.includes("Quat")
        ? "Nen BAT (nhiet do cao)"
        : "Khong can";
    }

    if (data.salinity > 30) {
      return name.includes("Bom")
        ? "Nen BAT (giam do man)"
        : "Khong can";
    }

    return "Khong can bat";
  };

  return (
    <div style={styles.card}>
      <h3>{name}</h3>

      <p>
        Trang thai:{" "}
        <b style={{ color: status ? "#22c55e" : "#ef4444" }}>
          {status ? "ON" : "OFF"}
        </b>
      </p>

      <button onClick={onToggle} style={styles.btn}>
        {status ? "Tat" : "Bat"}
      </button>

      {/* 🔥 DATA REALTIME */}
      <div style={styles.info}>
        <p>Nhiet do: {data.temperature?.toFixed(1)} °C</p>
        <p>Do man: {data.salinity?.toFixed(1)} ‰</p>
      </div>

      {/* 🔥 AI */}
      <div style={styles.aiBox}>
        <p><b>AI:</b> {ai.alert}</p>
        <p style={{ color: "#f59e0b" }}>
          👉 {getSuggestion()}
        </p>
      </div>
    </div>
  );
}

const styles = {
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, 1fr)",
    gap: "20px",
    marginTop: "20px"
  },

  card: {
    background: "white",
    padding: "20px",
    borderRadius: "12px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.1)"
  },

  btn: {
    marginTop: "10px",
    padding: "8px 15px",
    border: "none",
    background: "#3b82f6",
    color: "white",
    borderRadius: "6px",
    cursor: "pointer"
  },

  info: {
    marginTop: "15px",
    fontSize: "14px",
    opacity: 0.8
  },

  aiBox: {
    marginTop: "15px",
    padding: "10px",
    background: "#f1f5f9",
    borderRadius: "8px"
  }
};