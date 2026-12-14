export default function Waiting() {
  return (
    <main>
      <h1 role="status" style={{ fontSize: "clamp(28px, 7.4vw, 38px)", lineHeight: 1.12 }}>Zach AI is reading your answers and building your guide.</h1>
      <p>This takes about 30 seconds.</p>
      <div className="progress wait" aria-hidden><i /></div>
    </main>
  );
}
