import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EditScreen } from "../../_components/edit-screen";

export const metadata: Metadata = { title: "Edit Post" };

export default async function EditPost({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ message?: string }>;
}) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  return <EditScreen type="post" id={id} message={(await searchParams).message} />;
}
