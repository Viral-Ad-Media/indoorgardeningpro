/**
 * Admin preview of an affiliate product box. The live site renders products with
 * its own component (src/components/affiliate-product.tsx); this mirrors its layouts.
 */
export type ProductPreviewData = {
  name: string;
  image: string;
  imageAlt: string;
  url: string;
  buttonText: string;
  price: string;
  badge: string;
  rating: string;
  description: string;
  pros: string;
  cons: string;
  layout: "card" | "horizontal" | "compact";
  accentColor: string;
};

function Stars({ rating }: { rating: number }) {
  return (
    <span aria-label={`${rating} out of 5`} style={{ color: "#f6c445", letterSpacing: 1 }}>
      {"★★★★★".slice(0, Math.round(rating))}
      <span style={{ color: "#dcdcde" }}>{"★★★★★".slice(Math.round(rating))}</span>
      <span style={{ color: "#646970", fontSize: 12, marginLeft: 4 }}>{rating.toFixed(1)}</span>
    </span>
  );
}

export function ProductPreview({ p }: { p: ProductPreviewData }) {
  const accent = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(p.accentColor) ? p.accentColor : "#0e6a3d";
  const pros = p.pros.split("\n").filter((l) => l.trim());
  const cons = p.cons.split("\n").filter((l) => l.trim());
  const rating = p.rating === "" ? null : Number(p.rating);
  const button = (
    <a
      href={p.url || "#"}
      target="_blank"
      rel="sponsored nofollow noopener"
      style={{ display: "inline-block", background: accent, color: "#fff", borderRadius: 999, padding: "8px 18px", fontWeight: 600, textDecoration: "none", whiteSpace: "nowrap" }}
    >
      {p.buttonText || "Check price"}
    </a>
  );
  const image = p.image ? (
    <a href={p.url || "#"} target="_blank" rel="sponsored nofollow noopener" style={{ display: "block" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={p.image} alt={p.imageAlt || p.name} style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
    </a>
  ) : (
    <div style={{ width: "100%", height: "100%", minHeight: 80, background: "#f0f0f1", display: "flex", alignItems: "center", justifyContent: "center", color: "#a7aaad" }}>No image</div>
  );
  const badge = p.badge ? (
    <span style={{ position: "absolute", top: 10, left: 10, background: accent, color: "#fff", fontSize: 11, fontWeight: 700, textTransform: "uppercase", padding: "3px 8px", borderRadius: 4 }}>{p.badge}</span>
  ) : null;
  const box: React.CSSProperties = { position: "relative", border: `2px solid ${accent}22`, borderRadius: 16, background: "#fff", overflow: "hidden", fontFamily: "Poppins, system-ui, sans-serif", color: "#1f2a27" };

  if (p.layout === "compact") {
    return (
      <div style={{ ...box, display: "flex", alignItems: "center", gap: 14, padding: 12 }}>
        <div style={{ width: 64, height: 64, flex: "none" }}>{image}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          {p.badge && <div style={{ color: accent, fontSize: 11, fontWeight: 700, textTransform: "uppercase" }}>{p.badge}</div>}
          <div style={{ fontWeight: 600 }}>{p.name || "Product name"}</div>
          {rating !== null && <Stars rating={rating} />}
        </div>
        {p.price && <strong>{p.price}</strong>}
        {button}
      </div>
    );
  }

  const details = (
    <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ fontSize: 18, fontWeight: 700, color: "#16302a" }}>{p.name || "Product name"}</div>
      {rating !== null && <Stars rating={rating} />}
      {p.description && <p style={{ margin: 0, fontSize: 14, color: "#4b5563" }}>{p.description}</p>}
      {(pros.length > 0 || cons.length > 0) && (
        <div style={{ display: "grid", gridTemplateColumns: cons.length && pros.length ? "1fr 1fr" : "1fr", gap: 10, fontSize: 13 }}>
          {pros.length > 0 && (
            <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
              {pros.map((l) => <li key={l}>✅ {l}</li>)}
            </ul>
          )}
          {cons.length > 0 && (
            <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
              {cons.map((l) => <li key={l}>❌ {l}</li>)}
            </ul>
          )}
        </div>
      )}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 4 }}>
        {p.price ? <strong style={{ fontSize: 18 }}>{p.price}</strong> : <span />}
        {button}
      </div>
    </div>
  );

  if (p.layout === "horizontal") {
    return (
      <div style={{ ...box, display: "grid", gridTemplateColumns: "minmax(120px, 38%) 1fr" }}>
        <div style={{ background: "#fafafa", padding: 16, aspectRatio: "1" }}>{image}</div>
        {details}
        {badge}
      </div>
    );
  }
  return (
    <div style={{ ...box, maxWidth: 340 }}>
      <div style={{ background: "#fafafa", padding: 16, aspectRatio: "4 / 3" }}>{image}</div>
      {details}
      {badge}
    </div>
  );
}
