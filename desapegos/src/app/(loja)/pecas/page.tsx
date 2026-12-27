import { permanentRedirect } from 'next/navigation';
import { parseFilters } from '@/lib/db/storefront-sql';
import { catalogHref } from '@/lib/storefront-url';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** O catálogo mora na raiz; links antigos de /pecas levam os filtros junto. */
export default async function PecasPage({ searchParams }: Props) {
  permanentRedirect(catalogHref(parseFilters(await searchParams)));
}
