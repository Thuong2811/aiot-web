import { useEffect, useState } from "react";
import { getSensorData } from "../api";

export default function Dashboard() {
  const [data, setData] = useState({});

  useEffect(() => {
    getSensorData().then(res => setData(res));
  }, []);

  return (
    <div>
      <h2>Dashboard</h2>
      <p>Temperature: {data.temperature?.toFixed(2)}</p>
      <p>pH: {data.ph?.toFixed(2)}</p>
      <p>Oxygen: {data.oxygen?.toFixed(2)}</p>
    </div>
  );
}