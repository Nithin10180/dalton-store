import { getCatalogue } from "@/lib/catalogue";
import { CreditsClient } from "@/components/CreditsClient";

export default function CreditsPage() {
  const cat = getCatalogue();
  return <CreditsClient sources={cat.photoSources} />;
}
