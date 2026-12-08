import { ExchangeWorkspace } from "@/components/workspace-exchanges";
export default async function ExchangePage({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; return <ExchangeWorkspace id={id} />; }
