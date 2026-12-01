import type { Metadata } from "next";
import { EditScreen } from "../../_components/edit-screen";

export const metadata: Metadata = { title: "Add New Page" };

export default function NewPage() {
  return <EditScreen type="page" />;
}
