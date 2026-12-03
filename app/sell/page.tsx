import { requireVerified } from '@/lib/auth';
import { createListing } from '@/lib/actions/listing';
import SellForm from '@/components/SellForm';
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireVerified('/sell');
  return <SellForm action={createListing} err={sp.err} />;
}
