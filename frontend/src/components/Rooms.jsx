const fmt = (d) => new Date(d + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "long" });

export default function Rooms({ rooms, exhibits, onJump }) {
  return (
    <section className="rooms" id="rooms" aria-labelledby="rooms-title">
      <h2 id="rooms-title" className="sr">The rooms</h2>
      <div className="rooms-progress" aria-hidden="true">
        <span className="rp-label">Room <b className="rp-n">01</b> / {String(rooms.length).padStart(2, "0")}</span>
        <span className="rp-bar"><i className="rp-fill" /></span>
      </div>
      <div className="rooms-track">
        {rooms.map((r, i) => (
          <article className="room-panel" key={r.id} aria-labelledby={`room-${r.id}`}>
            <p className="room-num" aria-hidden="true">{String(i + 1).padStart(2, "0")}</p>
            <p className="room-kind">
              {r.kind === "temporary" ? `Temporary exhibition${r.open_until ? ` · until ${fmt(r.open_until)}` : ""}` : "Permanent collection"}
            </p>
            <h3 id={`room-${r.id}`}>{r.name}</h3>
            <p className="room-desc">{r.description}</p>
            <ol className="catalog">
              {exhibits.filter((e) => e.room_id === r.id).map((e) => (
                <li key={e.id}>
                  <span className="yr">{e.year}</span>
                  <span className="t">{e.title}</span>
                  <button type="button" className="link" onClick={() => onJump(e.year)}>
                    Show on the timeline<span className="sr">: {e.title}, {e.year}</span>
                  </button>
                </li>
              ))}
            </ol>
          </article>
        ))}
      </div>
    </section>
  );
}
