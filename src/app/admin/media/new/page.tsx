import type { Metadata } from "next";
import { requireCap } from "@/lib/session";
import { NewMediaUploader } from "./uploader";

export const metadata: Metadata = { title: "Upload New Media" };

export default async function NewMedia() {
  await requireCap("upload_files");
  return (
    <div className="wrap">
      <h1>Upload New Media</h1>
      <NewMediaUploader />
    </div>
  );
}
