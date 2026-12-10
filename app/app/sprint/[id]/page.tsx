import { SprintApp } from "@/components/SprintApp";

export default async function SprintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SprintApp id={id} />;
}
