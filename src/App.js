import { useState, useEffect } from "react";
import Login from "./auth";
import Upload from "./upload";
import BeforeAfter from "./components";
import { getUploadsByUser } from "./firebase";

function App() {
  const [user, setUser] = useState(null);
  const [original, setOriginal] = useState(null);
  const [processed, setProcessed] = useState(null);
  const [gallery, setGallery] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user) {
      getUploadsByUser(user.uid)
        .then((data) => setGallery(data))
        .catch((err) => setError(err.message));
    }
  }, [user]);

  return (
    <div style={{ padding: 20 }}>
      <Login setUser={setUser} user={user} />

      {user && (
        <>
          <Upload
            setOriginal={setOriginal}
            setProcessed={setProcessed}
            user={user}
          />

          {loading && <p>Processing image...</p>}
          {error && <p style={{ color: "red" }}>{error}</p>}

          {original && (
            <>
              <BeforeAfter original={original} processed={processed} />
            </>
          )}

          <h3>Your Uploads:</h3>
          <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
            {gallery
              .sort((a, b) => b.createdAt?.seconds - a.createdAt?.seconds)
              .map((item) => (
                <div key={item.id}>
                  <p>{item.filename}</p>
                  <img src={item.originalUrl} width="100" alt="original" />
                  {item.processedUrl && (
                    <img src={item.processedUrl} width="100" alt="processed" />
                  )}
                </div>
              ))}
          </div>
        </>
      )}
    </div>
  );
}

export default App;


