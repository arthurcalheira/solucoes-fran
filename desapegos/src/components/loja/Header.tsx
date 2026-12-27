import Link from 'next/link';
import { CartCount } from './CartCount';
import { SearchForm } from './SearchForm';

export function Header() {
  return (
    <header className="border-b border-line bg-cream sm:sticky sm:top-0 sm:z-40">
      <div className="shell flex flex-wrap items-center gap-x-4 pb-3 sm:flex-nowrap sm:gap-x-6 sm:py-2">
        <Link href="/" className="display -mx-1 inline-flex min-h-14 items-center px-1 text-[1.375rem] leading-none sm:min-h-12 sm:text-[1.5rem]">
          Desapegos da Fran
        </Link>

        <div className="order-3 w-full sm:order-2 sm:ml-auto sm:max-w-xs sm:flex-1">
          <SearchForm />
        </div>

        <div className="order-2 ml-auto sm:order-3 sm:ml-0">
          <CartCount />
        </div>
      </div>
    </header>
  );
}
