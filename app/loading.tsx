export default function Yukleniyor() {
  return (
    <div className="shell" style={{ padding: "40px 0" }} aria-busy="true" aria-live="polite">
      <div className="panel panel-pad" style={{ maxWidth: 760, margin: "0 auto" }}>
        <div style={{ height: 14, width: 120, background: "#1f1f24", marginBottom: 16 }} />
        <div style={{ height: 38, width: "70%", background: "#1f1f24", marginBottom: 12 }} />
        <div style={{ height: 38, width: "45%", background: "#1f1f24", marginBottom: 20 }} />
        <div style={{ height: 12, width: "100%", background: "#18181c", marginBottom: 10 }} />
        <div style={{ height: 12, width: "92%", background: "#18181c", marginBottom: 10 }} />
        <div style={{ height: 12, width: "84%", background: "#18181c" }} />
      </div>
    </div>
  );
}
