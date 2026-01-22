import { useState, useEffect } from "react";
import { auth, signIn, signUp, signOutUser } from "./firebase";

export default function Login({ setUser, user }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(setUser);
    return () => unsubscribe();
  }, [setUser]);

  const handleLogin = async () => {
    try {
      const res = await signIn(email, password);
      setUser(res.user);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSignUp = async () => {
    try {
      const res = await signUp(email, password);
      setUser(res.user);
    } catch (err) {
      alert(err.message);
    }
  };

  if (user) {
    return (
      <div>
        <p>Signed in as {user.email}</p>
        <button onClick={signOutUser}>Sign Out</button>
      </div>
    );
  }

  return (
    <div>
      <h3>Login / Sign Up</h3>
      <input
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <input
        type="password"
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <button onClick={handleLogin}>Login</button>
      <button onClick={handleSignUp}>Sign Up</button>
    </div>
  );
}

