export default function BeforeAfter({ original, processed }) {
  return (
    <div style={{ display: "flex", gap: 20, marginTop: 20 }}>
      {original && (
        <div>
          <p>Before</p>
          <img src={original} width="200" alt="Before" />
        </div>
      )}
      {processed && (
        <div>
          <p>After</p>
          <img src={processed} width="200" alt="After" />
        </div>
      )}
    </div>
  );
}

  
  
  