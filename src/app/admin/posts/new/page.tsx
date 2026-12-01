import type { Metadata } from "next";
import { EditScreen } from "../../_components/edit-screen";

export const metadata: Metadata = { title: "Add New Post" };

export default function NewPost() {
  return <EditScreen type="post" />;
}
