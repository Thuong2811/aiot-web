import { Link } from "react-router-dom";

export default function Navbar() {
  return (
    <div>
      <Link to="/dashboard">Dashboard</Link> | 
      <Link to="/control"> Control</Link> | 
      <Link to="/alert"> Alert</Link> | 
      <Link to="/history"> History</Link>
    </div>
  );
}
<button
  onClick={() => {
    localStorage.removeItem("login");
    window.location.href = "/";
  }}
  style={{ marginLeft: 20 }}
>
  Logout
</button>