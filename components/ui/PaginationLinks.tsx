import Link from 'next/link';

export function PaginationLinks({ page, hasNext, href }: {page: number; hasNext: boolean; href: string}) {
  return <nav aria-label="Pagination" className="mt-6 flex items-center gap-5 text-sm font-bold">
    {page > 1 && <Link href={`${href}?page=${page - 1}`} prefetch={false}>← Previous</Link>}
    <span aria-current="page">Page {page}</span>
    {hasNext && <Link href={`${href}?page=${page + 1}`} prefetch={false}>Next →</Link>}
  </nav>;
}
