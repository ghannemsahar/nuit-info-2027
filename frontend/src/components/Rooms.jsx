import { useI18n } from "../i18n";

/* The rooms: a plain, calm list. Each memory links back to the timeline. */
export default function Rooms({ rooms, exhibits, onJump }) {
  const { t, loc, locale } = useI18n();
  const fmt = (d) => new Date(d + "T00:00").toLocaleDateString(locale, { day: "numeric", month: "long" });

  return (
    <section className="rooms" id="rooms" aria-labelledby="rooms-title">
      <h2 id="rooms-title" className="sr">{t("rooms.title")}</h2>
      <div className="rooms-grid">
        {rooms.map((raw) => {
          const r = loc.room(raw);
          return (
            <article className="room reveal" key={r.id} aria-labelledby={`room-${r.id}`}>
              <p className="room-kind">
                {r.kind === "temporary" ? t("rooms.temp", { d: r.open_until ? fmt(r.open_until) : "…" }) : t("rooms.perm")}
              </p>
              <h3 id={`room-${r.id}`}>{r.name}</h3>
              <p className="room-desc">{r.description}</p>
              <ol className="catalog">
                {exhibits.filter((e) => e.room_id === r.id).map((e) => (
                  <li key={e.id}>
                    <span className="yr">{e.year}</span>
                    <span className="t">{e.title}</span>
                    <button type="button" className="link" onClick={() => onJump(e.year)}>
                      {t("rooms.show")}<span className="sr">: {e.title}, {e.year}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </article>
          );
        })}
      </div>
    </section>
  );
}
