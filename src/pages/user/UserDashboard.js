import { useEffect, useState } from "react";
import { getSensorData } from "../../api";

import {
  Chart as ChartJS,
  LineElement,
  CategoryScale,
  LinearScale,
  PointElement,
  Legend,
  Tooltip
} from "chart.js";

import { Line } from "react-chartjs-2";

ChartJS.register(
  LineElement,
  CategoryScale,
  LinearScale,
  PointElement,
  Legend,
  Tooltip
);

export default function UserDashboard() {
  const [data, setData] = useState({});

  const [chartData, setChartData] = useState({
    labels: [],
    datasets: [
      {
        label: "Nhiet do (°C)",
        data: [],
        borderColor: "#ef4444",
        tension: 0.4
      },
      {
        label: "pH",
        data: [],
        borderColor: "#3b82f6",
        tension: 0.4
      },
      {
        label: "Do man (‰)",
        data: [],
        borderColor: "#22c55e",
        tension: 0.4
      }
    ]
  });

  useEffect(() => {
    const load = () => {
      getSensorData().then(res => {
        setData(res);

        setChartData(prev => ({
          labels: [...prev.labels, new Date().toLocaleTimeString()].slice(-10),
          datasets: [
            {
              ...prev.datasets[0],
              data: [...prev.datasets[0].data, res.temperature].slice(-10)
            },
            {
              ...prev.datasets[1],
              data: [...prev.datasets[1].data, res.ph].slice(-10)
            },
            {
              ...prev.datasets[2],
              data: [...prev.datasets[2].data, res.salinity].slice(-10)
            }
          ]
        }));
      });
    };

    load();
    const interval = setInterval(load, 3000);
    return () => clearInterval(interval);
  }, []);

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: {
        position: "top"
      }
    }
  };

  return (
    <div>
      <h2 style={{ marginBottom: "10px" }}>Dashboard</h2>
      <p style={{ opacity: 0.6 }}>Tong quan he thong AIoT</p>

      {/* CARD */}
      <div style={styles.grid}>
        <Card title="Nhiet do" value={data.temperature} unit="°C" />
        <Card title="pH" value={data.ph} />
        <Card title="Do man" value={data.salinity} unit="‰" />
      </div>

      {/* BIỂU ĐỒ */}
      <div style={styles.chartBox}>
        <h3 style={{ marginBottom: "15px" }}>📊 Bieu do tong hop</h3>
        <Line data={chartData} options={chartOptions} />
      </div>
    </div>
  );
}

function Card({ title, value, unit }) {
  const [hover, setHover] = useState(false);

  const getColor = () => {
    if (!value) return "#ccc";

    if (title === "Nhiet do") {
      if (value > 32) return "#ef4444";
      if (value > 28) return "#facc15";
      return "#22c55e";
    }

    if (title === "pH") {
      if (value < 6.5 || value > 8.5) return "#ef4444";
      if (value < 7 || value > 8) return "#facc15";
      return "#22c55e";
    }

    if (title === "Do man") {
      if (value > 30) return "#ef4444";
      if (value > 20) return "#facc15";
      return "#22c55e";
    }

    return "#3b82f6";
  };

  const getStatus = () => {
    if (!value) return "--";

    if (title === "Nhiet do") {
      if (value > 32) return "Nguy hiem";
      if (value > 28) return "Canh bao";
      return "On dinh";
    }

    if (title === "pH") {
      if (value < 6.5 || value > 8.5) return "Nguy hiem";
      if (value < 7 || value > 8) return "Canh bao";
      return "Tot";
    }

    if (title === "Do man") {
      if (value > 30) return "Nguy hiem";
      if (value > 20) return "Canh bao";
      return "On dinh";
    }

    return "On dinh";
  };

  const getIcon = () => {
    if (title === "Nhiet do") return "🌡️";
    if (title === "pH") return "🧪";
    if (title === "Do man") return "🌊";
  };

  return (
    <div
      style={{
        ...styles.card,
        borderTop: `5px solid ${getColor()}`,
        transform: hover ? "scale(1.08)" : "scale(1)",
        boxShadow: hover
          ? "0 12px 30px rgba(0,0,0,0.25)"
          : "0 5px 15px rgba(0,0,0,0.1)"
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <h4>{getIcon()} {title}</h4>

      <p style={styles.value}>
        {value ? value.toFixed(2) : "--"} {unit}
      </p>

      <p style={{ color: getColor(), fontWeight: "bold" }}>
        {getStatus()}
      </p>
    </div>
  );
}

const styles = {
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
    boxShadow: "0 5px 15px rgba(0,0,0,0.1)",
    transition: "all 0.25s ease",
    cursor: "pointer"
  },

  chartBox: {
    background: "white",
    padding: "20px",
    borderRadius: "12px",
    marginTop: "20px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.1)"
  },

  value: {
    fontSize: "26px",
    fontWeight: "bold",
    margin: "10px 0"
  }
};