import { useEffect, useState } from "react";
import { getSensorData } from "../../api";

export default function UserHistory() {
  const [history, setHistory] = useState([]);
  const [selectedDate, setSelectedDate] = useState("");

  useEffect(() => {
    const load = () => {
      getSensorData().then(res => {
        const now = new Date();

        const newData = {
          fullTime: now.toLocaleString(), // 👈 ngày + giờ
          date: now.toLocaleDateString(), // 👈 để lọc
          time: now.toLocaleTimeString(),
          temperature: res.temperature,
          ph: res.ph,
          salinity: res.salinity
        };

        setHistory(prev => [newData, ...prev].slice(0, 10));
      });
    };

    load();
    const interval = setInterval(load, 3000);

    return () => clearInterval(interval);
  }, []);

  // 🎯 LỌC THEO NGÀY
  const filteredData = selectedDate
    ? history.filter(item => item.date === selectedDate)
    : history;

  const getColor = (temp) => {
    if (temp > 32) return "#ef4444";
    if (temp > 28) return "#facc15";
    return "#22c55e";
  };

  return (
    <div>
      <h2>Lich su du lieu</h2>

      {/* 📅 CHỌN NGÀY */}
      <div style={styles.filterBox}>
        <label>Chon ngay: </label>
        <input
          type="date"
          onChange={(e) => {
            const date = new Date(e.target.value).toLocaleDateString();
            setSelectedDate(date);
          }}
        />

        <button onClick={() => setSelectedDate("")}>
          Xem tat ca
        </button>
      </div>

      {/* 📊 BẢNG */}
      <div style={styles.tableBox}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th>Thoi gian</th>
              <th>Nhiet do</th>
              <th>pH</th>
              <th>Do man</th>
              <th>Trang thai</th>
            </tr>
          </thead>

          <tbody>
            {filteredData.map((item, index) => (
              <tr key={index} style={styles.row}>
                <td>{item.fullTime}</td>

                <td>{item.temperature.toFixed(2)} °C</td>
                <td>{item.ph.toFixed(2)}</td>
                <td>{item.salinity.toFixed(2)} ‰</td>

                <td style={{ color: getColor(item.temperature), fontWeight: "bold" }}>
                  {item.temperature > 32
                    ? "Nguy hiem"
                    : item.temperature > 28
                    ? "Canh bao"
                    : "On dinh"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const styles = {
  filterBox: {
    marginTop: "20px",
    background: "white",
    padding: "15px",
    borderRadius: "10px",
    display: "flex",
    gap: "10px",
    alignItems: "center",
    boxShadow: "0 5px 15px rgba(0,0,0,0.1)"
  },

  tableBox: {
    marginTop: "20px",
    background: "white",
    padding: "20px",
    borderRadius: "12px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.1)",
    maxHeight: "400px",
    overflowY: "auto"
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    textAlign: "center"
  },

  row: {
    borderBottom: "1px solid #e5e7eb",
    cursor: "pointer"
  }
};