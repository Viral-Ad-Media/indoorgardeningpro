import type { Metadata } from "next";
import { requireCap } from "@/lib/session";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Add New Product" };

export default async function NewProduct() {
  await requireCap("edit_pages");
  return (
    <div className="wrap">
      <h1>Add New Affiliate Product</h1>
      <ProductForm
        id={null}
        initial={{ name: "", image: "", imageAlt: "", url: "", buttonText: "Check price", price: "", badge: "", rating: "", description: "", pros: "", cons: "", layout: "card", accentColor: "" }}
      />
    </div>
  );
}
