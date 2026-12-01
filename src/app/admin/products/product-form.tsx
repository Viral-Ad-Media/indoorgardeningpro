"use client";
import { useActionState, useState } from "react";
import { MediaModal } from "../_components/media-modal";
import { saveProduct, type ProductState } from "./actions";
import { ProductPreview, type ProductPreviewData } from "./product-preview";

const SWATCHES = ["#0e6a3d", "#13804a", "#16302a", "#d9a520", "#e11d48", "#2563eb", "#7c3aed", "#ea580c"];

export function ProductForm({ id, initial }: { id: number | null; initial: ProductPreviewData }) {
  const [state, action, pending] = useActionState<ProductState, FormData>(saveProduct.bind(null, id), undefined);
  const [p, setP] = useState(initial);
  const [modal, setModal] = useState(false);
  const set = (k: keyof ProductPreviewData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setP({ ...p, [k]: e.target.value });

  return (
    <form action={action}>
      {state?.error && (
        <div className="notice notice-error" role="alert"><p>{state.error}</p></div>
      )}
      <div id="poststuff">
        <div id="post-body">
          <div>
            <div id="titlediv">
              <label className="screen-reader-text" htmlFor="title">Product name</label>
              <input id="title" name="name" type="text" placeholder="Product name" value={p.name} onChange={set("name")} required />
            </div>
            <div className="postbox" style={{ marginTop: 20 }}>
              <div className="postbox-header"><h2 className="hndle">Product details</h2></div>
              <div className="inside">
                <table className="form-table" role="presentation">
                  <tbody>
                    <tr>
                      <th scope="row"><label htmlFor="url">Product URL <span className="required">*</span></label></th>
                      <td>
                        <input id="url" name="url" type="url" className="large-text" value={p.url} onChange={set("url")} placeholder="https://www.amazon.com/dp/…?tag=yourtag-20" required />
                        <p className="description">Your affiliate link. The product image, name and button all link here.</p>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">Product image</th>
                      <td>
                        <input type="hidden" name="image" value={p.image} />
                        {p.image && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.image} alt="" style={{ maxWidth: 160, maxHeight: 160, display: "block", marginBottom: 8, border: "1px solid #dcdcde", background: "#fff" }} />
                        )}
                        <button type="button" className="button" onClick={() => setModal(true)}>{p.image ? "Change image" : "Select or upload image"}</button>{" "}
                        {p.image && <button type="button" className="button-link button-link-delete" onClick={() => setP({ ...p, image: "" })}>Remove</button>}
                        <p style={{ marginTop: 10 }}>
                          <label htmlFor="image_url" className="description">or paste an image URL</label>
                          <br />
                          <input id="image_url" type="text" className="large-text" value={p.image} onChange={set("image")} placeholder="https://…" />
                        </p>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row"><label htmlFor="imageAlt">Image alt text</label></th>
                      <td><input id="imageAlt" name="imageAlt" type="text" className="large-text" value={p.imageAlt} onChange={set("imageAlt")} placeholder={p.name} /></td>
                    </tr>
                    <tr>
                      <th scope="row"><label htmlFor="description">Short description</label></th>
                      <td><textarea id="description" name="description" rows={3} className="large-text" value={p.description} onChange={set("description")} /></td>
                    </tr>
                    <tr>
                      <th scope="row"><label htmlFor="price">Price</label></th>
                      <td><input id="price" name="price" type="text" className="regular-text" value={p.price} onChange={set("price")} placeholder="$24.99" /></td>
                    </tr>
                    <tr>
                      <th scope="row"><label htmlFor="rating">Rating</label></th>
                      <td><input id="rating" name="rating" type="number" min={0} max={5} step={0.1} className="small-text" value={p.rating} onChange={set("rating")} /> out of 5</td>
                    </tr>
                    <tr>
                      <th scope="row"><label htmlFor="badge">Badge</label></th>
                      <td><input id="badge" name="badge" type="text" className="regular-text" value={p.badge} onChange={set("badge")} placeholder="Best overall" /></td>
                    </tr>
                    <tr>
                      <th scope="row"><label htmlFor="pros">Pros</label></th>
                      <td><textarea id="pros" name="pros" rows={4} className="large-text" value={p.pros} onChange={set("pros")} placeholder={"One per line"} /></td>
                    </tr>
                    <tr>
                      <th scope="row"><label htmlFor="cons">Cons</label></th>
                      <td><textarea id="cons" name="cons" rows={3} className="large-text" value={p.cons} onChange={set("cons")} placeholder={"One per line"} /></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div id="postbox-container-1">
            <div id="submitdiv" className="postbox">
              <div className="postbox-header"><h2 className="hndle">{id ? "Update" : "Publish"}</h2></div>
              <div className="inside">
                {id && (
                  <div className="misc-pub-section">
                    Shortcode: <code>[product id=&quot;{id}&quot;]</code>
                  </div>
                )}
                <div id="major-publishing-actions">
                  <span />
                  <button className="button button-primary button-large" disabled={pending}>{id ? "Update" : "Save Product"}</button>
                </div>
              </div>
            </div>
            <div className="postbox">
              <div className="postbox-header"><h2 className="hndle">Design</h2></div>
              <div className="inside">
                <fieldset>
                  <legend style={{ fontWeight: 600, marginBottom: 6 }}>Layout</legend>
                  {(["card", "horizontal", "compact"] as const).map((l) => (
                    <label key={l} style={{ display: "block", margin: "4px 0", textTransform: "capitalize" }}>
                      <input type="radio" name="layout" value={l} checked={p.layout === l} onChange={() => setP({ ...p, layout: l })} /> {l}
                    </label>
                  ))}
                </fieldset>
                <p className="description">Card for one product, Horizontal for a featured pick, Compact for a slim inline box. You can override per post: <code>[product id=&quot;{id ?? "N"}&quot; layout=&quot;horizontal&quot;]</code></p>
                <label htmlFor="buttonText" style={{ display: "block", fontWeight: 600, margin: "12px 0 4px" }}>Button text</label>
                <input id="buttonText" name="buttonText" type="text" style={{ width: "100%" }} value={p.buttonText} onChange={set("buttonText")} />
                <label style={{ display: "block", fontWeight: 600, margin: "12px 0 4px" }}>Accent colour</label>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                  {SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={c}
                      onClick={() => setP({ ...p, accentColor: c })}
                      style={{ width: 24, height: 24, borderRadius: "50%", background: c, border: p.accentColor === c ? "2px solid #1d2327" : "1px solid #dcdcde", cursor: "pointer" }}
                    />
                  ))}
                  <input type="color" aria-label="Custom colour" value={/^#[0-9a-f]{6}$/i.test(p.accentColor) ? p.accentColor : "#0e6a3d"} onChange={set("accentColor")} style={{ width: 32, height: 26, padding: 0, border: 0 }} />
                </div>
                <input name="accentColor" type="text" value={p.accentColor} onChange={set("accentColor")} placeholder="Site default" style={{ width: "100%", marginTop: 6 }} aria-label="Accent colour hex" />
              </div>
            </div>
            <div className="postbox">
              <div className="postbox-header"><h2 className="hndle">Preview</h2></div>
              <div className="inside" style={{ background: "#fbfaf6" }}>
                <ProductPreview p={p} />
              </div>
            </div>
          </div>
        </div>
      </div>
      {modal && (
        <MediaModal
          title="Product image"
          button="Use this image"
          imagesOnly
          onClose={() => setModal(false)}
          onSelect={(items) => {
            setP({ ...p, image: items[0].url, imageAlt: p.imageAlt || items[0].alt });
            setModal(false);
          }}
        />
      )}
    </form>
  );
}
