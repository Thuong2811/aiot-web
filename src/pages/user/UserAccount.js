import { useEffect, useState } from "react";

export default function UserAccount() {
  const [user, setUser] = useState({
    name: "User",
    email: "user@gmail.com",
    phone: "0123456789"
  });

  const [edit, setEdit] = useState(false);

  useEffect(() => {
    const data = localStorage.getItem("userInfo");
    if (data) setUser(JSON.parse(data));
  }, []);

  const handleSave = () => {
    localStorage.setItem("userInfo", JSON.stringify(user));
    setEdit(false);
    alert("Da luu!");
  };

  return (
    <div style={styles.box}>
      <h2>👤 Tai khoan</h2>

      <p>
        Ten:{" "}
        {edit ? (
          <input
            value={user.name}
            onChange={e => setUser({ ...user, name: e.target.value })}
          />
        ) : (
          user.name
        )}
      </p>

      <p>
        Email:{" "}
        {edit ? (
          <input
            value={user.email}
            onChange={e => setUser({ ...user, email: e.target.value })}
          />
        ) : (
          user.email
        )}
      </p>

      <p>
        SDT:{" "}
        {edit ? (
          <input
            value={user.phone}
            onChange={e => setUser({ ...user, phone: e.target.value })}
          />
        ) : (
          user.phone
        )}
      </p>

      {edit ? (
        <button onClick={handleSave}>💾 Luu</button>
      ) : (
        <button onClick={() => setEdit(true)}>✏️ Chinh sua</button>
      )}
    </div>
  );
}

const styles = {
  box: {
    background: "white",
    padding: "20px",
    borderRadius: "12px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.1)"
  }
};